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

/** As etapas na forma que o motor pede, ou null se algum número não serve. Quem não diz para onde volta, volta à anterior. */
function toEngine(steps) {
  const out = steps.map((s, i) => {
    const to = steps.findIndex((x) => x.id === s.to);
    return { days: daysOf(s.days), back: backOf(s.back) / 100, to: to < 0 ? Math.max(0, i - 1) : to };
  });
  return out.some((s) => Number.isNaN(s.days) || Number.isNaN(s.back)) ? null : out;
}

/**
 * O que a folha dá: { today, loop, changes: [{ mean, even }] }. `today` é null quando falta número ou quando o pedido
 * ficaria voltando para sempre (`loop`). `even`: quantos, de cada 100, teriam de voltar para o ganho sumir; só existe
 * quando a pessoa mudou os dias e deixou a volta como estava.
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
      const even = same && (i > 0 || back > 0) ? evenBack(steps, i, days) : null;
      return { mean: after ? after.mean : null, loop: !after, even: even === null ? null : Math.max(Math.round(100 * even), Math.floor(100 * back) + 1) };
    }),
  };
}

const one = (v) => v.toFixed(1).replace('.', ',');
/** Tira uma etapa. Quem voltava para ela passa a voltar para a anterior a ela, e a tela avisa quais. */
export function removeStep(sheet, id) {
  const at = sheet.steps.findIndex((s) => s.id === id);
  const steps = sheet.steps.filter((s) => s.id !== id);
  const heir = steps[Math.max(0, at - 1)]?.id ?? 0;
  const moved = steps.filter((s) => s.to === id).map((s) => s.name);
  return { sheet: { ...sheet, steps: steps.map((s) => (s.to === id ? { ...s, to: heir } : s)), changes: sheet.changes.filter((c) => c.step !== id) }, moved };
}

/**
 * O texto que se leva. Diz logo que é rascunho, de onde saiu cada número e o que falta: campo vazio aparece como falta.
 * Com algum tempo chutado, a média sai em dias inteiros: uma casa decimal pareceria medida.
 */
export function memo(sheet, day) {
  const r = results(sheet);
  const name = (id) => sheet.steps.find((s) => s.id === id)?.name.trim() || 'etapa sem nome';
  const guessed = sheet.steps.some((s) => s.source === 'chutei');
  const near = (v) => (guessed ? `perto de ${Math.round(v)} ${Math.round(v) === 1 ? 'dia' : 'dias'}` : `${one(v)} dias`);
  const shown = (v) => (guessed ? Math.round(v) : Number(v.toFixed(1)));
  const missing = (v, what) => v.trim() || what;
  const head = sheet.touched ? 'RASCUNHO PARA CONVERSA' : 'EXEMPLO INVENTADO, não é o nosso processo';
  const lines = [`${head}, ${day.split('-').reverse().join('/')}`, '', 'Nada aqui foi medido depois de uma mudança. É conta feita com os tempos abaixo.', ''];
  lines.push('O processo hoje, em dias úteis cada vez que passa por uma etapa:');
  for (const s of sheet.steps) {
    const back = backOf(s.back);
    lines.push(`- ${s.name.trim() || 'etapa sem nome'}: ${Number.isNaN(daysOf(s.days)) ? 'falta preencher' : s.days.trim()}${back > 0 ? `; de cada 100, ${s.back.trim()} voltam${s.to ? ` para ${name(s.to)}` : ''}` : ''} (${SOURCES[s.source]})`);
  }
  if (r.today === null) return [...lines, '', r.loop ? 'Do jeito que está, o pedido voltaria para sempre. Falta conferir quantos voltam.' : 'Falta preencher algum número para a conta sair.', ''].join('\n');
  lines.push('', `Tempo médio do pedido inteiro, contando as voltas: ${near(r.today)}.`);
  sheet.changes.forEach((c, k) => {
    const { mean, even } = r.changes[k];
    lines.push('', `${k + 1}. ${missing(c.what, 'Mudança sem nome')}, em ${name(c.step)}`);
    if (mean === null) lines.push('   Falta preencher os números desta mudança.');
    // Meio dia, com tempo chutado: abaixo disso o arredondamento inventaria um dia de diferença, ou esconderia um que há.
    else if (shown(mean) === shown(r.today) || Math.abs(mean - r.today) < (guessed ? 0.5 : 0.05)) lines.push(`   Tempo médio: ${near(mean)}. Diferença pequena demais para estes números.`);
    else lines.push(`   Tempo médio: ${near(mean)}${even === null ? '.' : `, se os que voltam não aumentarem. Com ${even} de cada 100 voltando, o ganho some.`}`);
    lines.push(`   Custo: ${missing(c.cost, 'falta pedir')}. Quem faz: ${missing(c.who, 'falta definir')}.`);
  });
  lines.push('', 'O que a conta não vê: fila na etapa seguinte, erro novo que a mudança crie, pedidos muito diferentes entre si.', 'Antes de decidir: medir pedidos nossos, antes e depois, do mesmo jeito.', '');
  return lines.join('\n');
}
