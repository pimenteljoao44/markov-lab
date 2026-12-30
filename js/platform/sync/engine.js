// Mantém o aparelho e a conta iguais. As páginas continuam gravando no aparelho como sempre: aqui se compara o que está
// gravado com a última versão que os dois lados tiveram em comum (a base), junta-se o que mudou e sobe o que falta.
// Não sabe que banco há do outro lado: `remote` só precisa de pull e push. Também não mexe em tela: avisa por `applied`.
import { SYNCED, FORMAT, agreed, outgoing, incoming, merge, isBlank } from './merge.js';
import { OTHERS_KEY } from '../progress.js';
import { SYNC_KEY } from './account.js';
import { canon, displaced, loadOthers, otherId, readOthers, setAside } from './others.js';
import { dayKey } from '../review.js';

export { SYNC_KEY };
/** Quantas vezes insistir quando a conta muda no meio do envio. Depois disso, fica para a próxima rodada. */
const TRIES = 5;

/** Quanto esperar por uma resposta. Um pedido que nunca volta prenderia a rodada, e com ela as outras abas. */
const PATIENCE = 20000;

/** Quantos envios sem resposta guardar por chave. Cada um é uma cópia do texto, e só ocupa lugar com a rede muito ruim. */
const UNANSWERED = 5;
/** A etiqueta de um envio. Só precisa não se repetir entre os aparelhos de uma pessoa. */
export const tag = () => [...crypto.getRandomValues(new Uint8Array(6))].map((byte) => byte.toString(36).padStart(2, '0')).join('');

/** O site deste aparelho é mais velho que os dados da conta: gravar por cima apagaria o que ele não conhece. */
export class OldVersion extends Error {}

/** Há algo da pessoa neste aparelho? Página aberta sem uso grava salvamentos em branco, que não contam. */
export const hasProgress = (storage) => SYNCED.some((key) => !isBlank(key, outgoing(key, storage.getItem(key))));

/**
 * remote.pull(revs) → { now, epoch, revs, rows: [{ key, text, rev, format, at, by }] }. `revs` traz a revisão de todas as chaves;
 *   `rows`, só as que não estão na revisão dada. `epoch` muda quando a conta é esvaziada ou volta de um backup.
 *   `by`: as etiquetas de quem fez as últimas revisões, a mais nova no fim.
 * remote.push({ key, text, rev, format, id, epoch }) → { ok, rev } ou { ok: false, row } (alguém gravou antes) ou { ok: false, reason }.
 * remote.asOf(dia) → [{ key, text, format }]: o caderno como estava quando o dia começou. Só `recover` usa.
 * lock(fn): roda uma rodada por vez entre as abas. Aqui não há navigator.locks: quem chama passa.
 * held(key): a página pede para não receber esta chave agora, por exemplo com o cursor num campo.
 * flush(): pede às páginas que gravem o que ainda está só na tela. applied(keys): o que chegou de fora.
 */
export function createSync({ storage, remote, clock = Date.now, patience = PATIENCE, lock = (fn) => fn(), held = () => false, flush = () => {}, applied = () => {} }) {
  /** Sempre relido, nunca lembrado: outra aba e `pending` também gravam aqui, inclusive enquanto a rede responde. */
  function read() {
    try {
      const meta = JSON.parse(storage.getItem(SYNC_KEY));
      if (meta && typeof meta === 'object' && meta.keys) return meta;
    } catch {
      /* anotação corrompida: sem base, tudo se junta de novo, e juntar não perde nada */
    }
    return { owner: null, keys: {} };
  }
  /** Muda a anotação de uma chave por cima do que está gravado agora. */
  function note(key, change) {
    const meta = read();
    change((meta.keys[key] ??= { rev: 0, base: null }));
    storage.setItem(SYNC_KEY, JSON.stringify(meta));
  }
  /**
   * A conta voltou no tempo: foi esvaziada, ou restaurada de um backup. A base daqui não vale mais, e comparar com ela faria
   * tudo parecer apagado de propósito. Sem base, os dois lados se juntam como no primeiro encontro, e nada se perde.
   */
  const forget = (key) => note(key, (s) => {
    Object.assign(s, { rev: 0, base: null, sent: [], forgot: null });
  });
  const answered = (promise) => {
    let timer;
    const late = new Promise((_, fail) => (timer = setTimeout(() => fail(new Error('a conta não respondeu')), patience)));
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  };
  let skew = 0; // quanto o relógio da conta está à frente do daqui
  const today = () => dayKey(new Date(clock() + skew));

  /**
   * De onde os dois lados partiram, quando a conta mudou. A resposta de um envio pode se perder, e o próprio envio pode chegar
   * muito depois de se ter desistido dele. Por isso cada um leva uma etiqueta, e a conta diz de quem é cada revisão. Todos os
   * que estão sem resposta partiram da mesma revisão, então só um pode ter feito a seguinte: se foi um deles, é dali que se
   * parte. Quando não dá para saber (a conta já não lembra tão longe, ou daqui se esqueceu um envio), não se finge que se sabe:
   * só vale como base o que é igual em todas as possibilidades.
   */
  function common(key, st, row) {
    if (!st.sent?.length) return st.base;
    const next = row.by.at(st.rev - row.rev); // quem fez a revisão logo depois da que os dois tinham em comum
    const mine = next !== undefined && st.sent.find((push) => push.id === next);
    if (mine) return mine.text;
    if (next !== undefined && !st.forgot) return st.base;
    return st.base === null ? null : agreed(key, [st.base, ...st.sent.map((push) => push.text), ...(st.forgot ? [st.forgot] : [])]);
  }

  /**
   * Deixa uma chave igual dos dois lados. `adding`, só para as versões guardadas: sobe as novas sem tirar da conta as que daqui
   * já saíram. A que foi posta no campo só pode sair da conta depois que o campo subir.
   */
  async function settle(key, rowOf, report, adding = false) {
    let row = rowOf(key);
    for (let i = 0; i < TRIES; i++) {
      if (row?.format > FORMAT) throw new OldVersion();
      const st = read().keys[key] ?? { rev: 0, base: null };
      if (row && row.rev <= st.rev) row = undefined; // outra aba já tratou esta versão, e talvez uma mais nova
      const base = row ? common(key, st, row) : st.base;
      const theirs = row ? row.text : st.base;
      const local = storage.getItem(key);
      const mine = outgoing(key, local, { today: today() });
      // Sem base não se sabe desde quando isto está aqui: pode ser um rascunho de meses atrás. Vale o da conta.
      const newer = row && base !== null && st.since && st.since + skew > Date.parse(row.at) ? 'mine' : 'theirs';
      const result = merge(key, { base, mine, theirs }, { newer, today: today() });
      if (result.text === null || (!row && base === null && isBlank(key, result.text))) return;
      if (row && key !== OTHERS_KEY) {
        const list = (text) => readOthers(JSON.parse(text ?? null));
        const lists = { here: loadOthers(storage), there: list(rowOf(OTHERS_KEY)?.text), before: list(read().keys[OTHERS_KEY]?.base) };
        const known = new Set(result.others.map(otherId));
        result.others.push(...displaced(key, { mine, theirs, next: result.text }, lists).filter((v) => !known.has(otherId(v))));
      }
      // Compara com o que está gravado de verdade, e não com o que se leu dele: um relógio errado se conserta aqui também.
      if (result.text !== outgoing(key, local)) {
        if (held(key)) return void report.waiting.push(key);
        setAside(result.others, storage); // antes de gravar por cima
        storage.setItem(key, incoming(key, result.text, local));
        report.applied.push(key);
      } else setAside(result.others, storage);
      report.aside.push(...result.others.map(otherId));
      // Só agora a base anda. Se a página fechar antes desta linha, a mesma junção acontece de novo e dá o mesmo.
      const rev = row?.rev ?? st.rev;
      const text = adding && theirs ? canon({ ...JSON.parse(theirs), ...JSON.parse(result.text) }) : result.text;
      // Os envios sem resposta só deixam de importar quando a conta anda. Antes disso, um deles ainda pode chegar. E a base anda
      // antes de qualquer espera: se a rede cair agora, o que a pessoa fizer em seguida não pode parecer que veio de antes.
      note(key, (s) => Object.assign(s, { base: theirs, rev, ...(row ? { sent: [], forgot: null } : { sent: s.sent ?? [] }) }));
      if (text === theirs) return;
      // O texto que perdeu a vez sobe antes da chave que o tirou do campo. Ao contrário, quem parasse no meio deixaria a conta e
      // os outros aparelhos sem ele. Se ele não coube, segue: a tela já diz o que fazer, e segurar tudo não ajudaria.
      if (key !== OTHERS_KEY && !report.refused.some((x) => x.key === OTHERS_KEY)) await settle(OTHERS_KEY, rowOf, report, true);
      let id;
      note(key, (s) => {
        id = s.sent.find((push) => push.text === text)?.id;
        if (id) return;
        s.sent.push({ id: (id = tag()), text });
        if (s.sent.length <= UNANSWERED) return;
        const oldest = s.sent.shift().text; // dos que não cabem mais, fica o que têm em comum: esquecê-los viraria uma certeza falsa
        s.forgot = s.forgot ? agreed(key, [s.forgot, oldest]) : oldest;
      });
      const reply = await answered(remote.push({ key, text, rev, format: FORMAT, id, epoch: read().epoch }));
      if (reply.ok) {
        return note(key, (s) => {
          if (reply.rev > s.rev) Object.assign(s, { base: text, rev: reply.rev, sent: [], forgot: null });
        });
      }
      if (reply.reason === 'epoch') throw new Error('a conta foi esvaziada ou restaurada no meio da conversa');
      if (reply.reason) return void report.refused.push({ key, reason: reply.reason });
      row = reply.row; // sem linha, a chave sumiu da conta
      if ((row?.rev ?? 0) < rev) forget(key);
    }
    report.waiting.push(key);
  }

  /** O que aqui é diferente da conta. Anota desde quando está assim: é o que desempata o que não se pode dividir. */
  function pending() {
    const { keys } = read();
    return SYNCED.filter((key) => {
      const mine = outgoing(key, storage.getItem(key), { today: today() });
      const st = keys[key];
      const base = st?.base ?? null;
      if (mine === null || mine === base || (base === null && isBlank(key, mine))) {
        if (st?.since) note(key, (s) => (delete s.since, delete s.seen));
        return false;
      }
      const seen = otherId({ path: '', text: mine });
      // Cada mudança conta de novo: o que vale é quando se mexeu por último, e não quando se começou.
      if (st?.seen !== seen) note(key, (s) => Object.assign(s, { since: clock(), seen }));
      return true;
    });
  }

  /** Avisa as páginas do que mudou aqui. Uma versão que passou a esperar também é novidade, mesmo com o campo como estava. */
  function tell(report) {
    const keys = new Set([...report.applied, ...(report.aside.length ? [OTHERS_KEY] : [])]);
    if (keys.size) applied([...keys]);
  }

  async function round() {
    const report = { applied: [], waiting: [], refused: [], aside: [] };
    const { keys } = read();
    const asked = Object.fromEntries(SYNCED.map((key) => [key, keys[key]?.rev ?? 0]));
    const { now, epoch, revs, rows } = await answered(remote.pull(asked));
    if (rows.some((row) => row.format > FORMAT)) throw new OldVersion();
    const meta = read();
    // Compara com o que se sabia ao perguntar: revisão menor que a de agora pode ser só uma resposta que demorou.
    for (const key of SYNCED) if ((meta.epoch && meta.epoch !== epoch) || (revs[key] ?? 0) < asked[key]) forget(key);
    if (meta.epoch !== epoch) storage.setItem(SYNC_KEY, JSON.stringify({ ...read(), epoch }));
    skew = Date.parse(now) - clock();
    flush();
    pending();
    const rowOf = (key) => rows.find((row) => row.key === key);
    const failures = [];
    for (const key of SYNCED) {
      try {
        // As versões guardadas vêm por último. Se alguma parte não subiu, o que saiu delas espera: pode ser o texto que está lá.
        const missing = failures.length || [...report.waiting, ...report.refused.map((x) => x.key)].some((x) => x !== OTHERS_KEY);
        await settle(key, rowOf, report, key === OTHERS_KEY && Boolean(missing));
      } catch (error) {
        failures.push(error);
        // Uma parte que falha não segura as outras. Duas seguidas já são a rede, e insistir em vinte só gastaria tempo.
        if (error instanceof OldVersion || failures.length > 1) break;
      }
    }
    tell(report);
    if (failures.length) throw failures[0];
    report.waiting = [...new Set(report.waiting)];
    return report;
  }

  /**
   * Traz de volta o que havia num dia, sem tirar nada do que há agora: o que estava vazio volta, a marca que sumiu volta, e o
   * texto diferente vai para as versões guardadas. Um modelo de fábrica, que ninguém mexeu, conta como vazio. Repetir não muda
   * mais nada. Para a conta, foi a pessoa que escreveu.
   *
   * Antes, uma rodada. Sem ela, o texto apagado em outro aparelho ainda estaria aqui, não haveria o que recuperar, e ele
   * sumiria em seguida. É ela também que acerta o relógio: atrasado, faria o que é de hoje parecer do futuro. Se a rodada
   * falha, não se recupera nada.
   */
  async function bringBack(day) {
    const { waiting, refused } = await round();
    const report = { applied: [], aside: [], waiting: [...waiting], refused };
    const rows = await answered(remote.asOf(day));
    if (rows.some((row) => row.format > FORMAT)) throw new OldVersion();
    flush();
    try {
      for (const key of SYNCED) {
        const row = rows.find((x) => x.key === key);
        if (!row || waiting.includes(key)) continue;
        if (held(key)) {
          report.waiting.push(key);
          continue;
        }
        const local = storage.getItem(key);
        const mine = outgoing(key, local, { today: today() });
        const result = merge(key, { mine, theirs: row.text }, { newer: 'mine', today: today() });
        setAside(result.others, storage, false); // antes de gravar por cima
        report.aside.push(...result.others.map(otherId));
        if (result.text === null || result.text === mine) continue;
        storage.setItem(key, incoming(key, result.text, local));
        report.applied.push(key);
      }
    } finally {
      pending(); // anota que foi agora que isto mudou: é o que desempata a folha e o modelo, que não se dividem
      tell(report);
    }
    return report;
  }

  const own = (user) => storage.setItem(SYNC_KEY, JSON.stringify({ owner: user, keys: {} }));

  return {
    owner: () => read().owner,
    own,
    pending,
    /** Uma rodada: busca o que há de novo, junta e sobe. Falha de rede sai como exceção, e nada se perde. */
    run: () => lock(round),
    /** Recupera um dia (AAAA-MM-DD). O que voltou sobe na próxima rodada. */
    recover: (day) => lock(() => bringBack(day)),

    /**
     * Alguém entrou. 'ready': pode sincronizar. 'other': os dados daqui são de outra conta, e nunca se juntam.
     * 'ask': há caderno aqui e na conta, e só a pessoa sabe se este é dela.
     */
    async begin(user) {
      const { owner } = read();
      if (owner === user) return 'ready';
      if (owner) return 'other';
      if (hasProgress(storage) && (await answered(remote.pull({}))).rows.some((row) => SYNCED.includes(row.key) && !isBlank(row.key, row.text))) return 'ask';
      own(user);
      return 'ready';
    },
  };
}
