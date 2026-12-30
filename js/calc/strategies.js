// Caminhos: a mesma conta resolvida de vários jeitos. O do papel é um deles; os outros são os que servem para a cabeça.
//
// Um caminho: { id, name, steps, picture?, asks, load }.
//   steps    { say, eq?, ask?, hold, part?, see? }, na mesma forma dos passos da folha (paper.js), então as três posturas
//            funcionam igual em todos. `eq` é a linha que fica anotada; `hold`, os números que é preciso guardar depois
//            deste passo porque ainda vão ser usados. O que está escrito na conta não conta: ela fica à vista.
//   picture  o que figure.js precisa para desenhar, quando há desenho que ensine
//   asks     quantas contas: cada soma, subtração, multiplicação ou divisão cujo resultado é preciso achar
//   load     quantos números guardar ao mesmo tempo, no pior momento, se nada for escrito
//   keep     o número que define o caminho (o 25 de "vezes 100, dividido por 4"), para sortear outra conta dele
//   stops    o caminho para no resto, enquanto o do papel segue depois da vírgula
//
// As duas medidas usam a mesma régua em todos, inclusive no papel: senão a comparação elege um vencedor que não existe.
//
// Um caminho só aparece quando serve para aqueles números: oferecer "vezes 100, dividido por 4" para 48 × 37 não ensina nada.
import { OPS } from './paper.js';
import { label, placeParts } from './figure.js';

const value = (units, places = 0) => units / 10 ** places;
const nonzero = (n) => placeParts(n).length;
const plural = (n, one, many) => (n < 2 ? one : many);
const list = (items) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} e ${items.at(-1)}` : items[0]);

/** Junta os passos de um caminho e mede quanto ele pede da cabeça. */
function route(id, name, steps, picture = null, more = {}) {
  const full = steps.map((s) => ({ ask: null, hold: [], ...s }));
  return { id, name, steps: full, picture: picture && { ...picture, steps: full }, asks: full.filter((s) => s.ask).length, load: Math.max(...full.map((s) => s.hold.length)), ...more };
}

/** Um passo de conta: a pergunta com os números e a mesma pergunta para quem está com eles na cabeça. */
const calc = (left, answer, places, { say, blind, hold = [], ...rest }) => ({
  eq: `${left} = ${label(answer, places)}`,
  say: say ?? `${left} = ${label(answer, places)}.`,
  ask: { q: `${left} = ?`, blind: blind ?? `${left} = ?`, answer: value(answer, places) },
  hold,
  ...rest,
});

// ── o papel, feito sem papel: o que seria preciso guardar

/**
 * Percorre o algoritmo e conta, depois de cada conta, o que ainda vai ser usado e não está escrito no enunciado.
 * Os algarismos do resultado já achados valem um número só; o "vai um" (ou o emprestado) vale outro.
 */
function paperLoad(sheet) {
  const { A, B } = sheet.nums;
  const digits = (n) => String(n).split('').reverse().map(Number);
  let most = 0;
  const now = (n) => (most = Math.max(most, n));
  if (sheet.op === 'div') {
    const last = sheet.steps.length - 1;
    let cur = 0; // o número que se divide agora, quando ele não está à vista: 1 se veio de um resto
    sheet.steps.forEach((s, k) => {
      if (!s.part) return;
      const subtract = sheet.steps[k - 1].part?.t === s.part.t;
      const over = k === last - 1 || (sheet.steps[k + 1].free && k + 1 === last - 1);
      if (subtract) {
        cur = s.ask.answer ? 1 : 0;
        if (!over) now(1 + cur);
      } else if (!over) now(sheet.steps[k + 1].free ? 1 : 2 + cur); // quociente, produto e o número de agora
    });
    return most;
  }
  if (sheet.op !== 'mul') {
    const [x, y] = [digits(Math.max(A, B)), digits(Math.min(A, B))];
    let carry = 0;
    x.slice(0, -1).forEach((d, i) => {
      const sum = sheet.op === 'add' ? d + (y[i] || 0) + carry : d - (y[i] || 0) - carry;
      carry = sheet.op === 'add' ? Number(sum > 9) : Number(sum < 0);
      now(1 + carry);
    });
    return most;
  }
  const rows = [];
  digits(B).forEach((y, j) => {
    if (!y) return;
    let carry = 0;
    digits(A).forEach((x, i, all) => {
      carry = Math.floor((x * y + carry) / 10);
      if (i < all.length - 1) now(rows.length + 1 + Number(carry > 0));
    });
    rows.push(A * y * 10 ** j);
    if (rows.length > 1) now(rows.length);
  });
  // Somando as linhas: cada uma fica na cabeça enquanto ainda tiver algarismo para somar.
  if (rows.length > 1) {
    let carry = 0;
    for (let i = 0; 10 ** (i + 1) <= A * B; i++) {
      carry = Math.floor((rows.reduce((sum, r) => sum + (Math.floor(r / 10 ** i) % 10), 0) + carry) / 10);
      now(rows.filter((r) => r >= 10 ** (i + 1)).length + 1 + Number(carry > 0));
    }
  }
  return most;
}

// ── somar

function addByParts({ A, B, pa: p }) {
  const [start, move] = A >= B ? [A, B] : [B, A];
  const parts = placeParts(move);
  if (parts.length < 2) return null;
  const n = (u) => label(u, p);
  let at = start;
  const steps = [{ say: `${A >= B ? `Começo em ${n(start)}` : `Começo pelo maior, ${n(start)},`} e junto o ${n(move)} aos pedaços, do maior para o menor: ${list(parts.map((q) => n(q.units)))}.` }];
  parts.forEach((q, k) => {
    const left = `${n(at)} + ${n(q.units)}`;
    at += q.units;
    steps.push(calc(left, at, p, { blind: k ? `Junte ${n(q.units)} ao que você tem. Quanto dá?` : undefined, hold: k < parts.length - 1 ? [n(at)] : [], part: { i: q.i } }));
  });
  steps.push({ say: `Pronto: ${n(at)}.` });
  return route('partes', 'Por partes', steps, { op: 'add', nums: { A: start, B: move, pa: p, pb: p } });
}

/** O redondo logo acima de um número, se faltar pouco: 298 → { up: 300, gap: 2 }. */
function roundUp(n) {
  for (let k = String(n).length; k > 0; k--) {
    const unit = 10 ** k;
    const up = Math.ceil(n / unit) * unit;
    const gap = up - n;
    if (gap && gap * 10 <= 3 * unit && nonzero(gap) === 1) return { up, gap };
  }
  return null;
}

function addByRounding({ A, B, pa: p }) {
  const found = [[A, B], [B, A]].map(([x, other]) => ({ x, other, ...roundUp(x) })).filter((f) => f.up && nonzero(f.up) < nonzero(f.x) && f.other >= 10 * f.gap).sort((f, g) => nonzero(f.up) - nonzero(g.up) || f.gap - g.gap)[0];
  if (!found) return null;
  const { x, other, up, gap } = found;
  const n = (u) => label(u, p);
  const over = other + up;
  return route(
    'redondo',
    'Arredondar e corrigir',
    [
      { say: `${n(x)} está a ${n(gap)} de ${n(up)}. Junto ${n(up)}, que é mais fácil, e depois tiro ${plural(value(gap, p), 'o', 'os')} ${n(gap)} que ${plural(value(gap, p), 'passou', 'passaram')}.` },
      calc(`${n(other)} + ${n(up)}`, over, p, { hold: [n(over), n(gap)], part: { i: 0 } }),
      calc(`${n(over)} − ${n(gap)}`, over - gap, p, { say: `Passei ${n(gap)}: ${n(over)} − ${n(gap)} = ${n(over - gap)}.`, blind: 'Agora tire o que passou. Quanto dá?', part: { i: 1 } }),
      { say: `Pronto: ${n(over - gap)}.` },
    ],
    { op: 'add', nums: { A: other, B: x, pa: p, pb: p }, jumps: [{ i: 0, units: up }, { i: 1, units: -gap }], intro: `Começo em ${n(other)}. Vou dar um salto redondo e voltar um pouco.` }
  );
}

// ── subtrair: sempre o maior menos o menor; o sinal entra no fim

const signed = ({ A, B, pa: p }, text) => (A < B ? { say: `Fiz ao contrário, porque o segundo é maior. Com o sinal de menos: −${text}.` } : { say: `Pronto: ${text}.` });
const both = ({ A, B }) => (A < B ? [B, A] : [A, B]);
const turned = ({ A, B }) => (A < B ? 'O segundo é maior: faço ao contrário e ponho o sinal no fim. ' : '');

function subByParts(nums) {
  const { pa: p } = nums;
  const [start, move] = both(nums);
  const parts = placeParts(move);
  if (parts.length < 2) return null;
  const n = (u) => label(u, p);
  let at = start;
  const steps = [{ say: `${turned(nums)}Começo em ${n(start)} e tiro o ${n(move)} aos pedaços, do maior para o menor: ${list(parts.map((q) => n(q.units)))}.` }];
  parts.forEach((q, k) => {
    const left = `${n(at)} − ${n(q.units)}`;
    at -= q.units;
    steps.push(calc(left, at, p, { blind: k ? `Tire ${n(q.units)} do que você tem. Quanto fica?` : undefined, hold: k < parts.length - 1 ? [n(at)] : [], part: { i: q.i } }));
  });
  steps.push(signed(nums, n(at)));
  return route('partes', 'Por partes', steps, { op: 'sub', nums });
}

function subByRounding(nums) {
  const { pa: p } = nums;
  const [top, low] = both(nums);
  const near = roundUp(low);
  if (!near || top - near.up < 10 * near.gap || nonzero(near.up) >= nonzero(low)) return null;
  const { up, gap } = near;
  const n = (u) => label(u, p);
  const under = top - up;
  return route(
    'redondo',
    'Arredondar e corrigir',
    [
      { say: `${turned(nums)}${n(low)} está a ${n(gap)} de ${n(up)}. Tiro ${n(up)}, que é mais fácil, e devolvo ${plural(value(gap, p), 'o', 'os')} ${n(gap)} que tirei a mais.` },
      calc(`${n(top)} − ${n(up)}`, under, p, { hold: [n(under), n(gap)], part: { i: 0 } }),
      calc(`${n(under)} + ${n(gap)}`, under + gap, p, { say: `Devolvo ${n(gap)}: ${n(under)} + ${n(gap)} = ${n(under + gap)}.`, blind: 'Agora devolva o que tirou a mais. Quanto dá?', part: { i: 1 } }),
      signed(nums, n(under + gap)),
    ],
    { op: 'sub', nums, jumps: [{ i: 0, units: -up }, { i: 1, units: gap }], intro: `Começo em ${n(top)}. Vou dar um salto redondo para trás e voltar um pouco.` }
  );
}

/** Subtrair é medir a distância entre dois números: subo do menor até o maior, parando num redondo. Serve quando estão perto. */
function subByReaching(nums) {
  const { pa: p } = nums;
  const [top, low] = both(nums);
  if (low * 2 < top) return null;
  let stop = 0;
  for (let k = String(top).length; k > 0 && !stop; k--) {
    const next = Math.ceil(low / 10 ** k) * 10 ** k;
    if (next > low && next < top) stop = next;
  }
  if (!stop || nonzero(stop - low) > 2) return null;
  const n = (u) => label(u, p);
  const [first, second] = [stop - low, top - stop];
  return route(
    'completar',
    'Completar até chegar',
    [
      { say: `${turned(nums)}Subtrair é medir a distância. Vou de ${n(low)} até ${n(top)}, parando no ${n(stop)}, que é redondo.` },
      calc(`${n(stop)} − ${n(low)}`, first, p, { say: `De ${n(low)} até ${n(stop)}: ${n(first)}.`, blind: `De ${n(low)} até o redondo seguinte, quanto falta?`, hold: [n(stop), n(first)], part: { i: 0 } }),
      calc(`${n(top)} − ${n(stop)}`, second, p, { say: `De ${n(stop)} até ${n(top)}: ${n(second)}.`, blind: `Do redondo até ${n(top)}, quanto falta?`, hold: [n(first), n(second)], part: { i: 1 } }),
      calc(`${n(first)} + ${n(second)}`, first + second, p, { say: `Somo os dois saltos: ${n(first)} + ${n(second)} = ${n(first + second)}.`, blind: 'Some os dois saltos. Quanto dá?', see: `Já cheguei em ${n(top)}. A resposta é o quanto andei.` }),
      signed(nums, n(first + second)),
    ],
    { op: 'sub', nums, start: low, jumps: [{ i: 0, units: first }, { i: 1, units: second }], intro: `Começo em ${n(low)} e subo até ${n(top)}.`, end: `De ${n(low)} até ${n(top)} andei ${n(first + second)}.` }
  );
}

// ── multiplicar

function mulByParts({ A, B, pa, pb }) {
  const [up, low] = [placeParts(A), placeParts(B)];
  const pieces = up.flatMap((a) => low.map((b) => ({ a, b, units: a.units * b.units }))).sort((x, y) => y.units - x.units);
  if (pieces.length < 2 || pieces.length > 6) return null;
  const p = pa + pb;
  const n = (u) => label(u, p);
  let total = 0;
  const steps = [{ say: `Separo ${[[A, pa, up], [B, pb, low]].filter(([, , parts]) => parts.length > 1).map(([x, q, parts]) => `${label(x, q)} em ${list(parts.map((d) => label(d.units, q)))}`).join(', e ')}. Multiplico cada pedaço e vou somando, do maior para o menor.` }];
  pieces.forEach(({ a, b, units }, k) => {
    const [x, y] = [label(a.units, pa), label(b.units, pb)];
    steps.push(calc(`${x} × ${y}`, units, p, { hold: k ? [n(total), n(units)] : [n(units)], part: { i: a.i, j: b.i } }));
    if (k) {
      const left = `${n(total)} + ${n(units)}`;
      const last = k === pieces.length - 1;
      steps.push(calc(left, total + units, p, { say: `Junto ao que já tinha: ${left} = ${n(total + units)}.`, blind: 'Junte ao que você já tinha. Quanto dá?', hold: last ? [] : [n(total + units)], see: last ? 'Todos os pedaços estão no lugar.' : `Até aqui, os pedaços somam ${n(total + units)}.` }));
    }
    total += units;
  });
  steps.push({ say: `Pronto: ${n(total)}.` });
  return route('partes', 'Por partes', steps, { op: 'mul', nums: { A, B, pa, pb }, across: true, intro: `O retângulo inteiro é ${label(A, pa)} × ${label(B, pb)}. Cada produto é um pedaço da área.` });
}

/** Fatores que são um redondo dividido por 2, 4 ou 8. */
const EASY = { 5: [10, 1], 50: [100, 1], 500: [1000, 1], 25: [100, 2], 250: [1000, 2], 125: [1000, 3] };
const TIMES = ['', 'tirar a metade', 'tirar a metade duas vezes', 'tirar a metade três vezes'];

function mulByEasy({ A, B, pa, pb }) {
  if (pa || pb) return null;
  const [n, f] = EASY[B] ? [A, B] : [B, A];
  if (!EASY[f] || n < 11) return null; // abaixo disso é tabuada
  const [big, halves] = EASY[f];
  let at = n * big;
  const steps = [
    { say: `${f} é ${label(big)} ÷ ${2 ** halves}. Então multiplico por ${label(big)} e depois divido por ${2 ** halves}, que é ${TIMES[halves]}.` },
    calc(`${label(n)} × ${label(big)}`, at, 0, { hold: [label(at)] }),
  ];
  for (let k = 0; k < halves; k++) {
    const from = at;
    at /= 2;
    steps.push(calc(`${label(from)} ÷ 2`, at, 0, { say: `Metade de ${label(from)}: ${label(at)}.`, blind: 'Tire a metade do que você tem. Quanto dá?', hold: k < halves - 1 ? [label(at)] : [] }));
  }
  steps.push({ say: `Pronto: ${label(at)}.` });
  return route('facil', `Vezes ${label(big)}, dividido por ${2 ** halves}`, steps, null, { keep: EASY[B] ? 'b' : 'a' });
}

function mulByRounding({ A, B, pa, pb }) {
  if (pa || pb) return null;
  const found = [[A, B], [B, A]]
    .map(([x, other]) => ({ x, other, up: Math.ceil(x / 10) * 10 }))
    .map((f) => (nonzero(f.up) === 1 ? f : { ...f, up: 0 }))
    .filter((f) => f.x >= 9 && f.up - f.x > 0 && f.up - f.x <= 2 && f.other > 2 && f.other < 1000)
    .sort((f, g) => f.up - f.x - (g.up - g.x) || g.x - f.x)[0];
  if (!found) return null;
  const { x, other, up } = found;
  const gap = up - x;
  const over = other * up;
  const extra = other * gap;
  const n = label;
  const steps = [
    { say: `${n(x)} é ${n(up)} menos ${gap}. Faço ${n(other)} × ${n(up)} e tiro ${gap === 1 ? `o ${n(other)} que contei a mais` : `os dois ${n(other)} que contei a mais`}.` },
    calc(`${n(other)} × ${n(up)}`, over, 0, { hold: [n(over)] }),
  ];
  if (gap > 1) steps.push(calc(`${gap} × ${n(other)}`, extra, 0, { say: `Contei a mais: ${gap} × ${n(other)} = ${n(extra)}.`, hold: [n(over), n(extra)] }));
  steps.push(calc(`${n(over)} − ${n(extra)}`, over - extra, 0, { say: `Tiro o que contei a mais: ${n(over)} − ${n(extra)} = ${n(over - extra)}.`, blind: gap > 1 ? 'Tire o que você contou a mais. Quanto dá?' : `Tire ${n(other)} do que você tem. Quanto dá?` }));
  steps.push({ say: `Pronto: ${n(over - extra)}.` });
  return route('redondo', 'Arredondar e corrigir', steps);
}

/** Metade de um, dobro do outro: o produto não muda, e às vezes a conta fica redonda. */
function mulByHalving({ A, B, pa, pb }) {
  if (pa || pb) return null;
  const size = nonzero(A) * nonzero(B);
  let best = null;
  for (let [a, b, swap] of [[A, B, false], [B, A, true]]) {
    for (let k = 1; k <= 2 && a % 2 === 0 && a > 2; k++) {
      [a, b] = [a / 2, b * 2];
      const now = nonzero(a) * nonzero(b);
      if (now < size && now <= 2 && b % 10 === 0 && (!best || k < best.k)) best = { k, swap };
    }
  }
  if (!best) return null;
  let [a, b] = best.swap ? [B, A] : [A, B];
  const n = label;
  const steps = [{ say: `Se um fator cai pela metade e o outro dobra, o resultado não muda. Faço isso até um deles ficar redondo.` }];
  for (let k = 0; k < best.k; k++) {
    const [half, twice] = [a / 2, b * 2];
    steps.push(calc(`${n(a)} ÷ 2`, half, 0, { say: `Metade de ${n(a)}: ${n(half)}.`, blind: k ? 'Corte pela metade, de novo, o que você já cortou. Quanto dá?' : undefined, hold: k ? [n(half), n(b)] : [n(half)] }));
    steps.push(calc(`${n(b)} × 2`, twice, 0, { say: `Dobro de ${n(b)}: ${n(twice)}. A conta virou ${n(half)} × ${n(twice)}.`, blind: k ? 'Dobre, de novo, o que você já dobrou. Quanto dá?' : undefined, hold: [n(half), n(twice)] }));
    [a, b] = [half, twice];
  }
  steps.push(calc(`${n(a)} × ${n(b)}`, a * b, 0, { blind: 'Multiplique os dois. Quanto dá?' }));
  steps.push({ say: `Pronto: ${n(a * b)}.` });
  return route('metade', 'Metade de um, dobro do outro', steps);
}

// ── dividir

const FULL = ['', 'dezenas cheias: a resposta termina em 0', 'centenas cheias: a resposta termina em 00', 'milhares cheios: a resposta termina em 000', 'dezenas de milhar: a resposta termina em 0000', 'centenas de milhar: a resposta termina em 00000'];

function divByParts({ A: D, B: d, pa }, whole) {
  if (pa || D < d) return null;
  const q = Math.floor(D / d);
  const text = String(q);
  const parts = placeParts(q);
  if (parts.length < 2 || parts.length > 4) return null;
  const n = label;
  const steps = [{ say: `Vejo quantas vezes ${n(d)} cabe em ${n(D)}, em números redondos. Tiro esse tanto, repito com o que falta e somo as vezes.` }];
  let [left, done] = [D, 0];
  parts.forEach((p10, k) => {
    const [from, times, product, before] = [left, p10.units, p10.units * d, done];
    left -= product;
    done += times;
    const last = k === parts.length - 1;
    const part = { t: text.length - 1 - p10.i };
    const cur = k ? [n(from)] : []; // o dividendo do começo está à vista
    const rest = last && !left ? [] : [n(product), ...cur]; // para achar o que falta
    const count = p10.i ? ` Conte só ${FULL[p10.i]}.` : '';
    const q1 = `Quantas vezes ${n(d)} cabe em ${n(from)}?${count}`;
    steps.push({
      eq: `${n(times)} × ${n(d)} = ${n(product)}`,
      // Fora das unidades, a quantidade é redonda: sem dizer que a seguinte passa, a frase pareceria a resposta inteira.
      say: p10.i
        ? `Em ${FULL[p10.i].split(':')[0]}, ${n(d)} cabe ${n(times)} ${plural(times, 'vez', 'vezes')} em ${n(from)}: ${n(times)} × ${n(d)} = ${n(product)}, e ${n(times + 10 ** p10.i)} × ${n(d)} = ${n((times + 10 ** p10.i) * d)} já passa.`
        : `${n(d)} cabe ${n(times)} ${plural(times, 'vez', 'vezes')} em ${n(from)}, porque ${n(times)} × ${n(d)} = ${n(product)}.`,
      ask: { q: q1, blind: k ? `Quantas vezes ${n(d)} cabe no que falta?${count}` : q1, answer: times },
      hold: [...(k ? [n(before)] : []), n(times), ...rest],
      part,
    });
    // A soma é uma conta como as outras: de cabeça, é ela que costuma escapar.
    const sum = () => k && steps.push(calc(`${n(before)} + ${n(times)}`, done, 0, { say: `Junto as vezes: ${n(before)} + ${n(times)} = ${n(done)}.`, blind: 'Junte às vezes que você já tinha. Quanto dá?', hold: last ? (left ? [n(done), n(left)] : []) : [n(done), n(left)], see: `Até aqui, ${n(done)} de largura.` }));
    if (left) steps.push(calc(`${n(from)} − ${n(product)}`, left, 0, { say: `${n(from)} − ${n(product)} = ${n(left)}: ${last ? `não cabe mais ${n(d)}, então sobra ${n(left)}` : 'é o que ainda falta dividir'}.`, blind: 'Tire o que você acabou de achar. Quanto falta?', hold: [...(k ? [n(before)] : []), n(times), n(left)], part }));
    sum();
  });
  steps.push({ say: left ? `Pronto: ${n(q)}, e sobra ${n(left)}.${whole ? '' : ' Para continuar depois da vírgula, use o papel.'}` : `Pronto: ${n(q)}.` });
  return route('partes', 'Por partes', steps, { op: 'div', nums: { A: D, B: d, pa: 0, pb: 0 }, result: text, rest: left, exact: !left, across: true }, { stops: Boolean(left) && !whole });
}

/** Divide um valor com vírgula sem perder casa: metade de 163 é 81,5. */
const shrink = (v, by) => {
  if (by === 10 || by === 100) return { units: v.units, places: v.places + String(by).length - 1 };
  return v.units % 2 ? { units: v.units * 5, places: v.places + 1 } : { units: v.units / 2, places: v.places };
};
const trim = (v) => {
  let { units, places } = v;
  while (places && units % 10 === 0) [units, places] = [units / 10, places - 1];
  return { units, places };
};
const show = (v) => label(v.units, v.places);

/** Passos em corrente, cada um sobre o resultado do anterior: só um número para guardar. */
function chain(D, moves) {
  let at = { units: D, places: 0 };
  return moves.map(([sign, by, word], k) => {
    const from = show(at);
    at = trim(sign === '×' ? { units: at.units * by, places: at.places } : shrink(at, by));
    return calc(`${from} ${sign} ${label(by)}`, at.units, at.places, { say: word ? `${word} ${from}: ${show(at)}.` : undefined, blind: k ? `${word === 'Metade de' ? 'Tire a metade' : word === 'Dobro de' ? 'Dobre' : `Divida por ${by}`}${word === 'Metade de' ? ' do' : ' o'} que você tem. Quanto dá?` : undefined, hold: k < moves.length - 1 ? [show(at)] : [], at });
  });
}
const endOf = (steps) => ({ say: `Pronto: ${show(steps.at(-1).at)}.` });

function divByHalving({ A: D, B: d, pa }, exactOnly) {
  const k = { 4: 2, 8: 3, 16: 4 }[d];
  if (pa || !k || D < 10 * d || (exactOnly && D % d)) return null;
  const steps = chain(D, Array.from({ length: k }, () => ['÷', 2, 'Metade de']));
  if (steps.at(-1).at.places > 2) return null;
  return route('metade', 'De metade em metade', [{ say: `Dividir por ${d} é ${TIMES[k] || 'tirar a metade quatro vezes'}.` }, ...steps, endOf(steps)], null, { keep: 'b' });
}

function divByEasy({ A: D, B: d, pa }, exactOnly) {
  const plan = { 5: [1, 10], 25: [2, 100], 50: [1, 100] }[d];
  if (pa || !plan || D <= d || (D < 10 * d && D % d === 0) || (exactOnly && D % d)) return null;
  const [twice, big] = plan;
  const steps = chain(D, [...Array.from({ length: twice }, () => ['×', 2, 'Dobro de']), ['÷', big]]);
  return route('facil', `Vezes ${2 ** twice}, dividido por ${big}`, [{ say: `${d} é ${big} ÷ ${2 ** twice}. Então multiplico por ${2 ** twice}${twice > 1 ? ', que é dobrar duas vezes,' : ''} e divido por ${big}, que é só andar com a vírgula.` }, ...steps, endOf(steps)], null, { keep: 'b' });
}

/** Se os dois diminuem na mesma proporção, o quociente não muda: 816 ÷ 24 é 408 ÷ 12. */
function divByShrinking({ A: D, B: d, pa }) {
  if (pa || d < 12 || D % d || D === d) return null;
  let [a, b] = [D, d];
  const n = label;
  const cutBy = (by) => (by === 2 ? 'a metade' : by === 3 ? 'um terço' : by === 5 ? 'um quinto' : 'um décimo');
  const steps = [{ say: 'Se os dois números diminuem na mesma proporção, o resultado não muda. Diminuo até o divisor ficar pequeno.' }];
  while (b > 9) {
    const by = [10, 2, 5, 3].find((f) => a % f === 0 && b % f === 0);
    if (!by) return null;
    const [x, y] = [a / by, b / by];
    const again = steps.length > 1;
    steps.push(calc(`${n(a)} ÷ ${by}`, x, 0, { say: `Do ${n(a)}, ${cutBy(by)}: ${n(x)}.`, blind: again ? `Agora ${cutBy(by)} do dividendo. Quanto dá?` : undefined, hold: again ? [n(x), n(b)] : [n(x)] }));
    steps.push(calc(`${n(b)} ÷ ${by}`, y, 0, { say: `Do ${n(b)}, ${cutBy(by)} também: ${n(y)}. A conta virou ${n(x)} ÷ ${n(y)}.`, blind: again ? `E ${cutBy(by)} do divisor. Quanto dá?` : undefined, hold: y > 1 ? [n(x), n(y)] : [] }));
    [a, b] = [x, y];
  }
  if (steps.length > 7 || (b > 1 && nonzero(a / b) > 2)) return null;
  if (b > 1) steps.push(calc(`${n(a)} ÷ ${n(b)}`, a / b, 0, { blind: 'Agora divida um pelo outro. Quanto dá?' }));
  steps.push({ say: `Pronto: ${n(a / b)}.` });
  return route('menores', 'Diminuir os dois juntos', steps);
}

const WAYS = {
  add: [addByParts, addByRounding],
  sub: [subByParts, subByRounding, subByReaching],
  mul: [mulByParts, mulByEasy, mulByRounding, mulByHalving],
  div: [divByParts, divByHalving, divByEasy, divByShrinking],
};

/** Os caminhos que servem para esta folha. O do papel vem sempre primeiro. */
export function waysOf(sheet) {
  const paper = { id: 'papel', name: 'No papel', steps: sheet.steps, picture: sheet, asks: sheet.steps.filter((s) => s.ask && !s.free).length, load: paperLoad(sheet) };
  // Quem pediu para parar no resto não quer um caminho que entra na vírgula.
  const whole = sheet.op === 'div' && sheet.rest !== null;
  return [paper, ...WAYS[sheet.op].map((make) => make(sheet.nums, whole)).filter(Boolean)];
}

/** "48 × 25", como se lê numa frase. */
export const titleOf = (sheet) => `${sheet.a} ${OPS[sheet.op]} ${sheet.b}`;
