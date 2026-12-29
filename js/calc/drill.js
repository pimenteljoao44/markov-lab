// Treino diário de conta e lógica: gera as perguntas, corrige e ajusta o nível.
// Tudo é função pura com o sorteio injetado, para o teste poder conferir milhares de perguntas.
//
// Uma pergunta: { kind, prompt, answer, options?, how, paper? }.
//   answer   número (inteiro) ou, com `options`, o índice da certa
//   how      o caminho de cabeça: é o que se treina, mais do que o resultado
//   paper    a mesma conta para abrir na folha, quando a pessoa quer ver por quê

import { MAX_LEVEL } from './state.js';
import { logicQuestion } from './logic.js';
import { traceQuestion } from './trace.js';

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

const add = (a, b, prompt = `${fmt(a)} + ${fmt(b)}`) => ({ prompt, answer: a + b, how: howAdd(a, b), paper: ['add', a, b] });
const sub = (a, b, prompt = `${fmt(a)} − ${fmt(b)}`) => ({ prompt, answer: a - b, how: howSub(a, b), paper: ['sub', a, b] });
const mul = (a, b, prompt = `${fmt(a)} × ${fmt(b)}`) => ({ prompt, answer: a * b, how: howMul(a, b), paper: ['mul', Math.max(a, b), Math.min(a, b)] });
const div = (a, b, prompt = `${fmt(a)} ÷ ${fmt(b)}`) => ({ prompt, answer: a / b, how: howDiv(a, b), paper: ['div', a, b] });
const percent = (p, n, prompt = `${p}% de ${fmt(n)}`) => ({ prompt, answer: (n * p) / 100, how: PERCENT[p](n) });

/** Ordem de grandeza: escolher entre respostas dez vezes diferentes, como quem confere um número numa reunião. */
function estimate(rand) {
  const a = between(rand, 21, 98);
  const b = between(rand, 11, 98) * 100 + between(rand, 1, 99);
  const [ra, rb] = [Math.round(a / 10) * 10, Math.round(b / 1000) * 1000 || 1000];
  const near = ra * rb;
  // A certa cai em qualquer posição: se fosse sempre a do meio, em dois dias ninguém mais precisaria estimar.
  const answer = Math.floor(rand() * 3);
  const options = [0, 1, 2].map((i) => `cerca de ${fmt(near * 10 ** (i - answer))}`);
  return { prompt: `Sem fazer a conta exata: ${fmt(a)} pedidos por dia, cada um de R$ ${fmt(b)}. Quanto dá por dia?`, options, answer, how: `Arredondo: ${fmt(ra)} × ${fmt(rb)} = ${fmt(near)}. O exato é ${fmt(a * b)}, da mesma ordem.` };
}

const CONTA = {
  1: [(r) => add(between(r, 12, 89), between(r, 11, 49)), (r) => { const b = between(r, 11, 48); return sub(b + between(r, 11, 49), b); }, (r) => mul(between(r, 3, 9), between(r, 3, 9))],
  2: [(r) => mul(between(r, 12, 49), between(r, 3, 9)), (r) => { const b = between(r, 3, 9); return div(b * between(r, 12, 60), b); }, (r) => add(between(r, 120, 780), between(r, 15, 98)),
    (r) => { const n = between(r, 12, 45); const h = between(r, 3, 8); return mul(n, h, `Um robô lança ${n} notas por hora. Quantas em ${h} horas?`); }],
  3: [(r) => percent(pick(r, [5, 10, 20, 25, 50]), between(r, 3, 45) * 20), (r) => { const b = between(r, 120, 480); return sub(b + between(r, 105, 510), b); }, (r) => mul(between(r, 13, 89), pick(r, [11, 12, 15])),
    (r) => { const n = between(r, 4, 9); const q = between(r, 21, 95); return div(n * q, n, `${fmt(n * q)} chamados divididos por igual entre ${n} pessoas. Quantos para cada uma?`); }],
  4: [(r) => mul(between(r, 21, 79), between(r, 13, 39)), (r) => { const b = between(r, 12, 25); return div(b * between(r, 21, 85), b); },
    (r) => { const p = pick(r, [5, 10, 15, 20, 25, 30]); const n = between(r, 4, 40) * 20; const x = percent(p, n); return { prompt: `Um item de R$ ${fmt(n)} tem ${p}% de desconto. Por quanto sai?`, answer: n - x.answer, how: `${x.how} Tirando de ${fmt(n)}: ${fmt(n - x.answer)}.` }; },
    (r) => { const h = between(r, 2, 6); const m = between(r, 2, 11) * 5; return { prompt: `Uma rotina leva ${h} h ${m} min. Quantos minutos são?`, answer: h * 60 + m, how: `${h} × 60 = ${h * 60}, mais ${m}: ${h * 60 + m}.` }; }],
  5: [estimate, (r) => mul(between(r, 31, 98), between(r, 23, 89)), (r) => { const b = between(r, 14, 48); return div(b * between(r, 105, 420), b); },
    (r) => { const n = between(r, 2, 12) * 1000; const p = pick(r, [5, 10, 15, 20, 25]); const x = percent(p, n); return { prompt: `A equipe trata ${fmt(n)} documentos por mês e a automação resolve ${p}% deles. Quantos sobram para as pessoas?`, answer: n - x.answer, how: `${x.how} Sobram ${fmt(n)} − ${fmt(x.answer)} = ${fmt(n - x.answer)}.` }; }],
};

/** Uma pergunta de um tipo e nível. Repetir a mesma na sessão não treina nada: `avoid` traz as que já saíram. */
export function question(kind, level, rand, avoid = []) {
  const lv = Math.min(MAX_LEVEL, Math.max(1, level));
  const make = () => ({ kind, level: lv, ...(kind === 'conta' ? pick(rand, CONTA[lv])(rand) : (kind === 'logica' ? logicQuestion : traceQuestion)(lv, rand)) });
  let q = make();
  for (let i = 0; i < 20 && avoid.includes(q.prompt); i++) q = make();
  return q;
}

/** As cinco perguntas de hoje. Lógica e código sobem de nível juntos. */
export function buildSet(levels, rand) {
  const out = [];
  for (const kind of SET) out.push(question(kind, levels[kind === 'conta' ? 'conta' : 'logica'], rand, out.map((q) => q.prompt)));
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
 * O nível depois da sessão, por assunto: tudo certo sobe um; metade ou menos desce um.
 * No meio fica igual: é onde se aprende. results: [{ kind, ok }].
 */
export function nextLevels(levels, results) {
  const next = { ...levels };
  for (const [key, kinds] of [['conta', ['conta']], ['logica', ['logica', 'codigo']]]) {
    const own = results.filter((r) => kinds.includes(r.kind));
    if (!own.length) continue;
    const right = own.filter((r) => r.ok).length;
    if (right === own.length) next[key] = Math.min(MAX_LEVEL, levels[key] + 1);
    else if (right * 2 < own.length) next[key] = Math.max(1, levels[key] - 1);
  }
  return next;
}
