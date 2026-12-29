// Estimar antes de calcular. Um palpite não é certo nem errado: tem uma distância até o resultado, e é ela que encolhe
// com a prática. O diário guarda só essa distância, para responder "minha intuição está ficando mais certeira?".

/** Distância relativa entre o palpite e o resultado: 0,16 é 16%. Null quando o resultado é zero, que não tem proporção. */
export const offBy = (guess, real) => (real ? Math.abs(guess - real) / Math.abs(real) : null);

const percent = (x) => (x < 0.01 ? 'menos de 1%' : `${Math.round(x * 100)}%`);

/** "16% abaixo", "3 vezes maior": como se diria numa conversa. */
export function describeGuess(guess, real) {
  if (guess === real) return 'Na mosca.';
  if (Math.sign(guess) !== Math.sign(real) && guess) return 'O tamanho é outra história: o sinal ficou trocado.';
  const [g, r] = [Math.abs(guess), Math.abs(real)];
  if (g >= 3 * r) return `Seu palpite foi ${Math.round(g / r)} vezes o resultado.`;
  if (!g || r >= 3 * g) return g ? `O resultado é ${Math.round(r / g)} vezes o seu palpite.` : 'O resultado não é zero.';
  return `Seu palpite ficou ${percent(offBy(guess, real))} ${g > r ? 'acima' : 'abaixo'}.`;
}

/** A distância típica de uma lista: a do meio. A média seria puxada por um único palpite dez vezes errado. */
export function typical(list) {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** O que o diário conta: a distância típica dos últimos dez e, com vinte ou mais, a dos dez primeiros para comparar. */
export function guessStory(offs) {
  if (!offs.length) return '';
  if (offs.length < 5) return `${offs.length} ${offs.length === 1 ? 'palpite guardado' : 'palpites guardados'}. Com 5 já dá para ver a sua distância típica.`;
  const now = typical(offs.slice(-10));
  const recent = `Nos últimos ${Math.min(10, offs.length)} palpites, a distância típica até o resultado foi de ${percent(now)}.`;
  if (offs.length < 20) return recent;
  const first = typical(offs.slice(0, 10));
  const gap = first - now;
  // Diferença pequena é acaso, não progresso: não se comemora ruído.
  return `${recent} Nos 10 primeiros era ${percent(first)}: ${Math.abs(gap) < 0.05 ? 'continua parecida' : gap > 0 ? 'está mais certeira' : 'está mais solta'}.`;
}
