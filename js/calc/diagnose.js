// Confere uma conta escrita pela pessoa numa folha em branco e diz onde ela desviou.
//
// Três cuidados, porque um diagnóstico errado ensina pior do que nenhum:
//   1. O lugar é fato: é o primeiro algarismo diferente, na ordem em que a conta é feita.
//   2. A causa é hipótese. Só é dita quando a regra de erro, aplicada à conta inteira, dá exatamente o que está escrito.
//      Se duas regras dão o mesmo resultado, as duas são ditas.
//   3. O algarismo certo não é entregue: quem quiser abre o passo.
import { label, placeParts } from './figure.js';

/** Algarismos de um inteiro, das unidades para cima. */
const digits = (n, min = 1) => String(n).padStart(min, '0').split('').reverse().map(Number);
const join = (list) => BigInt([...list].reverse().join('') || '0');

// ── a folha em branco

/**
 * O que já vem escrito (a conta), onde se pode escrever e onde se começa. O tamanho não conta nada sobre a resposta:
 * a multiplicação tem uma linha por algarismo de baixo, mesmo o zero, e a divisão tem espaço de sobra.
 */
export function pageOf(sheet) {
  const given = sheet.cells.filter((x) => (x.kind === 'given' || (x.kind === 'sign' && sheet.op !== 'div')) && x.at === 0).map((x) => ({ r: x.r, c: x.c, ch: x.ch, kind: x.kind, comma: x.commaAt !== undefined }));
  const taken = new Set(given.map((x) => `${x.r},${x.c}`));
  if (sheet.op === 'div') {
    const size = String(sheet.nums.A).length;
    const { key } = sheet;
    const longer = sheet.rest === null ? 3 : 0; // casas depois da vírgula
    // Uma coluna a mais: quem anota 0 na frente ("não coube") também está certo.
    const cols = key + 2 + Math.max(String(sheet.nums.B).length, size + longer, sheet.result.length - 1);
    const rows = 2 * size + 2 + longer;
    const open = (r, c) => r > 0 && r < rows && c >= 0 && c < cols && (r > 1 || c !== key) && !taken.has(`${r},${c}`);
    return { op: 'div', cols, rows, key, given, rules: [], open, answer: 1, first: key + 1, off: 0, start: { r: 1, c: key + 1 }, back: false };
  }
  // Colunas a mais à esquerda: na soma, cabe até quem escreve a soma inteira de cada coluna (é um erro que se quer ver).
  const size = Math.max(...given.map((x) => x.c));
  const off = sheet.op === 'add' ? Math.max(1, size - 1) : 1;
  for (const x of given) x.c += off;
  const n = size + off; // coluna do último algarismo
  const lines = sheet.op === 'mul' && placeParts(sheet.nums.B).length > 1 ? String(sheet.nums.B).length : 0;
  const answer = 3 + lines;
  const rules = [{ r: 2, from: off, to: n }, ...(lines ? [{ r: answer - 1, from: off, to: n }] : [])];
  const open = (r, c) => (r === 0 || (r > 2 && r <= answer)) && c >= 0 && c <= n;
  return { op: sheet.op, cols: n + 1, rows: answer + 1, given, rules, open, answer, lines, last: n, off, start: { r: 3, c: n }, back: true };
}

/** O que a pessoa escreveu numa linha, das unidades para cima: { d: [algarismo ou null], comma, minus }. */
function readRow(page, cells, r) {
  const d = [];
  let [comma, minus] = [null, false];
  for (let c = page.last; c >= 0; c--) {
    const x = cells.get(`${r},${c}`);
    if (x?.ch === '−') {
      minus = true;
      d.push(null);
      continue;
    }
    d.push(x?.ch ? Number(x.ch) : null);
    if (x?.comma) comma = page.last - c;
  }
  while (d.length && d.at(-1) === null) d.pop();
  // Vírgula à esquerda de tudo ("5, 7, 1" e só então ","): é do último algarismo escrito.
  if (comma !== null && d.length) comma = Math.min(comma, d.length - 1);
  return { d, comma, minus };
}

// ── onde

const PLACES = ['das unidades', 'das dezenas', 'das centenas', 'dos milhares', 'das dezenas de milhar', 'das centenas de milhar', 'dos milhões'];
const PARTS = ['', 'dos décimos', 'dos centésimos'];
const nth = (i) => `${i + 1}ª casa a partir da direita`;
/** O nome da casa `i`, contada da direita, num número com `places` casas depois da vírgula. */
const placeName = (i, places) => (i >= places ? PLACES[i - places] : PARTS[places - i]);

/** O primeiro algarismo diferente, da direita para a esquerda; null se todos batem. */
function firstOff(written, right, places = 0) {
  let blankTail = true; // "2" embaixo de "1,5 + 0,5": as casas vazias depois da vírgula valem zero
  for (let i = 0; i < Math.max(written.length, right.length); i++) {
    const [u, d] = [written[i] ?? null, right[i] ?? null];
    if (u !== null) blankTail = false;
    if (u === d || (u === null && d === 0 && blankTail && i < places) || (d === null && (u === 0 || u === null))) continue;
    return i;
  }
  return null;
}

// ── por quê: cada regra refaz a conta inteira com um erro conhecido e devolve o que ela daria

/** Aplica uma regra que pode valer em todas as colunas ou numa só. */
const everywhereOrOnce = (n, run) => [run(() => true), ...Array.from({ length: n }, (_, k) => run((i) => i === k))];

function sumWith(columns, forgets) {
  const out = [];
  let carry = 0;
  columns.forEach((col, i) => {
    const s = col.reduce((a, b) => a + b, 0) + (forgets(i) ? 0 : carry);
    out.push(s % 10);
    carry = Math.floor(s / 10);
  });
  if (carry && !forgets(columns.length)) out.push(...digits(carry));
  return join(out);
}
const CARRY = 'o “vai um” ficou para trás';
/** A habilidade que cada causa treina. Causa sem par (somou em vez de subtrair) é distração: não vira treino. */
const SKILL_OF = [
  [/“vai um”|soma inteira da coluna/, { add: 'vai-um', mul: 'vezes' }],
  [/emprestado/, { sub: 'emprestado' }],
  [/^zero vezes/, { mul: 'tabuada' }],
  [/linhas? .*(andou|andaram|lugar errado)/, { mul: 'vezes' }],
  [/0 no quociente/, { div: 'zero-quociente' }],
];
/** Só há habilidade quando todas as hipóteses apontam para a mesma: na dúvida, o treino não guarda nada. */
function skillFor(why, op) {
  const skills = new Set(why.map((w) => SKILL_OF.find(([rx]) => rx.test(w))?.[1][op] ?? null));
  return skills.size === 1 ? [...skills][0] : null;
}

function addGuesses(A, B, places) {
  const n = Math.max(String(A).length, String(B).length, places + 1);
  const [x, y] = [digits(A, n), digits(B, n)];
  const columns = x.map((d, i) => [d, y[i]]);
  return [
    [CARRY, everywhereOrOnce(n + 1, (f) => sumWith(columns, f))],
    ['você escreveu a soma inteira da coluna, em vez de deixar só o último algarismo e levar o resto', [BigInt(columns.map(([p, q]) => p + q).reverse().join(''))]],
    ['você subtraiu em vez de somar', [BigInt(Math.abs(A - B))]],
  ];
}

function subGuesses(top, low, places) {
  const n = Math.max(String(top).length, places + 1);
  const [x, y] = [digits(top, n), digits(low, n)];
  const unpaid = (skips) => {
    let borrow = 0;
    return join(
      x.map((d, i) => {
        const have = d - (skips(i) ? 0 : borrow) - y[i];
        borrow = have < 0 ? 1 : 0;
        return (have + 10) % 10;
      })
    );
  };
  return [
    ['você tirou o menor do maior em cada coluna, sem pedir emprestado', [join(x.map((d, i) => Math.abs(d - y[i])))]],
    ['você pediu emprestado e não descontou do vizinho', everywhereOrOnce(n, unpaid)],
    ['você somou em vez de subtrair', [BigInt(top + low)]],
  ];
}

/** Erros numa linha da multiplicação: o de cima vezes um algarismo só. */
function lineGuesses(A, y) {
  const x = digits(A);
  const run = (each, dropsLast = false) => {
    const out = [];
    let carry = 0;
    x.forEach((d, i) => {
      const p = each(d, carry, i);
      out.push(p % 10);
      carry = Math.floor(p / 10);
    });
    if (carry && !dropsLast) out.push(...digits(carry));
    return join(out);
  };
  const forget = (dropsLast) => everywhereOrOnce(x.length, (f) => run((d, carry, i) => d * y + (f(i) ? 0 : carry), dropsLast));
  return [
    [CARRY, [...forget(false), ...forget(true)]],
    ['você somou o “vai um” antes de multiplicar; a ordem é multiplicar e depois somar', [run((d, carry) => (d + carry) * y)]],
    [`zero vezes ${y} virou ${y}, e é zero`, x.includes(0) ? [run((d, carry) => (d ? d * y : y) + carry)] : []],
    ['você somou em vez de multiplicar', [BigInt(A + y)]],
  ];
}

/** As hipóteses que reproduzem o que está escrito, sem repetir e sem acusar quem acertou. */
const matching = (guesses, written, right) => (written === right ? [] : [...new Set(guesses.filter(([, results]) => results.includes(written)).map(([why]) => why))]);

const wrong = (at, step, where, why = []) => ({ state: 'wrong', at, step, where, why });

/** O passo em que a vírgula do resultado é posta; na multiplicação, é o último. */
const commaStep = (sheet) => sheet.cells.find((x) => x.kind === 'result' && x.commaAt !== undefined)?.commaAt ?? sheet.steps.length - 1;
const stepAt = (sheet, r, c) => sheet.cells.find((x) => x.r === r && x.c === c && ['result', 'work'].includes(x.kind))?.at ?? sheet.steps.length - 1;

/** Frase do lugar: o que está certo antes dele e o que há nele, sem dizer o que devia haver. */
function whereText(name, i, u, extra, line = '') {
  const before = i ? `${line ? 'Nela' : 'Da direita para a esquerda'}, está certo até chegar na ${name}. ` : '';
  const spot = i ? 'Ali' : `Na ${name}`;
  return `${line}${before}${u === null ? `${spot} falta um algarismo.` : extra ? `${spot} há um algarismo a mais.` : `${spot} você escreveu ${u}.`}`;
}

/** Depois dos algarismos, a vírgula e o sinal. */
function checkMarks(sheet, page, row, places) {
  const fraction = row.d.slice(0, places).some((x) => x !== null);
  const at = { r: page.answer, c: page.last - places };
  const last = sheet.steps.length - 1;
  if (row.comma !== null && row.comma !== places) {
    const why = !places ? 'Nenhum dos dois números tem casa depois da vírgula.' : sheet.op === 'mul' ? 'Na multiplicação, some as casas depois da vírgula dos dois números.' : 'Ela fica embaixo das outras vírgulas.';
    return wrong({ r: page.answer, c: page.last - row.comma }, places ? commaStep(sheet) : last, `Os algarismos estão certos, mas a vírgula não é aí. ${why}`);
  }
  if (places && fraction && row.comma === null) return wrong(at, commaStep(sheet), 'Os algarismos estão certos. Falta a vírgula.');
  const negative = sheet.op === 'sub' && sheet.nums.A < sheet.nums.B;
  if (negative && !row.minus) return wrong({ r: page.answer, c: Math.max(0, page.last - row.d.length) }, last, `Os algarismos estão certos. Falta o sinal: ${sheet.a} é menor que ${sheet.b}.`);
  if (!negative && row.minus) return wrong({ r: page.answer, c: Math.max(0, page.last - row.d.length) }, last, `Os algarismos estão certos, mas o resultado não é negativo: ${sheet.nums.A === sheet.nums.B ? 'zero não leva sinal' : `${sheet.a} é maior que ${sheet.b}`}.`);
  return { state: 'right' };
}

/** O mesmo número escrito de outra forma: "10" onde a folha dá "10,0". Recusar uma conta certa ensina a desconfiar dela. */
function sameNumber(sheet, row, total, places) {
  if (!row.d.length || row.d.includes(null)) return null;
  const own = row.comma ?? 0;
  if (join(row.d) * 10n ** BigInt(places) !== BigInt(total) * 10n ** BigInt(own)) return null;
  const negative = sheet.op === 'sub' && sheet.nums.A < sheet.nums.B;
  return negative === row.minus ? { state: 'right', note: `Na folha, com todas as casas, fica ${sheet.result}: é o mesmo número.` } : null;
}

function checkColumns(sheet, page, cells) {
  const { A, B, pa } = sheet.nums;
  const row = readRow(page, cells, page.answer);
  if (!row.d.length) return { state: 'empty', where: 'Escreva o resultado embaixo do traço. Depois eu confiro.' };
  const [top, low] = A < B ? [B, A] : [A, B];
  const total = sheet.op === 'add' ? A + B : top - low;
  const i = firstOff(row.d, digits(total, pa + 1), pa);
  if (i === null) return checkMarks(sheet, page, row, pa);
  const alike = sameNumber(sheet, row, total, pa);
  if (alike) return alike;
  const c = page.last - i;
  const guesses = sheet.op === 'add' ? addGuesses(A, B, pa) : subGuesses(top, low, pa);
  const why = row.d.includes(null) ? [] : matching(guesses, join(row.d), BigInt(total));
  return wrong({ r: page.answer, c }, stepAt(sheet, 3, c - page.off), whereText(`casa ${placeName(i, pa)}`, i, row.d[i] ?? null, i >= digits(total, pa + 1).length), why);
}

const ORDER = ['primeira', 'segunda', 'terceira', 'quarta'];

function checkProduct(sheet, page, cells) {
  const { A, B, pa, pb } = sheet.nums;
  const total = A * B;
  const answer = readRow(page, cells, page.answer);
  const lines = Array.from({ length: page.lines }, (_, k) => ({ r: 3 + k, ...readRow(page, cells, 3 + k) })).filter((l) => l.d.some((x) => x !== null));
  const right = digits(total, pa + pb + 1);
  const off = answer.d.length ? firstOff(answer.d, right) : null;
  // Várias linhas: cada uma é o de cima vezes um algarismo. Linha de zeros pode ser escrita ou pulada, e a ordem é livre.
  // Cada linha escrita vale por uma só: em 12 × 11, "12" duas vezes não são as duas linhas.
  const expected = page.lines ? placeParts(B).reverse().map((p, k) => ({ y: p.units / 10 ** p.i, shift: p.i, value: BigInt(A * p.units), row: 3 + k })) : [];
  const value = (l) => join(l.d.map((x) => x ?? 0));
  const strange = lines.filter((l) => value(l) !== 0n);
  const missing = expected.filter((e) => {
    if (!e.value) return false; // zero vezes qualquer coisa: não há linha para cobrar
    const k = strange.findIndex((l) => value(l) === e.value);
    if (k >= 0) strange.splice(k, 1);
    return k < 0;
  });
  if (answer.d.length) {
    const good = off === null ? checkMarks(sheet, page, answer, pa + pb) : sameNumber(sheet, answer, total, pa + pb);
    if (good?.state === 'right' && strange.length) return { ...good, note: 'O resultado está certo, mas as linhas do meio não levam a ele: vale olhar de novo.' };
    if (good) return good;
  }

  // Uma linha só: ela é o resultado. Os zeros do fim do de baixo já estão nela.
  if (!page.lines) {
    if (!answer.d.length) return { state: 'empty', where: 'Escreva o resultado embaixo do traço. Depois eu confiro.' };
    const [{ i: zeros, units }] = placeParts(B).length ? placeParts(B) : [{ i: 0, units: 0 }];
    const y = units / 10 ** zeros;
    const full = !answer.d.includes(null);
    const why = full && total ? matching(lineGuesses(A, y).map(([w, list]) => [w, list.map((v) => v * 10n ** BigInt(zeros))]), join(answer.d), BigInt(total)) : [];
    if (full && zeros && join(answer.d) * 10n ** BigInt(zeros) === BigInt(total)) why.push(`${zeros > 1 ? 'os zeros' : 'o zero'} do fim de ${label(B)} não ${zeros > 1 ? 'desceram' : 'desceu'}`);
    return wrong({ r: page.answer, c: page.last - off }, stepAt(sheet, 3, page.last - off - page.off), whereText(nth(off), off, answer.d[off] ?? null, off >= right.length), why);
  }

  if (strange.length) {
    const l = strange[0];
    const line = `Olhe a ${ORDER[l.r - 3]} linha`;
    if (!missing.length) return wrong({ r: l.r, c: page.last }, sheet.steps.length - 1, `${line}: as outras já dão conta de todos os algarismos de baixo, então ela sobra.`);
    // A ordem das linhas é livre: antes de supor qual é esta, vejo se ela é uma das que faltam com um erro conhecido.
    const lineOf = (e) => join(l.d.slice(e.shift).map((x) => x ?? 0));
    const known = (e) => (l.d.slice(e.shift).includes(null) ? [] : matching(lineGuesses(A, e.y), lineOf(e), BigInt(A * e.y)));
    // Os algarismos da linha estão certos e só o lugar está errado? Então ela vale o certo vezes, ou dividido por, 10, 100…
    const strayed = (e) => [1, 2, 3].find((k) => value(l) * 10n ** BigInt(k) === e.value || value(l) === e.value * 10n ** BigInt(k));
    const e = missing.find((m) => strayed(m) || known(m).length) ?? missing.find((m) => m.row === l.r) ?? missing[0];
    const target = digits(String(e.value));
    const i = firstOff(l.d.map((x, k) => (k < e.shift ? x ?? 0 : x)), target);
    // "Não andou a casa" é a linha certa no lugar errado: aí os algarismos estão certos.
    const begin = e.shift ? `ele vale ${label(e.y * 10 ** e.shift)}, então ela começa ${e.shift === 1 ? 'uma casa' : `${e.shift} casas`} à esquerda` : 'ela começa embaixo das unidades';
    const still = value(l) * 10n ** BigInt(e.shift) === e.value;
    const stray = strayed(e) ? [`a linha do ${e.y} ${still ? 'não andou' : 'ficou no lugar errado'}: ${begin}`] : [];
    const first = Math.min(...sheet.cells.filter((x) => x.r === e.row && x.kind !== 'sign').map((x) => x.at));
    const intro = `${line}, a do ${label(A)} × ${e.y}. `;
    return wrong({ r: l.r, c: page.last - (i ?? 0) }, stray.length ? first : stepAt(sheet, e.row, page.last - (i ?? 0) - page.off), stray.length ? intro.trim() : whereText(nth(i ?? 0), i ?? 0, l.d[i ?? 0] ?? null, (i ?? 0) >= target.length, intro), [...stray, ...known(e)]);
  }
  if (lines.length && missing.length) {
    const e = missing[0];
    const k = Array.from({ length: page.lines }, (_, j) => 3 + j).find((r) => !lines.some((l) => l.r === r)) ?? 3;
    const more = `${lines.length === 1 ? 'A linha que você escreveu está certa' : 'As linhas que você escreveu estão certas'}. Falta a do ${e.y}.`;
    // Conferir no meio do caminho é bom hábito: não é erro.
    if (!answer.d.length) return { state: 'empty', where: more };
    return wrong({ r: k, c: page.last - e.shift }, stepAt(sheet, e.row, page.last - e.shift - page.off), more);
  }
  if (!answer.d.length) return { state: 'empty', where: lines.length ? 'As linhas estão certas. Agora some, embaixo do segundo traço.' : 'Escreva uma linha para cada algarismo de baixo e, no fim, some. Depois eu confiro.' };

  // Linhas certas (ou nenhuma) e soma errada.
  const rowOfSum = Math.max(...sheet.cells.filter((x) => x.kind === 'result').map((x) => x.r));
  const spot = { r: page.answer, c: page.last - off };
  const full = !answer.d.includes(null);
  if (lines.length) {
    const width = String(total).length;
    const columns = Array.from({ length: width }, (_, i) => expected.map((e) => digits(String(e.value), width)[i]));
    const why = full ? matching([[CARRY, everywhereOrOnce(width + 1, (f) => sumWith(columns, f))]], join(answer.d), BigInt(total)) : [];
    // O tropeço foi na soma das linhas, não na multiplicação.
    return { op: 'add', ...wrong(spot, stepAt(sheet, rowOfSum, spot.c - page.off), `As linhas estão certas; o desvio é na soma delas. ${whereText(nth(off), off, answer.d[off] ?? null, off >= right.length)}`, why) };
  }
  const flat = expected.reduce((sum, e) => sum + BigInt(A * e.y), 0n);
  const why = full ? matching([['as linhas não andaram uma casa para a esquerda', [flat]], ['você somou em vez de multiplicar', [BigInt(A + B)]], [`só entrou a linha do ${expected[0].y}`, [expected[0].value]]], join(answer.d), BigInt(total)) : [];
  return wrong(spot, stepAt(sheet, expected[0].row, page.last - expected[0].shift - page.off), `${whereText(nth(off), off, answer.d[off] ?? null, off >= right.length)} Escreva também as linhas do meio: com elas eu acho onde desviou.`, why);
}

/** Divisão: confiro o quociente. O rascunho embaixo do dividendo é livre, porque há mais de um jeito certo de montá-lo. */
function checkQuotient(sheet, page, cells) {
  const { A: D, B: d } = sheet.nums;
  const written = [];
  for (let c = page.first; c < page.cols; c++) {
    const x = cells.get(`${page.answer},${c}`);
    written.push(x?.ch ? { c, ch: x.ch, comma: Boolean(x.comma) } : { c, ch: null });
  }
  while (written.length && written.at(-1).ch === null) written.pop();
  while (written.length && written[0].ch === null) written.shift();
  if (!written.length) return { state: 'empty', where: 'Escreva o quociente embaixo do divisor. Depois eu confiro.' };
  // Zero na frente não muda o número: quem anota "não cabe" desde o começo está certo.
  // (Em 0,375 o primeiro zero faz parte do quociente: se só falta a vírgula, ele fica.)
  const raw = written.map((x) => x.ch).join('');
  if (raw !== sheet.result.replace(',', '')) while (written.length > 1 && written[0].ch === '0' && !written[0].comma) written.shift();

  const last = sheet.steps.length - 1;
  const gap = written.find((x) => x.ch === null);
  if (gap) return wrong({ r: 1, c: gap.c }, last, 'Há uma casa vazia no meio do quociente. Se o divisor não coube, ali entra um 0.');
  const text = written.map((x) => x.ch).join('');
  const comma = written.findIndex((x) => x.comma);
  const places = comma < 0 ? 0 : written.length - 1 - comma;
  const [whole, frac = ''] = sheet.result.split(',');
  const right = whole + frac;
  const exactly = BigInt(D) * 10n ** BigInt(places);
  const mine = BigInt(text);
  const cutOff = exactly / BigInt(d);
  const rounded = (exactly * 2n + BigInt(d)) / (BigInt(d) * 2n);
  const closes = mine * BigInt(d) === exactly;
  if (closes) return { state: 'right', note: sheet.rest === null ? '' : 'A conta fecha sem resto.' };
  const more = sheet.rest === null; // a pessoa pediu para continuar depois da vírgula
  if (!more && mine === cutOff) return { state: 'right', note: places ? 'Você foi além do resto, e está certo.' : `Sobra ${sheet.rest}, que é menor que ${label(d)}.` };
  if (more && mine === cutOff) {
    if (sheet.exact || !places) return { ...wrong({ r: 1, c: written.at(-1).c + 1 }, stepAt(sheet, 1, sheet.key + 1 + text.length), 'Certo até aqui, mas ainda sobra resto. Continue: ponha a vírgula, se faltar, e desça um zero.'), partial: true };
    return { state: 'right', note: `Ainda sobra resto: ${placesText(places)}, é isso.` };
  }
  if (more && places && !sheet.exact && mine === rounded) return { state: 'right', note: 'Você arredondou a última casa, e está certo.' };

  if (text === right || (right.startsWith(text) && (comma < 0 ? text.length > whole.length : comma + 1 !== whole.length))) return wrong({ r: 1, c: written[Math.max(0, comma)].c }, commaStep(sheet), comma < 0 ? 'Os algarismos estão certos. Falta a vírgula: ela entra quando os algarismos do dividendo acabam.' : 'Os algarismos estão certos, mas a vírgula não é aí. Ela entra quando os algarismos do dividendo acabam.');

  let t = 0;
  while (t < text.length && t < right.length && text[t] === right[t]) t++;
  const spot = { r: 1, c: written[Math.min(t, written.length - 1)].c };
  const step = stepAt(sheet, 1, sheet.key + 1 + Math.min(t, right.length - 1));
  const upTo = t ? `O quociente está certo até o ${t}º algarismo. ` : '';
  // Faltou zero: tirar zeros do quociente certo dá exatamente o que está escrito.
  const plain = text.replace(/0+$/, '');
  const noZero = [right.replace(/0/g, ''), ...[...right].map((ch, k) => (ch === '0' && k ? right.slice(0, k) + right.slice(k + 1) : null))].filter(Boolean);
  const lost = right.slice(1).includes('0') && noZero.some((q) => q === text || q === plain) ? ['faltou um 0 no quociente: quando você desce um algarismo e o divisor não cabe, entra um 0 antes de descer o próximo'] : [];
  if (t >= right.length) return wrong(spot, last, `${upTo}Depois dele há um algarismo a mais.`);
  if (t >= text.length) return wrong({ r: 1, c: written.at(-1).c + 1 }, step, `${upTo}Falta continuar: ainda há algarismo para descer.`, lost);
  // Aqui o motivo é conta, não palpite: ou o divisor ainda cabia, ou o produto passa.
  const line = String(D) + '0'.repeat(frac.length);
  const cur = BigInt(line.slice(0, line.length - right.length + t + 1)) - BigInt(d) * 10n * BigInt(right.slice(0, t) || '0');
  const u = BigInt(text[t]);
  const check = u < BigInt(right[t]) ? `Com ${u}, sobrariam ${label(Number(cur - u * BigInt(d)))}, e ${label(d)} ainda cabe aí.` : `${u} × ${label(d)} = ${label(Number(u) * d)}, que passa de ${label(Number(cur))}.`;
  return wrong(spot, step, `${upTo}${t ? 'No seguinte' : 'No primeiro algarismo'} você escreveu ${u}. ${lost.length ? '' : check}`.trim(), lost);
}
const placesText = (n) => (n === 1 ? 'com uma casa' : `com ${n} casas`);

/**
 * Confere o que foi escrito. `cells` é um Map de "linha,coluna" para { ch, comma }.
 * Devolve { state: 'empty' | 'right' | 'wrong', where?, why?, at?, step?, note? }. `step` é o passo da folha que trata do lugar.
 */
export function diagnose(sheet, page, cells) {
  const v = { div: checkQuotient, mul: checkProduct }[sheet.op]?.(sheet, page, cells) ?? checkColumns(sheet, page, cells);
  return v.state === 'wrong' ? { ...v, skill: skillFor(v.why, v.op ?? sheet.op) } : v;
}
