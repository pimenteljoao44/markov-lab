// Treino diário de conta e lógica: gera as perguntas, corrige e ajusta o nível.
// Tudo é função pura com o sorteio injetado, para o teste poder conferir milhares de perguntas.
//
// Uma pergunta: { kind, prompt, answer, options?, how, paper? }.
//   answer   número (inteiro) ou, com `options`, o índice da certa
//   how      o caminho de cabeça: é o que se treina, mais do que o resultado
//   paper    a mesma conta para abrir na folha, quando a pessoa quer ver por quê
//   skill    a habilidade que ela treina (skills.js), ou null quando não há nada que costume escapar
//   hints    dicas, da mais leve à mais forte; nenhuma diz a resposta
//   back     veio porque a habilidade escapou antes

import { MAX_LEVEL } from './state.js';
import { logicQuestion, logicSkill } from './logic.js';
import { traceQuestion, traceSkill } from './trace.js';
import { skillOf } from './skills.js';
import { addHints, subHints, mulHints, divHints, percentHints } from './hints.js';

/** Uma sessão: três contas, uma de lógica e uma de código. Curta de propósito: cabe antes de qualquer outra coisa. */
export const SET = ['conta', 'conta', 'conta', 'logica', 'codigo'];

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.').replace('-', '−');

// ── o caminho de cabeça

/** Somar: completa a dezena mais próxima quando falta pouco; senão, soma as dezenas e depois as unidades. */
export function howAdd(a, b) {
  const unit = b % 10;
  if (unit >= 7) return `${fmt(a)} + ${fmt(b + 10 - unit)} = ${fmt(a + b + 10 - unit)}, menos ${10 - unit} que pus a mais: ${fmt(a + b)}.`;
  if (unit && b > 10) return `${fmt(a)} + ${fmt(b - unit)} = ${fmt(a + b - unit)}, mais ${unit}: ${fmt(a + b)}.`;
  return `${fmt(a)} + ${fmt(b)} = ${fmt(a + b)}.`;
}

export function howSub(a, b) {
  const unit = b % 10;
  if (unit >= 7) return `${fmt(a)} − ${fmt(b + 10 - unit)} = ${fmt(a - b - 10 + unit)}, mais ${10 - unit} que tirei a mais: ${fmt(a - b)}.`;
  if (unit && b > 10) return `${fmt(a)} − ${fmt(b - unit)} = ${fmt(a - b + unit)}, menos ${unit}: ${fmt(a - b)}.`;
  return `${fmt(a)} − ${fmt(b)} = ${fmt(a - b)}.`;
}

/** Multiplicar: quebra um dos números em dezenas e unidades, faz as duas partes e soma. */
export function howMul(a, b) {
  const [big, small] = a >= b ? [a, b] : [b, a];
  // Tabuada: apoiar no vizinho que se sabe de cor. Repetir "7 × 8 = 56" não ensina caminho nenhum.
  if (big === 9) return `10 × ${small} = ${10 * small}, menos ${small}: ${9 * small}.`;
  if (big < 10 && small > 1) return `${big} × ${small - 1} = ${big * (small - 1)}, mais ${big}: ${big * small}.`;
  const parts = String(big).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter(Boolean);
  if (parts.length < 2) return `${fmt(big)} × ${fmt(small)} = ${fmt(big * small)}.`;
  return `Quebro o ${fmt(big)}: ${parts.map((p) => `${fmt(p)} × ${fmt(small)} = ${fmt(p * small)}`).join('; ')}. Somando: ${fmt(big * small)}.`;
}

/** Dividir: quebra o dividendo em pedaços redondos que o divisor conhece. Só para divisão exata. */
export function howDiv(a, b) {
  const parts = String(a / b).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter(Boolean);
  if (parts.length < 2) return `${fmt(b)} × ${fmt(a / b)} = ${fmt(a)}, então dá ${fmt(a / b)}.`;
  return `Quebro o ${fmt(a)}: ${parts.map((p) => `${fmt(p * b)} ÷ ${fmt(b)} = ${fmt(p)}`).join('; ')}. Somando: ${fmt(a / b)}.`;
}

const PERCENT = {
  5: (n) => `10% é ${fmt(n / 10)}; a metade disso é ${fmt(n / 20)}.`,
  10: (n) => `10% é o número dividido por 10: ${fmt(n / 10)}.`,
  15: (n) => `10% é ${fmt(n / 10)} e 5% é a metade, ${fmt(n / 20)}. Juntos: ${fmt((n * 15) / 100)}.`,
  20: (n) => `10% é ${fmt(n / 10)}; o dobro é ${fmt(n / 5)}.`,
  25: (n) => `25% é um quarto: metade é ${fmt(n / 2)}, metade de novo é ${fmt(n / 4)}.`,
  30: (n) => `10% é ${fmt(n / 10)}; três vezes isso é ${fmt((n * 30) / 100)}.`,
  50: (n) => `50% é a metade: ${fmt(n / 2)}.`,
};

// ── contas

/** Um problema escrito ganha, antes das dicas da conta, a que diz que conta ele é. */
const story = (hints, first) => (first ? [first, ...hints.slice(1)] : hints);
const add = (a, b, prompt = `${fmt(a)} + ${fmt(b)}`) => ({ prompt, answer: a + b, how: howAdd(a, b), paper: ['add', a, b], skill: (a % 10) + (b % 10) > 9 || (Math.floor(a / 10) % 10) + (Math.floor(b / 10) % 10) > 9 ? 'vai-um' : null, hints: addHints(a, b) });
const sub = (a, b, prompt = `${fmt(a)} − ${fmt(b)}`) => ({ prompt, answer: a - b, how: howSub(a, b), paper: ['sub', a, b], skill: a % 10 < b % 10 || Math.floor(a / 10) % 10 < Math.floor(b / 10) % 10 ? 'emprestado' : null, hints: subHints(a, b) });
const mul = (a, b, prompt = `${fmt(a)} × ${fmt(b)}`, first = '') => ({ prompt, answer: a * b, how: howMul(a, b), paper: ['mul', Math.max(a, b), Math.min(a, b)], skill: Math.max(a, b) < 10 ? 'tabuada' : 'vezes', hints: story(mulHints(a, b), first) });
const div = (a, b, prompt = `${fmt(a)} ÷ ${fmt(b)}`, first = '') => ({ prompt, answer: a / b, how: howDiv(a, b), paper: ['div', a, b], skill: /0[1-9]/.test(a / b) ? 'zero-quociente' : a / b < 10 ? 'tabuada' : 'dividir', hints: story(divHints(a, b), first) });
const percent = (p, n, prompt = `${p}% de ${fmt(n)}`) => ({ prompt, answer: (n * p) / 100, how: PERCENT[p](n), skill: 'porcentagem', hints: percentHints(p, n) });
/** Porcentagem que depois sai do total: desconto, ou o que sobra. */
const without = (p, n, prompt, tail) => {
  const x = percent(p, n);
  return { ...x, prompt: prompt(p), answer: n - x.answer, how: `${x.how} ${tail(x.answer)}`, hints: [`Primeiro ache ${p}% de ${fmt(n)}. Depois tire do total.`, x.hints[1], `${p}% de ${fmt(n)} é ${fmt(x.answer)}. Falta tirar de ${fmt(n)}.`] };
};
const minutes = (h, m) => ({ prompt: `Uma rotina leva ${h} h ${m} min. Quantos minutos são?`, answer: h * 60 + m, how: `${h} × 60 = ${h * 60}, mais ${m}: ${h * 60 + m}.`, skill: 'tempo', hints: ['Uma hora tem 60 minutos.', 'Multiplique as horas por 60 e some os minutos.', `${h} × 60 = ${h * 60}. Falta somar ${m}.`] });

/** Ordem de grandeza: escolher entre respostas dez vezes diferentes, como quem confere um número numa reunião. */
function estimate(rand) {
  const a = between(rand, 21, 98);
  const b = between(rand, 11, 98) * 100 + between(rand, 1, 99);
  const [ra, rb] = [Math.round(a / 10) * 10, Math.round(b / 1000) * 1000 || 1000];
  const near = ra * rb;
  // A certa cai em qualquer posição: se fosse sempre a do meio, em dois dias ninguém mais precisaria estimar.
  const answer = Math.floor(rand() * 3);
  const options = [0, 1, 2].map((i) => `cerca de ${fmt(near * 10 ** (i - answer))}`);
  return { prompt: `Sem fazer a conta exata: ${fmt(a)} pedidos por dia, cada um de R$ ${fmt(b)}. Quanto dá por dia?`, options, answer, how: `Arredondo: ${fmt(ra)} × ${fmt(rb)} = ${fmt(near)}. O exato é ${fmt(a * b)}, da mesma ordem.`, skill: 'grandeza', hints: ['Arredonde cada número até sobrar um algarismo e zeros.', `Fica ${fmt(ra)} × ${fmt(rb)}.`, `${ra / 10} × ${rb / 1000} = ${(ra / 10) * (rb / 1000)}. Agora conte os zeros que ficaram de fora.`] };
}

const CONTA = {
  1: [(r) => add(between(r, 12, 89), between(r, 11, 49)), (r) => { const b = between(r, 11, 48); return sub(b + between(r, 11, 49), b); }, (r) => mul(between(r, 3, 9), between(r, 3, 9))],
  2: [(r) => mul(between(r, 12, 49), between(r, 3, 9)), (r) => { const b = between(r, 3, 9); return div(b * between(r, 12, 60), b); }, (r) => add(between(r, 120, 780), between(r, 15, 98)),
    (r) => { const n = between(r, 12, 45); const h = between(r, 3, 8); return mul(n, h, `Um robô lança ${n} notas por hora. Quantas em ${h} horas?`, `São ${h} vezes ${n} notas: é uma multiplicação.`); }],
  3: [(r) => percent(pick(r, [5, 10, 20, 25, 50]), between(r, 3, 45) * 20), (r) => { const b = between(r, 120, 480); return sub(b + between(r, 105, 510), b); }, (r) => mul(between(r, 13, 89), pick(r, [11, 12, 15])),
    (r) => { const n = between(r, 4, 9); const q = between(r, 21, 95); return div(n * q, n, `${fmt(n * q)} chamados divididos por igual entre ${n} pessoas. Quantos para cada uma?`, `Repartir por igual é dividir: ${fmt(n * q)} ÷ ${n}.`); }],
  4: [(r) => mul(between(r, 21, 79), between(r, 13, 39)), (r) => { const b = between(r, 12, 25); return div(b * between(r, 21, 85), b); },
    (r) => { const n = between(r, 4, 40) * 20; return without(pick(r, [5, 10, 15, 20, 25, 30]), n, (p) => `Um item de R$ ${fmt(n)} tem ${p}% de desconto. Por quanto sai?`, (off) => `Tirando de ${fmt(n)}: ${fmt(n - off)}.`); },
    (r) => minutes(between(r, 2, 6), between(r, 2, 11) * 5)],
  5: [estimate, (r) => mul(between(r, 31, 98), between(r, 23, 89)), (r) => { const b = between(r, 14, 48); return div(b * between(r, 105, 420), b); },
    (r) => { const n = between(r, 2, 12) * 1000; return without(pick(r, [5, 10, 15, 20, 25]), n, (p) => `A equipe trata ${fmt(n)} documentos por mês e a automação resolve ${p}% deles. Quantos sobram para as pessoas?`, (off) => `Sobram ${fmt(n)} − ${fmt(off)} = ${fmt(n - off)}.`); }],
};

/** Contas de uma habilidade só, para a que voltou: os números são montados para ela aparecer de verdade. */
const BY_SKILL = {
  // Unidades que passam de 10; do nível 3 em diante, com centenas.
  'vai-um': (r, lv) => { const u = between(r, 1, 9); const w = between(r, 10 - u, 9); return add(between(r, 1, lv >= 3 ? 48 : 8) * 10 + u, between(r, 1, lv >= 3 ? 38 : 4) * 10 + w); },
  // A unidade de cima é menor que a de baixo: sem emprestar, não sai.
  emprestado: (r, lv) => { const w = between(r, 1, 9); const u = between(r, 0, w - 1); const low = between(r, 1, lv >= 3 ? 38 : 4); return sub((low + between(r, 1, lv >= 3 ? 48 : 5)) * 10 + u, low * 10 + w); },
  tabuada: (r) => mul(between(r, 3, 9), between(r, 3, 9)),
  vezes: (r, lv) => (lv >= 4 ? mul(between(r, 21, 79), between(r, 13, 39)) : mul(between(r, 12, 49), between(r, 3, 9))),
  dividir: (r, lv) => { const b = lv >= 4 ? between(r, 12, 25) : between(r, 3, 9); const q = between(r, 2, 8) * 10 + between(r, 1, 9); return div(b * q, b); },
  'zero-quociente': (r) => { const b = between(r, 3, 9); return div(b * (between(r, 1, 4) * 100 + between(r, 1, 9)), b); },
  porcentagem: (r) => percent(pick(r, [5, 10, 15, 20, 25, 30, 50]), between(r, 3, 45) * 20),
  tempo: (r) => minutes(between(r, 2, 6), between(r, 2, 11) * 5),
  grandeza: (r) => estimate(r),
};
/** O nível de verdade da pergunta: 5 × 5 é nível 1, mesmo para quem está no 5. */
const levelOf = (id, lv) => ({ 'vai-um': lv >= 3 ? 3 : 1, emprestado: lv >= 3 ? 3 : 1, tabuada: 1, vezes: lv >= 4 ? 4 : 2, dividir: lv >= 4 ? 4 : 2, 'zero-quociente': 2, porcentagem: 3, tempo: 4, grandeza: 5 })[id];

const clean = (q) => {
  // A dica pode, por acaso, trazer o número da resposta ("faltam 12", e dá 12): aí ela sai.
  const numbers = (s) => (s.match(/\d[\d.]*/g) || []).map((x) => x.replace(/\.$/, ''));
  const spoils = q.options ? () => false : (h) => numbers(h).includes(fmt(q.answer)) && !numbers(q.prompt).includes(fmt(q.answer));
  const hints = q.hints.filter((h) => !spoils(h));
  return { ...q, hints: hints.length ? hints : ['Faça em duas partes: primeiro as dezenas, depois as unidades.'] };
};

/** Tenta de novo quando a pergunta já saiu na sessão: repetir a mesma não treina nada. */
function fresh(make, avoid, skip = []) {
  let q = make();
  for (let i = 0; i < 40 && (avoid.includes(q.prompt) || skip.includes(q.skill)); i++) q = make();
  return clean(q);
}

/** Uma pergunta de um tipo e nível. `avoid` traz as que já saíram; `skip`, as habilidades que terão a sua própria pergunta. */
export function question(kind, level, rand, avoid = [], skip = []) {
  const lv = Math.min(MAX_LEVEL, Math.max(1, level));
  return fresh(() => ({ kind, level: lv, ...(kind === 'conta' ? pick(rand, CONTA[lv])(rand) : (kind === 'logica' ? logicQuestion : traceQuestion)(lv, rand)) }), avoid, skip);
}

/** Uma pergunta que treina justamente uma habilidade, na altura do nível da pessoa. */
export function skillQuestion(id, level, rand, avoid = []) {
  const { kind } = skillOf(id);
  const make = {
    conta: () => ({ level: levelOf(id, level), ...BY_SKILL[id](rand, level), skill: id }),
    logica: () => logicSkill(id, level, rand),
    codigo: () => traceSkill(id, level, rand),
  }[kind];
  return fresh(() => ({ kind, ...make(), back: true }), avoid);
}

/**
 * As cinco perguntas de hoje. Lógica e código sobem de nível juntos.
 * `due` são as habilidades que voltam hoje: entram no lugar de perguntas do mesmo tipo, no máximo duas de conta, para o
 * treino continuar misturado. As que não couberem ficam para amanhã.
 */
export function buildSet(levels, rand, due = []) {
  const waiting = due.map(skillOf).filter(Boolean);
  const room = { conta: 2, logica: 1, codigo: 1 };
  const out = [];
  SET.forEach((kind, i) => {
    const level = levels[kind === 'conta' ? 'conta' : 'logica'];
    const avoid = out.map((q) => q.prompt);
    const k = i ? waiting.findIndex((s) => s.kind === kind) : -1; // a primeira é sempre nova: começar pelo que escapou desanima
    if (k < 0 || !room[kind]) return out.push(question(kind, level, rand, avoid, due));
    room[kind]--;
    out.push(skillQuestion(waiting.splice(k, 1)[0].id, level, rand, avoid));
  });
  return out;
}

/** Cinco perguntas de uma habilidade só, quando a pessoa pede para treiná-la agora. */
export function focusSet(id, levels, rand) {
  const out = [];
  for (let i = 0; i < SET.length; i++) out.push({ ...skillQuestion(id, levels[skillOf(id).kind === 'conta' ? 'conta' : 'logica'], rand, out.map((q) => q.prompt)), back: false });
  return out;
}

/**
 * Lê a resposta digitada: aceita espaço, ponto de milhar e sinal. Devolve null quando não é um número inteiro.
 * Com `decimals`, aceita também vírgula, e o ponto de quem digita "197.4" no teclado do celular.
 */
export function readAnswer(text, { decimals = false } = {}) {
  let s = String(text ?? '').trim();
  // "0.025" nunca é milhar; "1.200" é.
  if (decimals && /^-?(0\.\d+|\d+\.(\d{1,2}|\d{4,}))$/.test(s)) s = s.replace('.', ',');
  s = s.replace(/[\s.]/g, '').replace('−', '-').replace(/^R\$/i, '').replace(/,0+$/, '');
  return (decimals ? /^-?\d{1,12}(,\d{1,6})?$/ : /^-?\d{1,12}$/).test(s) ? Number(s.replace(',', '.')) : null;
}

export const isRight = (q, given) => given !== null && given === q.answer;

/**
 * O nível depois da sessão, por assunto: tudo certo, e sem dica, sobe um; metade ou menos desce um.
 * No meio fica igual: é onde se aprende. O que voltou de outro dia pode ser mais fácil que o nível: sozinho não faz subir,
 * é preciso que a maioria seja de perguntas novas. results: [{ kind, ok, hints, back }].
 */
export function nextLevels(levels, results) {
  const next = { ...levels };
  for (const [key, kinds] of [['conta', ['conta']], ['logica', ['logica', 'codigo']]]) {
    const own = results.filter((r) => kinds.includes(r.kind));
    if (!own.length) continue;
    const right = own.filter((r) => r.ok).length;
    if (right === own.length && own.every((r) => !r.hints) && own.filter((r) => !r.back).length * 2 > own.length) next[key] = Math.min(MAX_LEVEL, levels[key] + 1);
    else if (right * 2 < own.length) next[key] = Math.max(1, levels[key] - 1);
  }
  return next;
}
