// Estimar antes de calcular. Um palpite não é certo nem errado: tem uma distância até o resultado, e é ela que encolhe
// com a prática. O diário guarda só essa distância, para responder "minha intuição está ficando mais certeira?".

/** Distância relativa entre o palpite e o resultado: 0,16 é 16%. Null quando o resultado é zero, que não tem proporção. */
export const offBy = (guess, real) => (real ? Math.abs(guess - real) / Math.abs(real) : null);

const percent = (x) => (x < 0.01 ? 'menos de 1%' : `${Math.round(x * 100)}%`);

/** "4 vezes" quando é exato, "cerca de 4 vezes" quando é arredondado: os dois números estão na tela, e dá para conferir. */
const TINY = 1e-9; // 4,2 ÷ 0,7 é 6, mas o computador faz 6,000000000000001
const times = (x) => `${Math.abs(x - Math.round(x)) < TINY * x ? '' : 'cerca de '}${Math.round(x)} vezes`;

/** "16% abaixo", "3 vezes o resultado": como se diria numa conversa. */
export function describeGuess(guess, real) {
  if (guess === real) return 'Na mosca.';
  if (Math.sign(guess) !== Math.sign(real) && guess) return 'O tamanho é outra história: o sinal ficou trocado.';
  const [g, r] = [Math.abs(guess), Math.abs(real)];
  if (g >= 3 * r * (1 - TINY)) return `Seu palpite foi ${times(g / r)} o resultado.`;
  if (!g || r >= 3 * g * (1 - TINY)) return g ? `O resultado é ${times(r / g)} o seu palpite.` : 'O resultado não é zero.';
  return `Seu palpite ficou ${percent(offBy(guess, real))} ${g > r ? 'acima' : 'abaixo'}.`;
}

/** A distância típica de uma lista: a do meio. A média seria puxada por um único palpite dez vezes errado. */
export function typical(list) {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * Compara duas listas pela posição dos valores (soma de postos): quanto a segunda está abaixo da primeira, em desvios.
 * Dois ou mais é diferença que o acaso raramente faz; menos que isso, com vinte palpites de cada lado, é ruído.
 */
export function shift(first, last) {
  const all = [...first.map((v) => [v, 0]), ...last.map((v) => [v, 1])].sort((a, b) => a[0] - b[0]);
  let ranks = 0; // soma dos postos da primeira lista; empate divide o posto
  for (let i = 0; i < all.length; ) {
    let j = i;
    while (j < all.length && all[j][0] === all[i][0]) j++;
    for (let k = i; k < j; k++) if (!all[k][1]) ranks += (i + j + 1) / 2;
    i = j;
  }
  const [n, m] = [first.length, last.length];
  return (ranks - (n * (n + m + 1)) / 2) / Math.sqrt((n * m * (n + m + 1)) / 12);
}

/** Quantos palpites de cada ponta entram na comparação. */
export const SIDE = 20;

/** O que o diário conta: a distância típica dos mais recentes e, com palpites que bastem, se ela mudou de verdade. */
export function guessStory(offs) {
  if (!offs.length) return '';
  if (offs.length < 5) return `${offs.length} ${offs.length === 1 ? 'palpite guardado' : 'palpites guardados'}. Com 5 já dá para ver a sua distância típica.`;
  const last = offs.slice(-SIDE);
  const recent = `Nos últimos ${last.length} palpites, a distância típica até o resultado foi de ${percent(typical(last))}.`;
  if (offs.length < 2 * SIDE) return `${recent} Com ${2 * SIDE} dá para dizer se ela mudou.`;
  const first = offs.slice(0, SIDE);
  const z = shift(first, last);
  return `${recent} Nos ${SIDE} primeiros era ${percent(typical(first))}. ${z >= 2 ? 'Sua intuição está mais certeira.' : z <= -2 ? 'Ela está mais solta que no começo.' : 'Por enquanto, a diferença cabe no acaso.'}`;
}
