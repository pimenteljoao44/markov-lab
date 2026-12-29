// A conta como figura: multiplicar e dividir são áreas de retângulo; somar e subtrair são saltos na reta.
// Aqui só há geometria e frase, em função pura. Cada pedaço da figura sabe a que passo da folha corresponde, para o
// algarismo que a pessoa está escrevendo e o pedaço que ele representa acenderem juntos: é aí que o "vai um" ganha sentido.
import { format } from './paper.js';

/** Mais que isso e os pedaços ficam pequenos demais para dizer alguma coisa. */
const MAX_ACROSS = 4;
const MAX_DOWN = 3;
const MAX_JUMPS = 5;

/** 247 vira 200, 40 e 7: os algarismos com o valor que têm. `i` é a posição, contada da direita, como na folha. */
export const placeParts = (units) =>
  String(units)
    .split('')
    .map((d, k, all) => ({ i: all.length - 1 - k, units: Number(d) * 10 ** (all.length - 1 - k) }))
    .filter((p) => p.units);

/** "1.234,5": com ponto de milhar, porque aqui o número é lido como quantidade, não montado em colunas. */
export const label = (units, places = 0) => {
  const [whole, frac] = format(units, places).split(',');
  const tail = frac?.replace(/0+$/, '');
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (tail ? `,${tail}` : '');
};

/** Em que passo da folha um pedaço é feito (o primeiro) e acaba (o último que fala dele). */
function when(sheet, match) {
  const at = sheet.steps.flatMap((s, k) => (s.part && match(s.part) ? [k] : []));
  return { from: at[0], to: at.at(-1) };
}

const NO_SPACE = `Com tantos algarismos a figura vira um mosaico e não ajuda. Ela aparece até ${MAX_ACROSS} algarismos em cima e ${MAX_DOWN} embaixo.`;

function area(sheet) {
  const { A, B, pa, pb } = sheet.nums;
  const [across, down] = [placeParts(A), placeParts(B)];
  if (!across.length || !down.length) return { none: 'Vezes zero não sobra retângulo nenhum: a área é zero.' };
  if (across.length > MAX_ACROSS || down.length > MAX_DOWN) return { none: NO_SPACE };
  const p = pa + pb;
  return {
    type: 'area',
    across: across.map((a) => ({ units: a.units, text: label(a.units, pa) })),
    down: down.map((d) => ({ units: d.units, text: label(d.units, pb) })),
    pieces: down.flatMap((d, row) =>
      across.map((a, col) => ({ col, row, units: a.units * d.units, text: label(a.units * d.units, p), say: `${label(d.units, pb)} × ${label(a.units, pa)} = ${label(a.units * d.units, p)}`, ...when(sheet, (q) => q.i === a.i && q.j === d.i) }))
    ),
    empty: 'Vezes zero não ocupa área: neste passo não entra pedaço novo.',
    intro: `O retângulo inteiro é ${label(A, pa)} × ${label(B, pb)}. Cada pedaço é um algarismo de cima vezes um de baixo, com o valor que ele tem.`,
    join: 'Todos os pedaços estão no lugar. Falta juntar.',
    end: across.length * down.length > 1 ? `Juntando os pedaços: ${label(A * B, p)}.` : `Um pedaço só: ${label(A * B, p)}.`,
  };
}

/** Dividir é achar a largura de um retângulo de que se conhecem a área e a altura. */
function quotient(sheet) {
  const { A: D, B: d } = sheet.nums;
  const [whole, frac = ''] = sheet.result.split(',');
  const places = frac.length;
  const all = (whole + frac)
    .split('')
    .map((k, t) => ({ t, units: Number(k) * 10 ** (whole.length + places - 1 - t) }))
    .filter((b) => b.units);
  if (!all.length) return { none: D ? `${label(d)} não cabe nenhuma vez em ${label(D)}: não há faixa inteira para desenhar.` : 'Sem área não há retângulo para desenhar.' };
  const strips = all.slice(0, MAX_ACROSS);
  let left = D * 10 ** places;
  const pieces = strips.map((b, col) => {
    left -= b.units * d;
    return { col, row: 0, units: b.units * d, text: label(b.units * d, places), say: `${label(d)} × ${label(b.units, places)} = ${label(b.units * d, places)}`, left: { units: left, text: label(left, places) }, ...when(sheet, (q) => q.t === b.t) };
  });
  const width = strips.reduce((sum, b) => sum + b.units, 0);
  const cut = strips.length < all.length;
  const rest = left ? label(left, places) : '';
  return {
    type: 'area',
    grow: true,
    across: strips.map((b) => ({ units: b.units, text: label(b.units, places) })),
    down: [{ units: d, text: label(d) }],
    pieces,
    whole: label(D),
    rest,
    empty: 'Faixa fina demais para desenhar: daqui em diante a conta só afina a medida.',
    intro: `Um retângulo de área ${label(D)} e altura ${label(d)}. Quanto ele mede de largura? Tiro faixas, da maior para a menor.`,
    end: cut
      ? `As faixas desenhadas já dão ${label(width, places)} de largura. As casas seguintes só afinam a medida.`
      : `A largura toda é ${label(width, places)}.${rest ? ` Fica de fora uma sobra de ${rest}.` : ''}`,
  };
}

function line(sheet) {
  const { A, B, pa: places } = sheet.nums;
  const back = sheet.op === 'sub';
  const [start, move] = back && A < B ? [B, A] : [A, B];
  const parts = placeParts(move).reverse(); // na ordem da folha, unidades primeiro: o salto de agora é a coluna de agora
  if (parts.length > MAX_JUMPS) return { none: `Com mais de ${MAX_JUMPS} saltos a reta fica apertada e não ajuda.` };
  let at = start;
  const pieces = parts.map((p) => {
    const from = at;
    at += back ? -p.units : p.units;
    return { units: p.units, land: { units: at, text: label(at, places) }, text: `${back ? '−' : '+'}${label(p.units, places)}`, say: `${label(from, places)} ${back ? '−' : '+'} ${label(p.units, places)} = ${label(at, places)}`, ...when(sheet, (q) => q.i === p.i) };
  });
  return {
    type: 'line',
    back,
    start: { units: start, text: label(start, places) },
    pieces,
    empty: 'Nesta casa não há o que andar: fico onde estou.',
    intro: pieces.length ? `Começo em ${label(start, places)} e ando ${label(move, places)} para a ${back ? 'esquerda' : 'direita'}, uma casa de cada vez.` : `Andar zero: fico em ${label(start, places)}.`,
    join: '',
    end: `Paro em ${label(at, places)}.${back && A < B ? ' Como o segundo número era o maior, o resultado leva sinal de menos.' : ''}`,
  };
}

/** A figura de uma folha, ou { none } com a razão de não haver uma. */
export function figureOf(sheet) {
  if (sheet.op === 'mul') return area(sheet);
  if (sheet.op === 'div') return quotient(sheet);
  return line(sheet);
}

/** 'later' (ainda não apareceu), 'now' (é deste passo) ou 'done'. */
export const pieceState = (piece, step) => (step < piece.from ? 'later' : step <= piece.to ? 'now' : 'done');

/** O que ainda falta dividir, quando já dá para dizer: no meio de uma faixa a pessoa ainda está fazendo a conta. */
export function remaining(figure, step) {
  const drawn = figure.pieces.filter((p) => step >= p.from);
  if (!drawn.length) return figure.whole;
  return step >= drawn.at(-1).to ? drawn.at(-1).left.text : null;
}

/**
 * O que a figura diz neste passo. `quiet` cala o que falta dividir: quando a pessoa está prevendo os passos,
 * esse número é a resposta da pergunta seguinte.
 */
export function caption(figure, sheet, step, { quiet = false } = {}) {
  if (step >= sheet.steps.length - 1) return figure.end;
  const now = figure.pieces.find((p) => pieceState(p, step) === 'now');
  const left = figure.grow && !quiet ? remaining(figure, step) : null;
  const missing = left === null ? '' : left === '0' ? 'Não falta nada.' : `Faltam ${left}.`;
  if (now) return `${now.say}. ${missing}`.trim();
  if (sheet.steps[step].part) return figure.empty;
  if (!figure.pieces.some((p) => step >= p.from)) return figure.intro;
  if (figure.grow) return missing || 'Procuro a faixa seguinte, mais fina.';
  return figure.pieces.every((p) => step > p.to) ? figure.join : figure.empty;
}

// ── posições na tela

const FONT = 14;
const MIN_FONT = 11;
/** Largura de um caractere da letra de máquina do caderno, em relação ao tamanho dela. */
const CH = 0.62;
const wide = (text) => text.length * FONT * CH;

/**
 * Reparte `total` na proporção dos valores, sem deixar nenhum menor que o seu mínimo (o número tem de caber dentro).
 * `stretched` diz que a proporção foi quebrada, e a tela avisa: figura fora de escala sem aviso ensina errado.
 */
export function share(values, total, mins) {
  const need = mins.reduce((a, b) => a + b, 0);
  if (need >= total) return { sizes: mins.map((m) => (m / need) * total), stretched: values.length > 1, scale: total / need };
  const fixed = new Set();
  for (;;) {
    const free = total - [...fixed].reduce((a, k) => a + mins[k], 0);
    const sum = values.reduce((a, v, k) => (fixed.has(k) ? a : a + v), 0);
    const sizes = values.map((v, k) => (fixed.has(k) ? mins[k] : (v / sum) * free));
    const short = sizes.findIndex((s, k) => !fixed.has(k) && s < mins[k]);
    if (short === -1) return { sizes, stretched: fixed.size > 0, scale: 1 };
    fixed.add(short);
  }
}

const starts = (sizes, from) => sizes.map((_, k) => from + sizes.slice(0, k).reduce((a, b) => a + b, 0));

/** Posições em pixels para uma largura, ou null se os números não couberem legíveis. */
export function layout(figure, width) {
  if (figure.type === 'line') {
    const texts = [figure.start.text, ...figure.pieces.map((p) => p.land.text)];
    const edge = Math.max(...texts.map(wide)) / 2 + 6;
    const mins = figure.pieces.map((p, k) => Math.max((wide(texts[k]) + wide(texts[k + 1])) / 2 + 10, wide(p.text)));
    const { sizes, stretched, scale } = share(figure.pieces.map((p) => p.units), width - 2 * edge, mins);
    const font = FONT * scale;
    if (font < MIN_FONT) return null;
    const dir = figure.back ? -1 : 1;
    const from = figure.back ? width - edge : edge;
    return { width, height: 140, base: 104, font, points: [from, ...starts(sizes, 0).map((s, k) => from + dir * (s + sizes[k]))], stretched };
  }
  const gutter = Math.max(...figure.down.map((d) => wide(d.text))) + 14;
  const top = 28;
  const extra = figure.rest ? Math.max(wide(figure.rest), wide('sobra')) + 14 : 0;
  const mins = figure.across.map((a, col) => Math.max(wide(a.text), ...figure.pieces.filter((p) => p.col === col).map((p) => wide(p.text))) + 10);
  const cols = share(figure.across.map((a) => a.units), width - gutter - extra - 2, mins);
  const font = FONT * cols.scale;
  if (font < MIN_FONT) return null;
  const inner = figure.down.length === 1 ? 92 : 58 * figure.down.length;
  const rows = share(figure.down.map((d) => d.units), inner, figure.down.map(() => 40));
  return { width, height: top + inner + 4, font, x: starts(cols.sizes, gutter), w: cols.sizes, y: starts(rows.sizes, top), h: rows.sizes, extra, stretched: cols.stretched || rows.stretched };
}
