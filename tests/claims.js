// Frases que se provam. Os testes do motor conferem a conta; aqui se confere o que o caderno DIZ sobre ela.
//
// Cada afirmação traz a frase como está no arquivo, casos em que ela tem de valer e um caso fora da condição, em que ela
// tem de falhar: se não falhar ali, a condição escrita não serve para nada ou o teste não enxerga. A conta é refeita aqui,
// de propósito sem usar o motor do site: se os dois errassem juntos, a frase falsa passaria.
//
// holds(caso) devolve null quando a frase vale e o motivo quando não vale.
import { mulberry32 } from '../js/math/rng.js';

// ── contas próprias, simples e lentas
const push = (mu, P) => P[0].map((_, j) => mu.reduce((s, m, i) => s + m * P[i][j], 0));
const point = (n, i) => Array.from({ length: n }, (_, k) => (k === i ? 1 : 0));
const gap = (a, b) => Math.max(...a.map((x, i) => Math.abs(x - b[i])));
const after = (mu, P, n) => {
  for (let k = 0; k < n; k++) mu = push(mu, P);
  return mu;
};
/** Equilíbrio de uma cadeia em que todos se alcançam: a matriz preguiçosa ao quadrado, 60 vezes, esquece o começo. */
export function rest(P) {
  let M = P.map((r, i) => r.map((v, j) => (v + (i === j ? 1 : 0)) / 2));
  for (let k = 0; k < 60; k++) {
    M = M.map((r) => push(r, M));
    M = M.map((r) => r.map((v) => v / r.reduce((a, b) => a + b, 0)));
  }
  return M[0];
}
/** Fração do tempo em cada estado, contada passo a passo. */
export function timeShare(P, start, steps = 6000) {
  let mu = point(P.length, start);
  const sum = P.map(() => 0);
  for (let k = 0; k < steps; k++) {
    mu.forEach((x, i) => (sum[i] += x));
    mu = push(mu, P);
  }
  return sum.map((x) => x / steps);
}
/** Quais estados ainda conseguem chegar em `to`. Quem não consegue sai da conta: seguir com ele não mudaria nada. */
function canReach(P, to) {
  const ok = P.map((_, i) => i === to);
  for (let k = 0; k < P.length; k++) P.forEach((row, i) => (ok[i] ||= row.some((p, j) => p > 0 && ok[j])));
  return ok;
}
/** Solta quem sai de i e segue até voltar, empurrando a chance passo a passo. */
export function comeback(P, i, limit = 60000) {
  const keep = P[i][i];
  if (keep > 1 - 1e-9) return null;
  const alive = canReach(P, i);
  let mu = P[i].map((p, j) => (j === i || !alive[j] ? 0 : p / (1 - keep)));
  let [prob, mean] = [0, 0];
  for (let k = 2; k < limit; k++) {
    const next = push(mu, P);
    prob += next[i];
    mean += next[i] * k;
    mu = next.map((x, j) => (j === i || !alive[j] ? 0 : x));
    if (mu.reduce((a, b) => a + b, 0) < 1e-10) break;
  }
  return { prob, mean, stay: 1 / (1 - keep) };
}
/** Primeira chegada de `from` a `to`. */
export function arrival(P, from, to, limit = 60000) {
  if (from === to) return { prob: 1, mean: 0 };
  const alive = canReach(P, to);
  let mu = alive[from] ? point(P.length, from) : P.map(() => 0);
  let [prob, mean] = [0, 0];
  for (let k = 1; k < limit; k++) {
    mu = push(mu, P);
    prob += mu[to];
    mean += mu[to] * k;
    mu = mu.map((x, j) => (j === to || !alive[j] ? 0 : x));
    if (mu.reduce((a, b) => a + b, 0) < 1e-10) break;
  }
  return { prob, mean };
}

const rand = mulberry32(12);
const cycle3 = [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
const brands = [[0.7, 0.2, 0.1], [0.15, 0.7, 0.15], [0.2, 0.2, 0.6]]; // o modelo que a dica 1 do desafio recomenda
/** Linhas e colunas somam 1: mistura de permutações. Com a volta completa entre elas, todos se alcançam. */
function doubly(n) {
  const M = Array.from({ length: n }, () => new Array(n).fill(0));
  const weights = [0, 1, 2, 3].map(() => 0.1 + rand());
  const total = weights.reduce((a, b) => a + b, 0);
  weights.forEach((w, k) => {
    const order = Array.from({ length: n }, (_, i) => i);
    if (k > 1) for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    order.forEach((to, i) => (M[i][k === 1 ? (i + 1) % n : to] += w / total));
  });
  return M;
}
// A tigela dos cinco pedidos, escrita à mão: (a − 2)² × 5,2 + (b − 10)² + 1,6.
const bowl = (a, b) => 5.2 * (a - 2) ** 2 + (b - 10) ** 2 + 1.6;
const descend = ({ a, b, rate }, steps) => {
  const path = [[a, b]];
  for (let k = 0; k < steps; k++) {
    [a, b] = [a - rate * 10.4 * (a - 2), b - rate * 2 * (b - 10)];
    path.push([a, b]);
  }
  return path;
};
const dot = (u, v) => u[0] * v[0] + u[1] * v[1];
const cos = (u, v) => dot(u, v) / Math.sqrt(dot(u, u) * dot(v, v));

export const CLAIMS = [
  {
    file: 'js/levels/level2-matrix.js',
    says: 'Se todos os estados se alcançam e as colunas também somam 1, o equilíbrio é dividir tudo por igual.',
    cases: () => Array.from({ length: 40 }, (_, k) => doubly(2 + (k % 5))),
    holds: (P) => P.map((_, i) => timeShare(P, i)).every((x) => gap(x, P.map(() => 1 / P.length)) < 0.01) ? null : 'não divide por igual',
    breaks: [[1, 0, 0], [0, 0.5, 0.5], [0, 0.5, 0.5]], // colunas somam 1, mas o primeiro estado não alcança ninguém
  },
  {
    file: 'js/challenges/definitions.js',
    says: 'Depois escolha “Começam → só em” um estado e rode: os potes andam em ondas e não param.',
    cases: () => [cycle3, [[0, 1], [1, 0]], [[0, 0, 0.5, 0.5], [0, 0, 0.2, 0.8], [0.6, 0.4, 0, 0], [0.3, 0.7, 0, 0]]].flatMap((P) => P.map((_, i) => ({ P, mu: point(P.length, i) }))),
    holds: ({ P, mu }) => (gap(after(mu, P, 600), after(mu, P, 601)) > 0.1 ? null : 'os potes pararam'),
    breaks: { P: cycle3, mu: [1 / 3, 1 / 3, 1 / 3] }, // começando por igual, como o laboratório abre, nada se move
  },
  {
    file: 'js/challenges/definitions.js',
    says: 'Ela pode subir e depois descer: o que vale é o nível em que ela assenta.',
    cases: () => [{ P: brands, mu: [0.38, 0, 0.62], i: 0 }],
    holds: ({ P, mu, i }) => {
      const end = after(mu, P, 500)[i];
      const top = Math.max(...Array.from({ length: 30 }, (_, k) => after(mu, P, k)[i]));
      return mu[i] > end && top > mu[i] + 0.005 ? null : 'não subiu antes de descer';
    },
    breaks: { P: brands, mu: [1, 0, 0], i: 0 },
  },
  {
    file: 'js/coach/tips.js',
    says: 'a fração média de tempo em cada estado não depende de onde se começa.',
    cases: () => [cycle3, brands, [[0.9, 0.1], [0.4, 0.6]], [[0, 1], [1, 0]]],
    holds: (P) => P.every((_, i) => gap(timeShare(P, i), timeShare(P, 0)) < 0.01) ? null : 'depende do começo',
    breaks: [[1, 0], [0, 1]],
  },
  {
    file: 'js/gradient/tips.js',
    says: 'cada pulo deixa o a mais longe do lugar certo que o anterior, e o erro acaba explodindo.',
    cases: () => [0.195, 0.2, 0.25].flatMap((rate) => [[1.5, 6.5], [-1, 7], [5, 13]].map(([a, b]) => ({ a, b, rate }))),
    holds: (c) => {
      const path = descend(c, 900);
      const farther = path.every(([a], k) => !k || Math.abs(a - 2) > Math.abs(path[k - 1][0] - 2));
      return farther && bowl(...path.at(-1)) > 1e4 ? null : 'não se afastou';
    },
    breaks: { a: 2, b: 7, rate: 0.2 }, // com o a no lugar, não há pulo: é a exceção que a ficha conta
  },
  {
    file: 'js/gradient/tips.js',
    says: 'No começo ele ainda pode cair, por causa do b.',
    cases: () => [{ a: 1.5, b: 6.5, rate: 0.2 }],
    holds: (c) => (bowl(...descend(c, 1)[1]) < bowl(c.a, c.b) ? null : 'não caiu no primeiro passo'),
    breaks: { a: -1, b: 10, rate: 0.2 },
  },
  {
    file: 'js/vectors/challenges.js',
    says: 'Com as setas no mesmo lado, esticar uma delas não muda o cosseno, mas aumenta o produto escalar',
    cases: () => Array.from({ length: 50 }, () => [1 + rand() * 4, 1 + rand() * 4]).map((v) => ({ u: v, v: v.map((x) => x * (0.5 + rand())), k: 1.1 + rand() })),
    holds: ({ u, v, k }) => {
      const w = v.map((x) => x * k);
      return Math.abs(cos(u, w) - cos(u, v)) < 1e-9 && dot(u, w) > dot(u, v) ? null : 'o produto não aumentou';
    },
    breaks: { u: [2, 1], v: [-2, -1], k: 2 },
  },
  {
    file: 'js/calc/hints.js',
    says: 'Num número inteiro que termina em 0, basta tirar esse zero.',
    cases: () => [10, 20, 100, 340, 1200, 90000],
    holds: (n) => (Number(String(n).slice(0, -1)) === n / 10 ? null : `${n} ÷ 10 é ${n / 10}`),
    breaks: 45,
  },
];

/**
 * Frases que já ensinaram errado aqui. Não podem voltar, nem coladas de um rascunho antigo: [arquivo, trecho, por quê].
 */
export const RETIRED = [
  ['js/components/AskPanel.js', 'Quem sai de ${dest} volta', 'contava quem nem tinha saído'],
  ['js/coach/tips.js', 'Quem sai de um estado leva em média <mark>1/π</mark>', '1/π inclui quem ficou parado'],
  ['js/coach/tips.js', 'mostra de onde vem quem chega', 'a coluna traz a chance de ir, não a origem de quem chegou'],
  ['js/coach/tips.js', 'o longo prazo não depende de onde se começa', 'com ritmo fixo, depende'],
  ['js/coach/tips.js', 'não há vai e vem, só uma queda lenta', 'na ruína do jogador há vai e vem até o fim'],
  ['js/levels/level2-matrix.js', 'elas medem quanto cada pote', 'falta o peso do que há na origem'],
  ['js/challenges/definitions.js', 'ele começou com pouco; se desce, com muito', 'a curva pode subir e depois descer'],
  ['js/challenges/definitions.js', 'Depois rode: os potes andam em ondas', 'começando por igual, nada se move'],
  ['js/llm/tips.js', 'escrever sempre a frase mais comum', 'o melhor a cada passo não dá a frase mais provável'],
  ['js/llm/tips.js', 'só resta um caminho em cada ponto', 'quase metade dos pontos ainda tem mais de um'],
  ['js/llm/challenges.js', 'do que foi gerado é cópia', 'trechos copiados podem formar frase nova'],
  ['js/vectors/challenges.js', 'O cosseno não mudou', 'no desafio ele sai de 0,60 e chega a 0,99'],
  ['js/vectors/tips.js', 'sobre o mesmo assunto dão 1', 'no próprio laboratório dão de 0,84 a 1,00'],
  ['js/gradient/tips.js', 'cada pulo cai mais longe que o anterior e o erro explode', 'o erro total pode cair antes de subir'],
  ['js/gradient/components/Panels.js', 'a bola já parou', 'aparecia com o erro ainda caindo'],
  ['js/platform/cards.js', 'não dá para saber se o ganho veio do modelo', 'a linha de base mostra o ganho, não a causa'],
  ['js/calc/hints.js', 'Dividir por 10 é tirar um zero', '45 não termina em zero'],
];

// ── leitura das frases que mudam com o modelo
export const plain = (html) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const value = (s) => Number(s.replace(',', '.'));
const about = (said, real, digits) => Math.abs(value(said) - real) <= 0.5 * 10 ** -digits + 1e-6 * Math.abs(real) + 1e-7;
const percentSaid = (said, p) => {
  const digits = (said.split(',')[1] || '').length;
  return about(said, p * 100, digits) && !(p < 1 && value(said) === 100) && !(p > 0 && value(said) === 0);
};

/** A frase sobre a volta diz a verdade sobre a cadeia P, saindo de i? O nome do estado também conta. */
export function checkComeback(text, P, i, labels) {
  const real = comeback(P, i);
  if (!real) return text === `Quem entra em ${labels[i]} não sai mais: não há volta a contar.` ? null : 'ninguém sai daqui';
  if (!text.startsWith(`Quem sai de ${labels[i]} `)) return `fala de outro estado, não de ${labels[i]}`;
  const stay = text.match(/fica ali por ([\d,]+)/)?.[1];
  if (P[i][i] > 0 ? !stay || !about(stay, real.stay, 1) : stay) return `fica ${real.stay} seguidos`;
  if (real.prob < 1e-8) return /nunca volta/.test(text) ? null : 'nunca volta';
  if (real.prob < 1 - 1e-6) {
    const said = text.match(/volta com ([\d,]+)% de chance/)?.[1];
    return said && percentSaid(said, real.prob) ? null : `volta com ${real.prob}`;
  }
  const said = text.match(/volta, em média, ([\d,]+) .+ depois/)?.[1];
  return said && about(said, real.mean, 1) ? null : `volta em ${real.mean}`;
}

export function checkArrival(text, P, from, to, labels) {
  const real = arrival(P, from, to);
  if (real.prob < 1e-8) return text === `De ${labels[from]} não existe caminho até ${labels[to]}.` ? null : 'não há caminho';
  if (real.prob < 1 - 1e-6) {
    if (!text.startsWith(`Chega em ${labels[to]} com `)) return `fala de outro destino, não de ${labels[to]}`;
    const [, yes, no] = text.match(/com ([\d,]+)% de chance\. Nos outros ([\d,]+)%/) || [];
    if (!yes || Math.abs(value(yes) + value(no) - 100) > 1e-6) return `as duas partes não somam 100: ${yes} e ${no}`;
    return percentSaid(yes, real.prob) && value(no) > 0 && value(no) < 100 ? null : `chega com ${real.prob}`;
  }
  const said = text.match(/leva em média ([\d,]+)/)?.[1];
  return /^Chega sempre/.test(text) && said && about(said, real.mean, 1) ? null : `chega em ${real.mean}`;
}

/** De onde vieram os que chegam em j: a fatia dita é a maior, e é a do estado citado. Só para cadeia em que todos se alcançam. */
export function checkOrigin(text, P, labels, j) {
  const pi = rest(P);
  const flow = P.map((r, i) => (i === j ? 0 : pi[i] * r[j]));
  const total = flow.reduce((a, b) => a + b, 0);
  const part = Math.max(...flow) / total;
  const top = flow.findIndex((x) => x / total > part - 1e-9);
  if (!text.includes(`chegam em ${labels[j]} vindos de outro estado`)) return 'fala de outro estado';
  if (!text.endsWith(`saíram de ${labels[top]}.`)) return `a maior parte saiu de ${labels[top]}`;
  if (/todos os que chegam/.test(text)) return part > 1 - 1e-9 ? null : `não foram todos: ${part}`;
  const said = text.match(/outro estado, ([\d,]+) saíram/)?.[1];
  return said && percentSaid(said, part) ? null : `${part * 100}%`;
}
