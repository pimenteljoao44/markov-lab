// Junta o que este aparelho tem com o que a conta tem, partindo da última versão em que os dois eram iguais (a base).
// Só há função pura aqui: quem lê, grava e fala com a rede é engine.js.
//
// Três regras valem para tudo. Se só um lado mudou, vale ele, e isso inclui apagar. Texto que mudou nos dois lados nunca é
// emendado nem jogado fora: um fica no campo e o outro vai para as versões guardadas (others.js). E juntar duas vezes dá o mesmo que juntar uma:
// quando a resposta da rede se perde, a mesma junção acontece de novo, e uma soma contaria tudo em dobro.
import { TRAIL_KEY, OTHERS_KEY } from '../progress.js';
import { REVIEW_KEY, LOG_KEY, INTERVALS, addDays, isDay } from '../review.js';
import { WORK_KEY } from '../work.js';
import { CALC_KEY } from '../../calc/state.js';
import { ENV_KEY } from '../../envelopes/progress.js';
import { DESK_KEY, SHEET_KEY } from '../../desk/progress.js';
import { AGENT_KEY } from '../../agent/progress.js';
import { RAG_KEY } from '../../retrieval/progress.js';
import { GUARD_KEY } from '../../guard/progress.js';
import { ownWork } from '../../models/origin.js';
import { canon, readOthers } from './others.js';

/** Muda quando um formato gravado muda. A conta recusa quem grava num formato mais velho que o dela. */
export const FORMAT = 1;

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const map = (v) => (isMap(v) ? v : {});
const strings = (v) => (Array.isArray(v) ? [...new Set(v.filter((x) => typeof x === 'string'))].sort() : []);
const mapValues = (v, fn) => Object.fromEntries(Object.entries(map(v)).map(([k, x]) => [k, fn(x, k)]).filter(([, x]) => x !== undefined));

const same = (a, b) => (a === undefined || b === undefined ? a === b : canon(a) === canon(b));

/** Só um lado mudou? Vale ele. Os dois? `tie(daqui, de lá)` decide. `undefined` quer dizer que o item não existe. */
function pick(base, mine, theirs, tie) {
  if (same(mine, theirs) || same(theirs, base)) return mine;
  return same(mine, base) ? theirs : tie(mine, theirs, base);
}

/** Junta item a item. */
function eachItem(base, mine, theirs, tie) {
  const out = {};
  for (const id of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const v = pick(base[id], mine[id], theirs[id], (m, t, b) => tie(m, t, b, id));
    if (v !== undefined) out[id] = v;
  }
  return out;
}

/** Quem só mudou de um lado e sumiu do outro continua: entre apagar e editar, vale o que se editou. */
const both = (tie) => (m, t, b, id) => (m === undefined ? t : t === undefined ? m : tie(m, t, b, id));
/** O mesmo, para o que não tem como guardar ao lado: ao recuperar um dia (`ctx.past`), o que existe agora fica como está. */
const edited = (ctx, tie) => both((m, t, b, id) => (ctx.past ? m : tie(m, t, b, id)));
const theirs = (ctx) => edited(ctx, (m, t) => t);

/**
 * A mesma versão foi para a lista aqui e lá, em momentos diferentes. O de cá é novidade para a conta, e a etiqueta que fica não
 * pode ser a que ela já tem: quem a viu lá pode estar para tirá-la.
 */
const newest = (m, t) => ((m.again ?? 0) > (t.again ?? 0) ? m : { ...m, again: (t.again ?? 0) + 1 });

/** Conjunto em que tirar também conta, como as marcas da trilha. */
function toggled(base, mine, them) {
  const has = (list, id) => list.includes(id);
  return [...new Set([...mine, ...them])].filter((id) => (has(mine, id) === has(them, id) || has(mine, id) !== has(base, id) ? has(mine, id) : has(them, id))).sort();
}
/** Conjunto que só cresce: o que foi concluído ou estudado não se desfaz. */
const union = (base, mine, them) => [...new Set([...mine, ...them])].sort();

/** Junta dois textos do mesmo campo. Vazio e ausente são a mesma coisa. */
function joinText(ctx, path, base = '', mine = '', them = '') {
  const v = pick(base, mine, them, (m, t) => {
    if (!m || !t) return m || t;
    if (m.includes(t)) return m;
    if (t.includes(m) && !ctx.past) return t; // quem cortou um trecho de propósito não o quer de volta no campo sem aviso
    ctx.others.push({ path, text: t });
    return m;
  });
  return v || undefined;
}
const texts = (ctx, path, base, mine, them) => mapValues({ ...them, ...mine }, (_, id) => joinText(ctx, `${path}/${id}`, base[id], mine[id], them[id]));

// ── cartões e habilidades: o relógio de um aparelho pode estar errado, e a conta sabe que dia é
const LONGEST = INTERVALS.at(-1);
const ahead = (day, today) => Boolean(today) && isDay(day) && day > addDays(today, 1);
/**
 * Um cartão respondido "em 2030" venceria só em 2030, e ganharia de todos os outros aparelhos. Volta a vencer já, e sem data
 * de resposta: com a de hoje, ganharia amanhã de novo da resposta certa.
 */
function sane(state, today) {
  if (!isMap(state) || !isDay(state.due)) return undefined;
  if (!today) return state;
  const late = addDays(today, LONGEST + 1);
  return { ...state, due: state.due > late ? today : state.due, last: ahead(state.last, today) ? null : state.last ?? null };
}
/** A resposta mais recente; no mesmo dia, quem respondeu mais vezes; no empate, o que volta antes. */
const latest = (ctx) => edited(ctx, (m, t) => {
  const order = [(m.last ?? '').localeCompare(t.last ?? ''), (m.reps || 0) - (t.reps || 0), t.due.localeCompare(m.due)];
  return order.find((x) => x !== 0) > 0 ? m : t;
});
/** Contagem por casa. O maior valor, e não a soma: a mesma resposta pode chegar duas vezes. */
const largest = (ctx) => edited(ctx, (m, t) => m.map((v, i) => Math.max(v, t[i] ?? 0)));

// ── o que cada chave guarda
/** `read` diz o que da chave vai para a conta; o que ele deixa de fora fica só no aparelho. */
const lab = (extra = {}) => ({
  read: (raw) => ({ completed: strings(raw.completed), ...Object.fromEntries(Object.entries(extra).map(([name, read]) => [name, read(raw[name])])) }),
  // Aqui tudo só cresce: concluir e descobrir não se desfazem.
  join: (ctx, base, mine, them) => ({ completed: union(null, mine.completed, them.completed), ...Object.fromEntries(Object.keys(extra).map((name) => [name, either(mine[name], them[name])])) }),
});
const either = (a, b) => (isMap(a) ? Object.fromEntries(Object.keys({ ...a, ...b }).map((k) => [k, either(a?.[k], b?.[k])])) : Boolean(a) || Boolean(b));
const list = (field, join) => ({
  read: (raw) => ({ [field]: strings(raw[field]) }),
  join: (ctx, base, mine, them) => ({ [field]: join(base[field], mine[field], them[field]) }),
});

/** As histórias em partes (storyState.js): a rodada mais nova vale inteira, a primeira aposta vale, terminar não se desfaz. */
const story = {
  // Em que parte a pessoa está é de cada aparelho: a página acha sozinha a parte que falta.
  read: ({ at, ...raw }) => ({ ...raw, steps: Array.isArray(raw.steps) ? raw.steps : [], bets: map(raw.bets), done: strings(raw.done), round: Number.isInteger(raw.round) ? raw.round : 0 }),
  join(ctx, base, mine, them) {
    const done = union(null, mine.done, them.done);
    if (mine.round !== them.round) return { ...(ctx.past || mine.round > them.round ? mine : them), done };
    const { steps: a, bets: x, done: _, round, ...rest } = mine;
    const { steps: b, bets: y, done: __, round: ___, ...others } = them;
    return { ...eachItem(base.round === round ? base : {}, rest, others, theirs(ctx)), steps: a.length < b.length ? b.map((v, i) => Math.max(v, a[i] ?? 0)) : a.map((v, i) => Math.max(v, b[i] ?? 0)), bets: ctx.past ? { ...y, ...x } : { ...x, ...y }, done, round };
  },
  /** Só abrir a página já grava uma história em branco: ela não pode valer como começo de ninguém. */
  blank: (v) => v.round === 0 && !v.done.length && !Object.keys(v.bets).length && v.steps.every((x) => !x),
};

/** O que só faz sentido inteiro. Mudou nos dois lados: vale o mais novo, e o outro vai inteiro para as versões guardadas. */
const whole = (ctx, path) => both((m, t) => {
  const [win, lose] = ctx.newer === 'mine' ? [m, t] : [t, m];
  ctx.others.push({ path, text: canon(lose), whole: true });
  return win;
});
/**
 * Um modelo pronto que ninguém mudou. A página antiga gravava o de fábrica só de trocar de nível. Só ter arrastado os potes
 * não conta como mudança: a posição volta com o modelo, e não é o que a pessoa montou.
 */
function readyMade(chain) {
  try {
    if (chain.meta?.custom === true) return false; // trocou título, unidade ou passo: `ownWork` não olha isso
    const { own, names, numbers } = ownWork(chain);
    return !own && !names && !numbers;
  } catch {
    return false; // sem origem não dá para saber: na dúvida, é da pessoa
  }
}

const RULES = {
  [TRAIL_KEY]: {
    read: (raw) => ({ checks: strings(raw.checks), notes: mapValues(raw.notes, (x) => (typeof x === 'string' && x ? x : undefined)) }),
    join: (ctx, base, mine, them) => ({ checks: toggled(base.checks, mine.checks, them.checks), notes: texts(ctx, 'notes', base.notes, mine.notes, them.notes) }),
  },
  [REVIEW_KEY]: {
    read: (raw, { today }) => ({
      cards: mapValues(raw.cards, (x) => sane(x, today)),
      intro: isDay(raw.intro?.day) && !ahead(raw.intro.day, today) ? { day: raw.intro.day, n: raw.intro.n || 0 } : { day: null, n: 0 },
      moves: mapValues(raw.moves, (x) => (Array.isArray(x) ? x : undefined)),
    }),
    join: (ctx, base, mine, them) => ({
      cards: eachItem(base.cards, mine.cards, them.cards, latest(ctx)),
      intro: pick(base.intro, mine.intro, them.intro, (m, t) => (m.day === t.day ? (m.n > t.n ? m : t) : (m.day ?? '') > (t.day ?? '') ? m : t)),
      moves: eachItem(base.moves, mine.moves, them.moves, largest(ctx)),
    }),
  },
  [LOG_KEY]: { read: (raw, { today }) => ({ days: strings(raw.days).filter((d) => isDay(d) && !ahead(d, today)) }), join: (ctx, base, mine, them) => ({ days: union(null, mine.days, them.days).slice(-400) }) },
  [WORK_KEY]: {
    read: (raw) => ({ rubric: mapValues(raw.rubric, (x) => (Array.isArray(x) ? strings(x) : undefined)), docs: mapValues(raw.docs, (doc) => (isMap(doc) ? mapValues(doc, (x) => (typeof x === 'string' && x ? x : undefined)) : undefined)) }),
    join: (ctx, base, mine, them) => ({
      rubric: eachItem(base.rubric, mine.rubric, them.rubric, both((m, t, b) => toggled(b ?? [], m, t))),
      docs: Object.fromEntries([...new Set([...Object.keys(mine.docs), ...Object.keys(them.docs)])].map((id) => [id, texts(ctx, `docs/${id}`, map(base.docs[id]), map(mine.docs[id]), map(them.docs[id]))])),
    }),
  },
  [CALC_KEY]: {
    read: (raw, { today }) => ({
      completed: strings(raw.completed),
      level: mapValues(raw.level, (x) => (Number.isInteger(x) ? x : undefined)),
      days: mapValues(raw.days, (x, day) => (isDay(day) && !ahead(day, today) && isMap(x) ? x : undefined)),
      skills: mapValues(raw.skills, (x) => sane(x, today)),
      guess: raw.guess === true,
      guesses: Array.isArray(raw.guesses) ? raw.guesses.filter((x) => typeof x === 'number') : [],
    }),
    join: (ctx, base, mine, them) => ({
      completed: union(null, mine.completed, them.completed),
      // Sem base, o nível 1 de quem acabou de entrar não diz nada: vale o mais alto. Depois, o da conta.
      level: eachItem(base.level, mine.level, them.level, edited(ctx, (m, t) => (ctx.first ? Math.max(m, t) : t))),
      days: eachItem(base.days, mine.days, them.days, edited(ctx, (m, t) => (m.total > t.total || (m.total === t.total && m.right > t.right) ? m : t))),
      skills: eachItem(base.skills, mine.skills, them.skills, latest(ctx)),
      guess: ctx.past ? mine.guess : pick(base.guess, mine.guess, them.guess, (m, t) => t),
      guesses: pick(base.guesses, mine.guesses, them.guesses, (m, t) => (ctx.past || m.length > t.length ? m : t)),
    }),
  },
  'markovlab:v3': {
    // O nível aberto, o jeito de ver a matriz e a pilha de desfazer ficam no aparelho.
    read: (raw) => ({ completed: strings(raw.completed), chains: mapValues(raw.chains, (x) => (isMap(x) ? x : undefined)) }),
    join: (ctx, base, mine, them) => ({ completed: union(null, mine.completed, them.completed), chains: eachItem(base.chains, mine.chains, them.chains, both((m, t, b, id) => (ctx.first && readyMade(m) ? t : ctx.first && readyMade(t) ? m : whole(ctx, `chains/${id}`)(m, t)))) }),
  },
  'markovlab:course': list('done', toggled),
  'llmlab:caderno': list('seen', union),
  'vectorlab:caderno': list('seen', union),
  'gradlab:caderno': list('seen', union),
  // Dos laboratórios vai o que se concluiu. O texto colado no de LLM não vai nunca: a tela promete que fica no aparelho.
  'llmlab:v1': lab({ bridged: (v) => v === true }),
  'vectorlab:v1': lab(),
  'gradlab:v1': lab({ pits: (v) => ({ deep: v?.deep === true, shallow: v?.shallow === true }) }),
  [ENV_KEY]: story,
  [DESK_KEY]: story,
  [RAG_KEY]: story,
  [AGENT_KEY]: story,
  [GUARD_KEY]: story,
  // Um processo com os dias de um aparelho e as voltas do outro nunca existiu: a folha vale inteira.
  [SHEET_KEY]: { read: (raw) => raw, join: (ctx, base, mine, them) => pick(ctx.first ? undefined : base, mine, them, whole(ctx, 'folha')), blank: (v) => v.touched === false || !Array.isArray(v.steps) },
  // Textos que perderam a vez no campo e esperam a pessoa decidir: { id: { path, text } }.
  [OTHERS_KEY]: { read: readOthers, join: (ctx, base, mine, them) => eachItem(base, mine, them, edited(ctx, newest)) },
};

/** As chaves que vão para a conta. A das versões guardadas vem por último: juntar as outras pode acrescentar a ela. */
export const SYNCED = Object.keys(RULES);
/** O que é de cada aparelho, dito por extenso: chave nova que não esteja aqui nem ali derruba o teste. */
export const LOCAL_ONLY = ['markovlab:coach'];

/** Lê um texto gravado, ou null se não há nada que se aproveite. */
function parse(key, text, ctx) {
  try {
    const raw = JSON.parse(text);
    return isMap(raw) ? RULES[key].read(raw, ctx) : null;
  } catch {
    return null; // salvamento corrompido não é "a pessoa apagou tudo": não sobe
  }
}

/** Do que o aparelho gravou, o que vai para a conta. null: não há nada, ou não dá para ler. */
export function outgoing(key, text, ctx = {}) {
  const v = text === null || text === undefined ? null : parse(key, text, ctx);
  return v && canon(v);
}

/** Um salvamento que não diz nada de ninguém: vazio, ou o que uma página grava só de ser aberta. */
export function isBlank(key, text) {
  const v = text === null ? null : parse(key, text, {});
  return !v || canon(v) === canon(RULES[key].read({}, {})) || Boolean(RULES[key].blank?.(v));
}

/** O que gravar no aparelho: o resultado da junção, com o que é só dele por cima do que já estava. */
export function incoming(key, merged, local) {
  const next = JSON.parse(merged);
  if (key === OTHERS_KEY || key === SHEET_KEY) return JSON.stringify(next);
  let mine = {};
  try {
    mine = map(JSON.parse(local));
  } catch {
    /* nada que se aproveite aqui */
  }
  return JSON.stringify({ ...mine, ...next });
}

/**
 * O que é igual em todos estes salvamentos da mesma chave. Serve de base quando não se sabe de qual deles a conta partiu: o
 * que está igual em todos com certeza estava lá, e o que muda de um para outro fica sem base, e se junta sem ninguém vencer.
 */
export function agreed(key, texts) {
  const common = (values) => {
    const [first, ...rest] = values;
    if (values.every(isMap)) return mapValues(first, (_, k) => (rest.every((v) => Object.hasOwn(v, k)) ? common(values.map((v) => v[k])) : undefined));
    if (values.every((v) => Array.isArray(v) && v.every((x) => typeof x === 'string'))) return first.filter((x) => rest.every((v) => v.includes(x)));
    return rest.every((v) => same(v, first)) ? first : undefined;
  };
  const read = texts.map((text) => parse(key, text, {}));
  return read.every(Boolean) ? canon(common(read)) : null;
}

/**
 * Junta. `base`, `mine` e `theirs` são textos de `outgoing`, ou null. Devolve:
 * `text`: o resultado; `others`: o que mudou nos dois lados e perdeu a vez, para ser guardado antes de gravar o resultado.
 * newer ('mine' ou 'theirs') só desempata o que não se divide; today é o dia, segundo o relógio da conta.
 *
 * Sem base e com newer 'mine', o outro lado é um dia passado deste mesmo caderno (`recover`, em engine.js): ele só preenche o
 * que hoje falta. O que existe agora fica como está, e o texto ou modelo diferente vai para `others`.
 */
export function merge(key, { base = null, mine = null, theirs: them = null }, { newer = 'theirs', today } = {}) {
  const ctx = { newer, today, others: [], first: base === null, past: base === null && newer === 'mine' };
  const done = (text) => ({ text, others: ctx.others.map((o) => ({ ...o, path: `${key}/${o.path}` })) });
  if (mine === null || them === null || mine === them) return done(mine ?? them);
  const [m, t] = [parse(key, mine, ctx), parse(key, them, ctx)];
  if (!m || !t) return done(m ? mine : them);
  const { blank, join } = RULES[key];
  // Sem base, os dois começaram separados, e o que ninguém tocou perde para qualquer coisa.
  if (blank && ctx.first && (blank(m) || blank(t))) return done(blank(m) ? them : mine);
  return done(canon(join(ctx, (base !== null && parse(key, base, ctx)) || RULES[key].read({}, ctx), m, t)));
}
