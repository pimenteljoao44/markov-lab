// Frases com número que respondem a uma pergunta sobre o modelo. Moram aqui, e não em cada tela, por dois motivos: a mesma
// resposta aparece no painel, no balão e na dica do mouse, e o teste precisa ler a frase pronta para conferir se ela é verdade.
import { num, share, sharePair } from '../util.js';
import { hittingStats, comebackStats, arrivalsFrom } from '../math/query.js';

/** Depois de sair de um estado, volta-se a ele? `v` é o vocabulário já escapado (htmlVocab). */
export function comebackText(v, P, i) {
  const c = comebackStats(P, i);
  if (!c.leaves) return `Quem entra em ${v.b(i)} <mark>não sai mais</mark>: não há volta a contar.`;
  const stay = P[i][i] > 0 ? ` Antes de sair, fica ali por ${num(c.stay, 1)} ${v.steps}, em média.` : '';
  if (c.prob <= 1e-9) return `Quem sai de ${v.b(i)} <mark>nunca volta</mark>.${stay}`;
  if (c.mean < Infinity) return `Quem sai de ${v.b(i)} volta, em média, <mark>${num(c.mean, 1)} ${v.steps}</mark> depois.${stay}`;
  return `Quem sai de ${v.b(i)} volta com <mark>${share(c.prob)}</mark> de chance; nos outros casos, nunca mais volta.${stay}`;
}

/** De um estado até outro: chega sempre, às vezes ou nunca, e em quanto tempo. */
export function arrivalText(v, P, from, to) {
  const h = hittingStats(P, to);
  const prob = h.prob[from];
  if (prob <= 1e-9) return `De ${v.b(from)} <mark>não existe caminho</mark> até ${v.b(to)}.`;
  if (prob >= 1 - 1e-9) return `Chega sempre, e leva em média <mark>${num(h.mean[from], 1)} ${v.steps}</mark>.`;
  const [yes, no] = sharePair(prob);
  return `Chega em ${v.b(to)} com <mark>${yes}</mark> de chance. Nos outros ${no}, nunca chega: o tempo médio não existe aqui.`;
}

/**
 * De onde vieram os que chegam, no equilíbrio. A coluna da matriz não responde a isso: uma seta forte que sai de um pote
 * quase vazio traz pouca gente. Vazio quando não há equilíbrio único ou quando ninguém chega de fora.
 */
export function originText(v, P, pi, j) {
  const from = pi && arrivalsFrom(P, pi, j);
  if (!from) return '';
  const top = from.indexOf(Math.max(...from));
  if (from[top] > 1 - 1e-9) return `No equilíbrio, todos os que chegam em ${v.b(j)} vindos de outro estado saíram de ${v.b(top)}.`;
  return `No equilíbrio, de cada 100 que chegam em ${v.b(j)} vindos de outro estado, <mark>${share(from[top]).replace('%', '')}</mark> saíram de ${v.b(top)}.`;
}
