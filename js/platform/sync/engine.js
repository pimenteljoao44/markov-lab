// Mantém o aparelho e a conta iguais. As páginas continuam gravando no aparelho como sempre: aqui se compara o que está
// gravado com a última versão que os dois lados tiveram em comum (a base), junta-se o que mudou e sobe o que falta.
// Não sabe que banco há do outro lado: `remote` só precisa de pull e push. Também não mexe em tela: avisa por `applied`.
import { SYNCED, FORMAT, outgoing, incoming, merge, isBlank } from './merge.js';
import { otherId, setAside } from './others.js';
import { dayKey } from '../review.js';

/** De quem são os dados deste aparelho, e a base de cada chave. Só este arquivo lê e grava. */
export const SYNC_KEY = 'conta:sync';
/** Quantas vezes insistir quando a conta muda no meio do envio. Depois disso, fica para a próxima rodada. */
const TRIES = 5;

/** Quanto esperar por uma resposta. Um pedido que nunca volta prenderia a rodada, e com ela as outras abas. */
const PATIENCE = 20000;

/** O site deste aparelho é mais velho que os dados da conta: gravar por cima apagaria o que ele não conhece. */
export class OldVersion extends Error {}

/** Há algo da pessoa neste aparelho? Página aberta sem uso grava salvamentos em branco, que não contam. */
export const hasProgress = (storage) => SYNCED.some((key) => !isBlank(key, outgoing(key, storage.getItem(key))));

/**
 * remote.pull(revs) → { now, epoch, revs, rows: [{ key, text, rev, format, at }] }. `revs` traz a revisão de todas as chaves;
 *   `rows`, só as que não estão na revisão dada. `epoch` muda quando a conta é esvaziada ou volta de um backup.
 * remote.push({ key, text, rev, format }) → { ok, rev } ou { ok: false, row } (alguém gravou antes) ou { ok: false, reason }.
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
    Object.assign(s, { rev: 0, base: null });
    delete s.sent;
  });
  const answered = (promise) => {
    let timer;
    const late = new Promise((_, fail) => (timer = setTimeout(() => fail(new Error('a conta não respondeu')), patience)));
    return Promise.race([promise, late]).finally(() => clearTimeout(timer));
  };
  let skew = 0; // quanto o relógio da conta está à frente do daqui
  const today = () => dayKey(new Date(clock() + skew));

  /**
   * De onde os dois lados partiram, quando a conta mudou. Se ela tem exatamente o que se enviou da outra vez, o envio chegou, e
   * foi a resposta que se perdeu. Se só andou uma revisão e tem outra coisa, alguém passou na frente, e o envio não chegou.
   * No resto não dá para saber: andou mais que isso depois de um envio sem resposta, ou mudou e voltou ao que era. Então não
   * se finge que se sabe: sem base, os dois lados se juntam. O preço é um apagar que às vezes volta, e nunca um texto que some.
   */
  function common(st, row) {
    if (row.text === st.sent) return st.sent;
    return row.text === st.base || (st.sent !== undefined && row.rev > st.rev + 1) ? null : st.base;
  }

  async function settle(key, row, report) {
    for (let i = 0; i < TRIES; i++) {
      if (row?.format > FORMAT) throw new OldVersion();
      const st = read().keys[key] ?? { rev: 0, base: null };
      if (row && row.rev <= st.rev) row = undefined; // outra aba já tratou esta versão, e talvez uma mais nova
      const base = row ? common(st, row) : st.base;
      const theirs = row ? row.text : st.base;
      const local = storage.getItem(key);
      const mine = outgoing(key, local, { today: today() });
      // Sem base não se sabe desde quando isto está aqui: pode ser um rascunho de meses atrás. Vale o da conta.
      const newer = row && base !== null && st.since && st.since + skew > Date.parse(row.at) ? 'mine' : 'theirs';
      const result = merge(key, { base, mine, theirs }, { newer, today: today() });
      if (result.text === null || (!row && base === null && isBlank(key, result.text))) return;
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
      const done = result.text === theirs;
      note(key, (s) => {
        Object.assign(s, { base: theirs, rev });
        if (done) delete s.sent;
        else s.sent = result.text;
      });
      if (done) return;
      const reply = await answered(remote.push({ key, text: result.text, rev, format: FORMAT }));
      if (reply.ok) {
        return note(key, (s) => {
          if (reply.rev > s.rev) Object.assign(s, { base: result.text, rev: reply.rev });
          if (s.sent === result.text) delete s.sent;
        });
      }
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
    try {
      for (const key of SYNCED) await settle(key, rows.find((row) => row.key === key), report);
    } finally {
      if (report.applied.length) applied(report.applied);
    }
    return report;
  }

  /**
   * Traz de volta o que havia num dia, sem tirar nada do que há agora: o que estava vazio volta, a marca que sumiu volta, e o
   * texto diferente vai para as versões guardadas. Repetir não muda mais nada. Para a conta, foi a pessoa que escreveu.
   *
   * Antes, uma rodada. Sem ela, o texto apagado em outro aparelho ainda estaria aqui, não haveria o que recuperar, e ele
   * sumiria em seguida. É ela também que acerta o relógio: atrasado, faria o que é de hoje parecer do futuro. Se a rodada
   * falha, não se recupera nada.
   */
  async function bringBack(day) {
    const report = { applied: [], aside: [], waiting: (await round()).waiting };
    const rows = await answered(remote.asOf(day));
    if (rows.some((row) => row.format > FORMAT)) throw new OldVersion();
    flush();
    try {
      for (const key of SYNCED) {
        const row = rows.find((x) => x.key === key);
        if (!row || report.waiting.includes(key)) continue;
        const local = storage.getItem(key);
        const mine = outgoing(key, local, { today: today() });
        const result = merge(key, { mine, theirs: row.text }, { newer: 'mine', today: today() });
        setAside(result.others, storage); // antes de gravar por cima
        report.aside.push(...result.others.map(otherId));
        if (result.text === null || result.text === mine) continue;
        storage.setItem(key, incoming(key, result.text, local));
        report.applied.push(key);
      }
    } finally {
      if (report.applied.length) applied(report.applied);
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
