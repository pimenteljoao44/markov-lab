// A conta da mesa de decisão: um processo em etapas, andado hora a hora. É uma cadeia de Markov com absorção, montada a
// partir do que a pessoa sabe dizer: quantos dias cada etapa leva, quantos voltam e quantos pulam.
//
// O que a conta supõe, e a tela diz: a chance de a etapa terminar é a mesma em cada hora (por isso há pedidos bem mais
// lentos que a média), um pedido não atrapalha o outro, e não há fila entre as etapas.
//
// A média não precisa de nada disso: é a soma de quantas vezes se passa em cada etapa vezes os dias dela. Por isso ela é a
// única régua da ferramenta, onde os tempos são da pessoa e não se sabe como variam.
import { inverse } from '../math/linalg.js';

/**
 * A média do processo inteiro, em dias. steps: [{ days, back, to }], back de 0 a 1, `to` é a posição da etapa de volta.
 * Devolve { mean, perStep, visits }, ou null quando o pedido ficaria voltando para sempre.
 */
export function average(steps) {
  const n = steps.length;
  // Quantas vezes se passa em cada etapa: uma da entrada, mais as que vêm da anterior e das que voltam para ela.
  const flow = steps.map((_, i) => steps.map((__, j) => (i === j ? 1 : 0)));
  steps.forEach((step, i) => {
    if (i + 1 < n) flow[i][i + 1] -= 1 - step.back;
    flow[i][step.to] -= step.back;
  });
  const N = n ? inverse(flow) : null;
  if (!N) return null;
  const visits = N[0].map((v) => v);
  if (visits.some((v) => !(v >= 0 && v < 1e6))) return null;
  const perStep = visits.map((v, i) => v * steps[i].days);
  return { mean: perStep.reduce((a, b) => a + b, 0), perStep, visits };
}

/**
 * Com a etapa `i` levando `days`, quantos de cada 100 teriam de voltar para o ganho sumir? O menor número inteiro com que a
 * média já não fica `least` dias abaixo da de hoje: quem o digitar na tela não pode ver ganho nenhum. Null quando não há
 * ganho a perder, ou quando ele resiste a quase todos voltando.
 */
export function evenBack(steps, i, days, least) {
  const today = average(steps)?.mean;
  const now = 100 * steps[i].back;
  const gains = (n) => today - (average(steps.map((s, k) => (k === i ? { ...s, days, back: n / 100 } : s)))?.mean ?? Infinity) >= least;
  if (today === undefined || !gains(now)) return null;
  for (let n = Math.floor(now + 1e-9) + 1; n < 100; n++) if (!gains(n)) return n;
  return null;
}

/** Horas úteis num dia. A etapa mais curta que a conta enxerga é de uma hora. */
export const HOURS = 8;
export const MIN_DAYS = 1 / HOURS;
/** Que parte dos pedidos é "a mais lenta": os últimos 10 de cada 100. */
export const SLOW = 0.9;

/**
 * A matriz do processo. steps: [{ days, back, to, skip }], com back e skip de 0 a 1.
 * Quem entra numa etapa pode pulá-la (`skip`) e cair na seguinte; quem termina pode voltar (`back`) para a etapa `to`.
 */
export function buildChain(steps) {
  const n = steps.length;
  const P = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
  P[n][n] = 1;
  const enter = (k) => {
    const out = new Array(n + 1).fill(0);
    let left = 1;
    for (; k < n; k++) {
      out[k] = left * (1 - steps[k].skip);
      left *= steps[k].skip;
    }
    out[n] = left;
    return out;
  };
  steps.forEach((step, i) => {
    const leave = 1 / Math.max(1, step.days * HOURS);
    const [next, again] = [enter(i + 1), enter(step.to)];
    P[i][i] += 1 - leave;
    for (let j = 0; j <= n; j++) P[i][j] += leave * ((1 - step.back) * next[j] + step.back * again[j]);
  });
  return { P, start: enter(0) };
}

/**
 * Em dias: a média, quanto dela se passa em cada etapa (contando as voltas), a parte dos pedidos que termina até
 * `limit` dias, e em quantos dias terminam 90 de cada 100. Processo que nunca termina devolve null.
 */
export function measure(steps, limit) {
  const { P, start } = buildChain(steps);
  const n = steps.length;
  const N = inverse(P.slice(0, n).map((row, i) => row.slice(0, n).map((v, j) => (i === j ? 1 : 0) - v)));
  if (!N) return null;
  const perStep = N[0].map((_, j) => N.reduce((sum, row, i) => sum + start[i] * row[j], 0) / HOURS);
  const mean = perStep.reduce((a, b) => a + b, 0);
  if (!(mean >= 0 && mean < 5000)) return null;
  let v = start;
  let within = limit <= 0 ? v[n] : null;
  let slow = v[n] >= SLOW ? 0 : null;
  for (let hour = 1; within === null || slow === null; hour++) {
    const next = new Array(n + 1).fill(0);
    for (let i = 0; i <= n; i++) if (v[i]) for (let j = 0; j <= n; j++) next[j] += v[i] * P[i][j];
    v = next;
    if (within === null && hour >= limit * HOURS - 1e-9) within = v[n];
    if (slow === null && v[n] >= SLOW) slow = hour / HOURS;
  }
  return { mean, perStep, within, slow };
}
