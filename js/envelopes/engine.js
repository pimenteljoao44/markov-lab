// Motor dos envelopes: o que o modelo espera e o que o sorteio traz, em contas separadas de propósito.
// A faixa sai da fórmula; o envelope, de um sorteio cliente a cliente que não conhece a fórmula. Se as duas concordam, é
// porque a regra é a mesma. Sem tela, sem armazenamento e sem sorteio solto: a semente vem de fora.
import { modelById } from '../models/catalog.js';
import { evolve } from '../math/linalg.js';
import { mulberry32 } from '../math/rng.js';
import { ParticleEngine } from '../components/ParticleEngine.js';

/** Estados do modelo de empréstimo do Laboratório de Markov: é a mesma regra que a pessoa abre lá. */
export const LATE = 1;
export const TALKING = 2;
export const LOST = 3;
export const RULE = modelById('credito').matrix;

/** A regra que piora: de cada 100 atrasados, 20 viram inadimplentes no mês em vez de 5, e só 35 voltam a pagar. */
export const WORSE = RULE.map((row, i) => (i === LATE ? [0.35, 0.3, 0.15, 0.2, 0] : row));

export const MONTHS = 3;
/** Três meses com a regra de sempre. */
export const STEADY = [RULE, RULE, RULE];
/** No terceiro envelope a regra muda depois do primeiro mês, e ninguém avisa. */
export const SHIFTED = [RULE, WORSE, WORSE];

const start = () => RULE.map((_, i) => (i === LATE ? 1 : 0));

/** Chance de um cliente atrasado já estar inadimplente ao fim de cada mês, com uma regra para cada mês. */
export function risksAlong(rules) {
  let mu = start();
  return rules.map((P) => {
    mu = evolve(mu, P);
    return mu[LOST];
  });
}

/** De onde vem a chance de cada mês: quem cai direto do atraso e quem passou antes pela negociação. */
export function sources(rules) {
  let mu = start();
  return rules.map((P) => {
    const out = { late: mu[LATE] * P[LATE][LOST], talking: mu[TALKING] * P[TALKING][LOST] };
    mu = evolve(mu, P);
    return out;
  });
}

/** Chance de cada contagem, de 0 a n, quando cada cliente tem chance p. Em logaritmo: 0,12 elevado a 2.000 não cabe num número. */
export function chances(n, p) {
  const out = new Array(n + 1);
  let log = n * Math.log1p(-p);
  const odds = Math.log(p) - Math.log1p(-p);
  for (let k = 0; k <= n; k++) {
    out[k] = Math.exp(log);
    log += Math.log(n - k) - Math.log(k + 1) + odds;
  }
  return out;
}

/** Do primeiro número com mais de 5% acumulado ao primeiro com 95%: fora dela, menos de 1 vez em 10. */
export function band(n, p, inside = 0.9) {
  const tail = (1 - inside) / 2;
  let sum = 0;
  let lo = null;
  const list = chances(n, p);
  for (let k = 0; k <= n; k++) {
    sum += list[k];
    if (lo === null && sum > tail) lo = k;
    if (sum >= 1 - tail) return { lo, hi: k };
  }
  return { lo: lo ?? 0, hi: n };
}

export const chanceBetween = (n, p, lo, hi) => chances(n, p).slice(lo, hi + 1).reduce((a, b) => a + b, 0);

/** Um envelope: quantos clientes estavam inadimplentes ao fim de cada mês. */
export function openEnvelope({ rules, clients, seed }) {
  const e = new ParticleEngine();
  e.reset({ count: clients, n: RULE.length, dist: start(), seed });
  return rules.map((P) => {
    e.sampleNext(P);
    e.commit();
    return e.occupancy()[LOST];
  });
}

/** Muitos envelopes iguais: só o resultado do último mês de cada um. */
export function openMany({ rules, clients, seed, times }) {
  const rand = mulberry32(seed);
  return Array.from({ length: times }, () => openEnvelope({ rules, clients, seed: (rand() * 2 ** 32) >>> 0 }).at(-1));
}

/**
 * A régua de bolso: os casos esperados, mais ou menos uma vez e meia a raiz deles. Dá quase a mesma faixa da conta
 * inteira quando a taxa é baixa, até uns 20 em cada 100, e cabe na calculadora do celular.
 * Para comparar um mês com outro é preciso mais folga (`BETWEEN`): os dois balançam, e não só o de agora. Com 1,5, um
 * em cada quatro meses iguais pareceria diferente. As duas acertam em umas 9 de cada 10 vezes; a segunda, só quando os
 * dois meses têm praticamente o mesmo total de clientes.
 */
export const EXPECTED = 1.5;
export const BETWEEN = 2;
export function pocketBand(cases, times = EXPECTED) {
  const reach = times * Math.sqrt(cases);
  return { lo: Math.max(0, Math.round(cases - reach)), hi: Math.round(cases + reach) };
}

/** Quantos dos resultados caíram na faixa. Sempre em clientes: em "de cada 100", o arredondamento mudaria a resposta. */
export const countInside = (results, { lo, hi }) => results.filter((x) => x >= lo && x <= hi).length;
