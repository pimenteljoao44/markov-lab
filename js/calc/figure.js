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
      across.map((a, col) => ({ col, row, place: a.i + d.i, units: a.units * d.units, text: label(a.units * d.units, p), say: `${sheet.across ? `${label(a.units, pa)} × ${label(d.units, pb)}` : `${label(d.units, pb)} × ${label(a.units, pa)}`} = ${label(a.units * d.units, p)}`, ...when(sheet, (q) => q.i === a.i && q.j === d.i) }))
    ),
    places: p,
    empty: 'Vezes zero não ocupa área: neste passo não entra pedaço novo.',
    intro: sheet.intro ?? `O retângulo inteiro é ${label(A, pa)} × ${label(B, pb)}. Cada pedaço é um algarismo de cima vezes um de baixo, com o valor que ele tem.`,
    join: 'Todos os pedaços estão no lugar. Falta juntar.',
    end: across.length * down.length > 1 ? `Juntando os pedaços: ${label(A * B, p)}.` : `Um pedaço só: ${label(A * B, p)}.`,
  };
}

/**
 * Dividir é achar a largura de um retângulo de que se conhecem a área e a altura.
 * Cada algarismo do quociente é uma faixa. Da quarta em diante elas dividem a mesma coluna, que vai somando: assim a
 * figura termina com o mesmo quociente e a mesma sobra da folha, por mais algarismos que haja.
 */
function quotient(sheet) {
  const { A: D, B: d } = sheet.nums;
  const [whole, frac = ''] = sheet.result.split(',');
  const places = frac.length;
  const digits = (whole + frac)
    .split('')
    .map((k, t) => ({ t, units: Number(k) * 10 ** (whole.length + places - 1 - t) }))
    .filter((b) => b.units);
  if (!digits.length) return { none: D ? `${label(d)} não cabe nenhuma vez em ${label(D)}: não há faixa inteira para desenhar.` : 'Sem área não há retângulo para desenhar.' };
  let left = D * 10 ** places;
  const across = [];
  const pieces = digits.map((b, k) => {
    const col = Math.min(k, MAX_ACROSS - 1);
    left -= b.units * d;
    const units = (across[col]?.units || 0) + b.units; // a coluna até aqui
    across[col] = { units, text: label(units, places) };
    return { col, row: 0, units: b.units * d, side: across[col].text, text: label(units * d, places), say: `${sheet.across ? `${label(b.units, places)} × ${label(d)}` : `${label(d)} × ${label(b.units, places)}`} = ${label(b.units * d, places)}`, left: { units: left, text: label(left, places) }, ...when(sheet, (q) => q.t === b.t) };
  });
  const width = label(digits.reduce((sum, b) => sum + b.units, 0), places);
  const rest = left ? label(left, places) : '';
  return {
    type: 'area',
    grow: true,
    across,
    down: [{ units: d, text: label(d) }],
    pieces,
    whole: label(D),
    rest,
    restWidth: left / d,
    intro: `Um retângulo de área ${label(D)} e altura ${label(d)}. Quanto ele mede de largura? Tiro faixas, da maior para a menor.`,
    end: !rest ? `A largura toda é ${width}.` : sheet.rest === null ? `As faixas somam ${width} de largura e ainda sobra ${rest} de área: a medida é aproximada.` : `As faixas somam ${width} de largura. A área que sobra, ${rest}, é o resto.`,
  };
}

/**
 * Somar e subtrair são saltos na reta. Quem não diz os saltos ganha um por algarismo, na ordem em que os passos falam
 * deles; um caminho pode dizer os seus (`jumps`), inclusive para trás, e de onde sai (`start`).
 */
function line(sheet) {
  const { A, B, pa: places } = sheet.nums;
  const back = sheet.op === 'sub';
  const [first, move] = back && A < B ? [B, A] : [A, B];
  const start = sheet.start ?? first;
  const jumps = sheet.jumps ?? placeParts(move).map((p) => ({ i: p.i, units: back ? -p.units : p.units })).sort((p, q) => when(sheet, (s) => s.i === p.i).from - when(sheet, (s) => s.i === q.i).from);
  if (jumps.length > MAX_JUMPS) return { none: `Com mais de ${MAX_JUMPS} saltos a reta fica apertada e não ajuda.` };
  let at = start;
  const pieces = jumps.map((p) => {
    const from = at;
    at += p.units;
    const [sign, size] = [p.units < 0 ? '−' : '+', Math.abs(p.units)];
    return { units: size, land: { units: at, text: label(at, places) }, text: `${sign}${label(size, places)}`, hush: `Salto de ${label(size, places)} para a ${sign === '−' ? 'esquerda' : 'direita'}.`, say: `${label(from, places)} ${sign} ${label(size, places)} = ${label(at, places)}`, ...when(sheet, (q) => q.i === p.i) };
  });
  const order = pieces.length < 2 ? 'um salto só' : `um salto por algarismo, do ${pieces[0].units < pieces[1].units ? 'menor para o maior' : 'maior para o menor'}`;
  return {
    type: 'line',
    start: { units: start, text: label(start, places) },
    pieces,
    empty: 'Nesta coluna não há salto: fico onde estou.',
    intro: sheet.intro ?? (pieces.length ? `Começo em ${label(start, places)} e ando ${label(move, places)} para a ${back ? 'esquerda' : 'direita'}: ${order}.` : `Andar zero: fico em ${label(start, places)}.`),
    end: sheet.end ?? `Paro em ${label(at, places)}.${back && A < B ? ' Como o segundo número era o maior, o resultado leva sinal de menos.' : ''}`,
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

const missing = (left) => (left.units ? `${Number(left.text.replace(/\./g, '').replace(',', '.')) < 2 ? 'Falta' : 'Faltam'} ${left.text}.` : 'Não falta nada.');

function say(figure, sheet, step, quiet) {
  if (step >= sheet.steps.length - 1) return figure.end;
  const { part, see } = sheet.steps[step];
  if (see) return see;
  const now = figure.pieces.find((p) => pieceState(p, step) === 'now');
  if (figure.type === 'line') return now ? (quiet ? now.hush : `${now.say}.`) : step ? figure.empty : figure.intro;
  if (figure.grow) {
    const last = figure.pieces.findLast((p) => step >= p.from);
    if (!last) return figure.intro;
    // No meio de uma faixa a pessoa ainda está fazendo a conta do que sobra.
    const left = quiet || step < last.to ? '' : missing(last.left);
    return now ? `${now.say}. ${left}`.trim() : left || 'Procuro a faixa seguinte, mais fina.';
  }
  // Na folha o "vai um" entra na conta do algarismo seguinte; na figura ele já está no pedaço de onde saiu.
  if (now) return `${now.say}.${part.carry ? ` O ${part.carry} que veio junto vale ${label(part.carry * 10 ** now.place, figure.places)} e já está nos pedaços anteriores.` : ''}`;
  if (part) return part.carry ? `Vezes zero não ocupa área. O ${part.carry} que você escreve veio dos pedaços anteriores.` : figure.empty;
  if (!figure.pieces.some((p) => step >= p.from)) return figure.intro;
  return figure.pieces.every((p) => step > p.to) ? figure.join : figure.empty;
}

/**
 * Tudo o que se lê na figura num passo; quem desenha não decide nada. `quiet` é para quando a pessoa está prevendo os
 * passos: o que falta dividir e onde o salto para são justamente a resposta das perguntas seguintes, e só aparecem no fim.
 */
export function shown(figure, sheet, step, { quiet = false } = {}) {
  const over = step >= sheet.steps.length - 1;
  const hush = quiet && !over;
  if (figure.none) return { say: hush ? 'Esta conta não tem figura. No fim eu digo por quê.' : figure.none };
  const text = say(figure, sheet, step, hush);
  const states = figure.pieces.map((p) => pieceState(p, step));
  if (figure.type === 'line') {
    return { say: text, start: figure.start.text, jumps: figure.pieces.map((p, k) => ({ state: states[k], text: states[k] === 'later' ? '' : p.text, land: states[k] === 'later' || hush ? '' : p.land.text })) };
  }
  if (!figure.grow) return { say: text, across: figure.across.map((a) => a.text), cells: figure.pieces.map((p, k) => ({ col: p.col, row: p.row, state: states[k], text: states[k] === 'later' ? '' : p.text })) };
  // Na divisão a largura é a resposta: a faixa só existe depois de tirada.
  const cells = figure.across.flatMap((_, col) => {
    const last = figure.pieces.findLast((p) => p.col === col && step >= p.from);
    return last ? [{ col, row: 0, state: pieceState(last, step), text: last.text, side: last.side }] : [];
  });
  const last = figure.pieces.findLast((p) => step >= p.from);
  const open = cells.length < figure.across.length;
  const left = !last ? figure.whole : hush || step < last.to ? '' : last.left.text;
  return { say: text, across: figure.across.map((_, col) => cells[col]?.side ?? ''), cells, left: open || figure.rest ? { col: cells.length, open, text: left, rest: over } : null };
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
    // Os pontos vão em ordem de valor: um salto pode voltar, e nem por isso dois números podem se encostar.
    const spots = [figure.start, ...figure.pieces.map((p) => p.land)];
    const edge = Math.max(...spots.map((s) => wide(s.text))) / 2 + 6;
    const sorted = [...spots].sort((a, b) => a.units - b.units);
    const gaps = sorted.slice(1).map((s, k) => ({ size: s.units - sorted[k].units, min: (wide(s.text) + wide(sorted[k].text)) / 2 + 10 }));
    const longest = Math.max(0, ...figure.pieces.map((p) => wide(p.text)));
    const { sizes, stretched, scale } = share(gaps.map((g) => g.size), width - 2 * edge, gaps.map((g) => Math.max(g.min, longest)));
    const font = FONT * scale;
    if (font < MIN_FONT) return null;
    const at = starts([...sizes, 0], edge);
    return { width, height: 140, base: 104, font, points: spots.map((s) => at[sorted.indexOf(s)]), stretched };
  }
  const gutter = Math.max(...figure.down.map((d) => wide(d.text))) + 14;
  const top = 28;
  // Onde faixas dividem a coluna, o texto muda a cada passo: vale o mais largo deles.
  const mins = figure.across.map((a, col) => Math.max(wide(a.text), ...figure.pieces.filter((p) => p.col === col).flatMap((p) => [wide(p.text), wide(p.side || '')])) + 10);
  const values = figure.across.map((a) => a.units);
  if (figure.rest) {
    // A sobra também é um pedaço, na mesma escala dos outros.
    values.push(figure.restWidth);
    mins.push(Math.max(wide(figure.rest), wide('sobra')) + 12);
  }
  const cols = share(values, width - gutter - 2, mins);
  const font = FONT * cols.scale;
  if (font < MIN_FONT) return null;
  const inner = figure.down.length === 1 ? 92 : 58 * figure.down.length;
  const rows = share(figure.down.map((d) => d.units), inner, figure.down.map(() => 40));
  return { width, height: top + inner + 4, font, x: starts(cols.sizes, gutter), w: cols.sizes, y: starts(rows.sizes, top), h: rows.sizes, stretched: cols.stretched || rows.stretched };
}
