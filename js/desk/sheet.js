// A folha da pessoa: o processo dela e as mudanças que quer comparar. Aqui só há função pura e o salvamento; a tela está em
// components/Desk.js. O que se digita fica como texto, para a vírgula no meio de um número não sumir enquanto se escreve.
import { average, evenBack } from './engine.js';
import { PROCESS, CHECK, CUT, WAIT } from './story.js';
import { SHEET_KEY } from './progress.js';

export { SHEET_KEY };
export const MAX_STEPS = 6;
export const MAX_CHANGES = 3;
/** De onde saiu cada tempo. Começa em "chutei": quem não mexe não ganha uma certeza que não tem. */
export const SOURCES = { chutei: 'chutei', disseram: 'me disseram', medi: 'medi' };
const MAX_TEXT = 60;
const MAX_DAYS = 250;

const comma = (v) => String(v).replace('.', ',');
/** O exemplo da história, com as três mudanças que ela conta. */
export function example() {
  return {
    steps: PROCESS.map((s, i) => ({ id: i + 1, name: s.name, days: comma(s.days), back: String(Math.round(100 * s.back)), to: s.back ? s.to + 1 : 0, source: 'chutei' })),
    changes: [
      { id: 1, step: CHECK + 1, days: comma(((1 - CUT / 100) * PROCESS[CHECK].days).toFixed(2)), back: '35', what: 'IA na análise', cost: '', who: '' },
      { id: 2, step: WAIT + 1, days: '2,5', back: '0', what: 'Aprovar duas vezes por dia', cost: '', who: '' },
    ],
    touched: false,
  };
}

/** Número com vírgula ou ponto, dentro dos limites; NaN quando não é. */
export function parse(text, max) {
  const t = String(text).trim().replace(',', '.');
  const v = /^\d+(\.\d*)?$|^\.\d+$/.test(t) ? Number(t) : NaN;
  return v <= max ? v : NaN;
}
export const daysOf = (text) => parse(text, MAX_DAYS);
export const backOf = (text) => parse(text, 100);

const text = (v, max = MAX_TEXT) => (typeof v === 'string' ? v.slice(0, max) : '');
const isId = (v) => Number.isInteger(v) && v > 0 && v < 1e6;

/** Lê um salvamento consertando campo a campo: um pedaço ruim não pode custar o processo inteiro. */
export function readSheet(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.steps)) return example();
  const ids = new Set();
  const own = (v) => {
    let id = isId(v) && !ids.has(v) ? v : 1;
    while (ids.has(id)) id++;
    ids.add(id);
    return id;
  };
  const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  const steps = list(raw.steps).slice(0, MAX_STEPS).map((s) => ({ id: own(s.id), name: text(s.name), days: text(s.days, 8), back: text(s.back, 8), to: s.to, source: Object.hasOwn(SOURCES, s.source) ? s.source : 'chutei' }));
  if (!steps.length) return example();
  steps.forEach((s) => (s.to = steps.some((x) => x.id === s.to) ? s.to : 0));
  ids.clear();
  const changes = list(raw.changes).slice(0, MAX_CHANGES).map((c) => ({ id: own(c.id), step: steps.some((s) => s.id === c.step) ? c.step : steps[0].id, days: text(c.days, 8), back: text(c.back, 8), what: text(c.what), cost: text(c.cost), who: text(c.who) }));
  return { steps, changes, touched: raw.touched !== false };
}

export function loadSheet(storage = localStorage) {
  try {
    return readSheet(JSON.parse(storage.getItem(SHEET_KEY)));
  } catch {
    return example();
  }
}
export function saveSheet(sheet, storage = localStorage) {
  try {
    storage.setItem(SHEET_KEY, JSON.stringify(sheet));
    return true;
  } catch {
    return false;
  }
}

/** Como a etapa aparece nos textos: pelo nome, ou pela posição quando ainda não tem um. */
export const named = (step, k) => step.name.trim() || `Etapa ${k + 1}`;

/** Para que posição a etapa `i` volta. Quem não diz para onde volta, volta à anterior. */
function backTo(steps, i) {
  const to = steps.findIndex((x) => x.id === steps[i].to);
  return to < 0 ? Math.max(0, i - 1) : to;
}
/** O destino da volta por escrito: a conta depende dele, então a tela e o texto copiado têm de dizer qual é. */
export function placeOf(steps, i) {
  const to = backTo(steps, i);
  return to === i ? 'a própria etapa' : named(steps[to], to);
}

/** As etapas na forma que o motor pede, ou null se algum número não serve. */
function toEngine(steps) {
  const out = steps.map((s, i) => ({ days: daysOf(s.days), back: backOf(s.back) / 100, to: backTo(steps, i) }));
  return out.some((s) => Number.isNaN(s.days) || Number.isNaN(s.back)) ? null : out;
}

/** Diferença, em dias, que a tela já chama de igual. */
export const SAME = 0.05;

/**
 * O que a folha dá: { today, loop, changes: [{ mean, even }] }. `today` é null quando falta número ou quando o pedido
 * ficaria voltando para sempre (`loop`). `even`: quantos, de cada 100, teriam de voltar para o ganho sumir; só existe
 * quando a pessoa cortou os dias, deixou a volta como estava e há ganho.
 */
export function results(sheet) {
  const steps = toEngine(sheet.steps);
  const today = steps && average(steps);
  if (!today) return { today: null, loop: !!steps, changes: sheet.changes.map(() => ({ mean: null, even: null })) };
  return {
    today: today.mean,
    loop: false,
    perStep: today.perStep,
    changes: sheet.changes.map((c) => {
      const i = sheet.steps.findIndex((s) => s.id === c.step);
      const [days, back] = [daysOf(c.days), backOf(c.back) / 100];
      if (Number.isNaN(days) || Number.isNaN(back)) return { mean: null, even: null };
      const after = average(steps.map((s, k) => (k === i ? { ...s, days, back } : s)));
      const same = Math.abs(back - steps[i].back) < 1e-9 && days < steps[i].days;
      return { mean: after ? after.mean : null, loop: !after, even: same ? evenBack(steps, i, days, SAME) : null };
    }),
  };
}

/** Etapas que prendem o pedido para sempre: as que mais devolvem. Só interessa quando a folha está em `loop`. */
export function stuck(steps) {
  const most = Math.max(...steps.map((s) => backOf(s.back) || 0));
  return steps.filter((s) => backOf(s.back) === most).map((s) => s.id);
}

/**
 * Tira uma etapa. Quem voltava para ela passa a voltar para a anterior a ela, e as mudanças que eram nela saem junto.
 * `moved` e `lost` dizem quem, para a tela avisar.
 */
export function removeStep(sheet, id) {
  const at = sheet.steps.findIndex((s) => s.id === id);
  if (at < 0) return { sheet, moved: [], lost: [] };
  const left = sheet.steps.filter((s) => s.id !== id);
  const heir = left[Math.max(0, at - 1)]?.id ?? 0;
  const steps = left.map((s) => (s.to === id ? { ...s, to: heir } : s));
  // Volta para ela quem a escolheu e quem deixou "a anterior", se ela era a anterior.
  const moved = sheet.steps.flatMap((s, k) => (k !== at && backOf(s.back) > 0 && backTo(sheet.steps, k) === at ? [named(s, left.indexOf(s))] : []));
  const lost = sheet.changes.flatMap((c, k) => (c.step === id ? [c.what.trim() || `Mudança ${k + 1}`] : []));
  return { sheet: { ...sheet, steps, changes: sheet.changes.filter((c) => c.step !== id) }, moved, lost };
}

/** Um id que nenhuma linha teve: o maior mais um voltaria a usar o de uma linha tirada, e outra aba escreveria na linha errada. */
export function newId(list, random = Math.random) {
  let id;
  do id = 1 + Math.floor(random() * 999998);
  while (list.some((x) => x.id === id));
  return id;
}

/**
 * Desfaz uma retirada sem perder o que se escreveu depois dela, aqui ou em outra aba: volta o que saiu, e o resto fica como
 * está agora. before e after: a folha logo antes e logo depois da retirada. Null quando já não cabe.
 */
export function putBack(now, before, after) {
  const rows = (list) => {
    const out = [...now[list]];
    for (const [k, old] of before[list].entries()) {
      if (!after[list].some((x) => x.id === old.id) && !out.some((x) => x.id === old.id)) out.splice(Math.min(k, out.length), 0, old);
    }
    return out;
  };
  // A volta que mudou de destino por causa da retirada volta para onde ia, a não ser que alguém já a tenha trocado.
  const steps = rows('steps').map((s) => {
    const [old, then] = [before, after].map((x) => x.steps.find((y) => y.id === s.id));
    return old && then && old.to !== then.to && s.to === then.to ? { ...s, to: old.to } : s;
  });
  const changes = rows('changes').filter((c) => steps.some((s) => s.id === c.step));
  return steps.length > MAX_STEPS || changes.length > MAX_CHANGES ? null : { ...now, steps, changes };
}

/** Algum tempo do processo é palpite: a tela e o texto copiado prometem menos. */
export const hasGuess = (sheet) => sheet.steps.some((s) => s.source === 'chutei');
/** A diferença é pequena demais para o que se sabe? Com tempo chutado, menos de meio dia não diz nada. A tela e o texto copiado usam a mesma régua. */
export const tooSmall = (today, mean, guessed) => Math.abs(mean - today) < (guessed ? 0.5 : SAME) || (!guessed && today.toFixed(1) === mean.toFixed(1));

const one = (v) => v.toFixed(1).replace('.', ',');
/** Uma diferença em meios dias, por escrito. Arredondar o antes e o depois, cada um por si, inventaria um dia. */
function inHalves(diff) {
  const [whole, half] = [Math.floor(Math.round(2 * diff) / 2), Math.round(2 * diff) % 2 === 1];
  if (!whole) return 'meio dia';
  return `${whole} ${whole === 1 ? 'dia' : 'dias'}${half ? ' e meio' : ''}`;
}

/** O que a mudança supõe, de quanto para quanto. Sem isto, quem recebe o texto não tem como refazer nem contestar a conta. */
function supposes(steps, c) {
  const i = steps.findIndex((s) => s.id === c.step);
  const now = steps[i];
  const [days, was] = [c.days.trim(), now.days.trim()];
  const [back, before] = [backOf(c.back), backOf(now.back)];
  const speed = daysOf(days) === daysOf(was) ? `${days} dias por passagem, como hoje` : `de ${was} para ${days} dias por passagem`;
  const again = back > 0 ? `voltam ${c.back.trim()} de cada 100 para ${placeOf(steps, i)}` : 'ninguém volta';
  return `${speed}; ${again}${back === before ? ', como hoje' : ` (hoje, ${before > 0 ? now.back.trim() : 'ninguém'})`}`;
}

/**
 * O texto que se leva. Diz logo que é rascunho, de onde saiu cada número, o que cada mudança supõe e o que falta: campo
 * vazio aparece como falta. Com algum tempo chutado, a média sai em dias inteiros, e cada mudança em meios dias a menos ou a
 * mais: uma casa decimal pareceria medida.
 */
export function memo(sheet, day) {
  const r = results(sheet);
  const { steps } = sheet;
  const guessed = hasGuess(sheet);
  const shown = (v) => (guessed ? Math.round(v) : Number(v.toFixed(1)));
  const near = (v) => (shown(v) === 0 ? 'menos de um dia' : guessed ? `perto de ${shown(v)} ${shown(v) === 1 ? 'dia' : 'dias'}` : `${one(v)} dias`);
  const missing = (v, what) => v.trim() || what;
  const head = sheet.touched ? 'RASCUNHO PARA CONVERSA' : 'EXEMPLO INVENTADO, não é o nosso processo';
  const lines = [`${head}, ${day.split('-').reverse().join('/')}`, '', 'Nada aqui foi medido depois de uma mudança. É conta feita com os tempos abaixo.', ''];
  lines.push('O processo hoje, em dias úteis cada vez que passa por uma etapa:');
  steps.forEach((s, k) => {
    const back = backOf(s.back);
    const again = Number.isNaN(back) ? '; falta dizer quantos voltam' : back > 0 ? `; de cada 100, ${s.back.trim()} voltam para ${placeOf(steps, k)}` : '';
    lines.push(`- ${named(s, k)}: ${Number.isNaN(daysOf(s.days)) ? 'falta preencher' : s.days.trim()}${again} (${SOURCES[s.source]})`);
  });
  if (r.today === null) return [...lines, '', r.loop ? 'Do jeito que está, o pedido voltaria para sempre. Falta conferir quantos voltam.' : 'Falta preencher algum número para a conta sair.', ''].join('\n');
  lines.push('', `Tempo médio do pedido inteiro, contando as voltas: ${near(r.today)}.`);
  sheet.changes.forEach((c, k) => {
    const { mean, even, loop } = r.changes[k];
    const i = steps.findIndex((s) => s.id === c.step);
    lines.push('', `${k + 1}. ${missing(c.what, 'Mudança sem nome')}, em ${named(steps[i], i)}`);
    if (mean === null && !loop) lines.push('   Falta preencher os números desta mudança.');
    else {
      lines.push(`   Supõe ${supposes(steps, c)}.`);
      if (loop) lines.push('   Com tantos voltando, o pedido não termina nunca.');
      else if (tooSmall(r.today, mean, guessed)) lines.push(`   Tempo médio, se for assim: ${guessed ? 'quase o de hoje' : near(mean)}. Diferença pequena demais para estes números.`);
      else lines.push(`   Tempo médio, se for assim: ${guessed ? `cerca de ${inHalves(Math.abs(mean - r.today))} a ${mean < r.today ? 'menos' : 'mais'} que hoje` : near(mean)}.${even === null ? '' : ` Com ${even} de cada 100 voltando para ${placeOf(steps, i)}, o ganho some.`}`);
    }
    lines.push(`   Custo: ${missing(c.cost, 'falta pedir')}. Quem faz: ${missing(c.who, 'falta definir')}.`);
  });
  lines.push('', 'O que a conta não vê: fila na etapa seguinte, erro novo que a mudança crie, pedidos muito diferentes entre si.', 'Antes de decidir: medir pedidos nossos, antes e depois, do mesmo jeito.', '');
  return lines.join('\n');
}
