// Motor das contas no papel: monta a folha inteira de uma conta e diz em que passo cada algarismo aparece.
// A tela só desenha até o passo atual. Assim o mesmo motor serve para ver, para prever e para fazer de cabeça,
// e o teste pode ler a folha pronta e conferir se o que está escrito é mesmo a conta certa.
//
// Uma folha: { op, a, b, result, cols, cells, rules, steps }.
//   cells: { r, c, ch, at, until?, kind, commaAt? }  algarismo na linha r, coluna c, visível a partir do passo `at`
//   rules: { r, from, to, at }                        traço embaixo da linha r
//   steps: { say, ask?: { q, blind, answer }, focus?, part?, free? } o que se diz e, quando dá para prever, a pergunta de antes.
//          `free` marca a pergunta que não é uma conta (descer um algarismo, tirar um número dele mesmo).
//          `part` é o pedaço da conta de que o passo trata (posições dos algarismos), para a figura acender junto.
//          `blind` é a mesma pergunta sem os números do caminho: com o papel escondido, eles têm de estar na cabeça
//
// Tudo é feito com inteiros: a vírgula é tirada no começo e recolocada no fim, como no papel.

export const OPS = { add: '+', sub: '−', mul: '×', div: '÷' };

const MAX_DIGITS = 6;
const MAX_PLACES = 2;
/** Casas depois da vírgula numa divisão que não fecha. */
export const DIV_PLACES = 3;

/**
 * Lê um número como as pessoas escrevem aqui: "1.234,5", "1234,5" ou "12.5".
 * Devolve { units, places } (12,5 vira 125 com uma casa) ou { error } com o que fazer.
 */
export function parseNumber(text) {
  let s = String(text ?? '').trim().replace(/\s/g, '');
  if (!s) return { error: 'Digite os dois números.' };
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  if (/^-/.test(s)) return { error: 'Aqui as contas são com números positivos.' };
  const m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) return { error: `Não entendi “${text}”. Use só algarismos e vírgula.` };
  const whole = m[1].replace(/^0+(?=\d)/, '');
  const frac = (m[2] || '').replace(/0+$/, '');
  if (whole.length > MAX_DIGITS) return { error: `Use até ${MAX_DIGITS} algarismos: a conta precisa caber na folha.` };
  if (frac.length > MAX_PLACES) return { error: `Use até ${MAX_PLACES} casas depois da vírgula.` };
  return { units: Number(whole + frac), places: frac.length };
}

const digitsOf = (n, places = 0) => String(n).padStart(places + 1, '0').split('').map(Number);

/** 1234 com duas casas vira "12,34". */
export function format(units, places = 0) {
  const s = String(Math.abs(units)).padStart(places + 1, '0');
  const cut = s.length - places;
  return `${units < 0 ? '−' : ''}${s.slice(0, cut)}${places ? `,${s.slice(cut)}` : ''}`;
}

class Sheet {
  constructor(op) {
    Object.assign(this, { op, cells: [], rules: [], steps: [] });
  }

  get now() {
    return this.steps.length - 1;
  }

  step(say, { ask = null, focus = null, part = null, free = false } = {}) {
    this.steps.push({ say, ask, focus, part, free });
  }

  put(r, c, ch, kind = 'work', extra = {}) {
    const cell = { r, c, ch: String(ch), at: this.now, kind, ...extra };
    this.cells.push(cell);
    return cell;
  }

  /** Escreve um número inteiro terminando na coluna `end`; a vírgula fica depois da casa das unidades. */
  number(r, end, n, kind, places = 0) {
    const ds = digitsOf(n, places);
    return ds.map((d, i) => this.put(r, end - ds.length + 1 + i, d, kind, places && i === ds.length - 1 - places ? { commaAt: this.now } : {}));
  }

  rule(r, from, to) {
    this.rules.push({ r, from, to, at: this.now });
  }

  done(result, extra = {}) {
    // O sinal de menos de uma subtração pode cair antes da primeira coluna: a folha inteira anda para o lado.
    const off = Math.max(0, -Math.min(...this.cells.map((x) => x.c)));
    if (off) {
      for (const x of this.cells) x.c += off;
      for (const x of this.rules) (x.from += off), (x.to += off);
      for (const { focus } of this.steps) if (focus) for (const k of ['c', 'from', 'to']) if (focus[k] !== undefined) focus[k] += off;
      if (extra.key !== undefined) extra.key += off;
    }
    const cols = Math.max(...this.cells.map((x) => x.c), ...this.rules.map((x) => x.to)) + 1;
    const rows = Math.max(...this.cells.map((x) => x.r)) + 1;
    return { op: this.op, cells: this.cells, rules: this.rules, steps: this.steps, cols, rows, result, ...extra };
  }
}

const nth = (i, mark = 'ª') => `${i + 1}${mark}`;
const times = (n) => (n === 1 ? '1 vez' : `${n} vezes`);

function addition(A, B, places) {
  const s = new Sheet('add');
  const da = digitsOf(A, places);
  const db = digitsOf(B, places);
  const n = Math.max(da.length, db.length);
  s.step(places ? 'Um embaixo do outro, vírgula embaixo de vírgula. Começo pela direita.' : 'Um embaixo do outro, unidade embaixo de unidade. Começo pela direita.');
  s.number(1, n, A, 'given', places);
  s.number(2, n, B, 'given', places);
  s.put(2, 0, '+', 'sign');
  s.rule(2, 0, n);
  let carry = 0;
  for (let i = 0; i < n; i++) {
    const c = n - i;
    const terms = [da.at(-1 - i), db.at(-1 - i), carry || undefined].filter((x) => x !== undefined);
    const sum = terms.reduce((x, y) => x + y, 0);
    const next = Math.floor(sum / 10);
    const last = i === n - 1;
    const expr = terms.join(' + ');
    s.step(
      terms.length === 1 ? `Só há o ${sum} nesta coluna: desce.` : `${expr} = ${sum}. ${next && !last ? `Escrevo ${sum % 10} e vai ${next} para a próxima coluna.` : `Escrevo ${sum}.`}`,
      { ask: terms.length > 1 ? { q: `${expr} = ?`, blind: `${nth(i)} coluna, da direita: quanto dá, contando o que tiver vindo?`, answer: sum } : null, focus: { c }, part: { i } }
    );
    s.put(3, c, sum % 10, 'result', places && i === places ? { commaAt: s.now } : {});
    if (next) s.put(last ? 3 : 0, c - 1, next, last ? 'result' : 'carry');
    carry = next;
  }
  const result = format(A + B, places);
  s.step(`Pronto: ${result}.`);
  return s.done(result);
}

function subtraction(A, B, places) {
  const s = new Sheet('sub');
  const flip = A < B;
  const [top, low] = flip ? [B, A] : [A, B];
  const dt = digitsOf(top, places);
  const dl = digitsOf(low, places);
  const n = dt.length;
  const size = digitsOf(top - low, places).length; // zero à esquerda não se escreve
  s.step(flip ? 'O segundo é maior: faço ao contrário e, no fim, ponho o sinal de menos.' : `O maior em cima, ${places ? 'vírgula embaixo de vírgula' : 'unidade embaixo de unidade'}. Começo pela direita.`);
  s.number(1, n, top, 'given', places);
  s.number(2, n, low, 'given', places);
  s.put(2, 0, '−', 'sign');
  s.rule(2, 0, n);
  let borrow = 0;
  for (let i = 0; i < n; i++) {
    const c = n - i;
    const x = dt.at(-1 - i);
    const y = dl.at(-1 - i);
    let have = x - borrow;
    const lend = have < (y ?? 0);
    const start = borrow ? `O ${x} tinha emprestado 1${have >= 0 ? ` e ficou ${have}` : ''}. ` : '';
    if (lend) have += 10;
    const diff = have - (y ?? 0);
    const writes = i < size;
    const tail = writes ? `Escrevo ${diff}.` : 'Dá 0, e zero à esquerda não se escreve.';
    s.step(
      y === undefined
        ? `${start}${lend ? `Peço 1 emprestado ao vizinho: fica ${have}. ` : ''}${writes ? `Desce o ${diff}.` : 'Não sobra nada para escrever.'}`
        : `${start}${lend ? `Para tirar ${y}, peço 1 emprestado ao vizinho: fica ${have}. ` : ''}${have} − ${y} = ${diff}. ${tail}`,
      { ask: y === undefined ? null : { q: `${have} − ${y} = ?${lend ? ' (já com o emprestado)' : ''}`, blind: `${nth(i)} coluna, da direita: quanto fica?`, answer: diff }, focus: { c }, part: { i } }
    );
    if (lend || borrow) s.put(0, c, have, 'carry');
    if (writes) s.put(3, c, diff, 'result', places && i === places ? { commaAt: s.now } : {});
    borrow = lend ? 1 : 0;
  }
  const result = format(A - B, places);
  s.step(flip ? `Ponho o sinal de menos: ${result}.` : `Pronto: ${result}.`);
  if (flip) s.put(3, n - size, '−', 'result');
  return s.done(result);
}

function multiplication(A, B, pa, pb) {
  const s = new Sheet('mul');
  const da = digitsOf(A);
  const db = digitsOf(B);
  const places = pa + pb;
  const n = Math.max(da.length + db.length, places + 1, digitsOf(A, pa).length, digitsOf(B, pb).length);
  s.step(`${places ? 'Por enquanto esqueço a vírgula. ' : ''}Multiplico o de cima por cada algarismo do de baixo, da direita para a esquerda.`);
  s.number(1, n, A, 'given', pa);
  s.number(2, n, B, 'given', pb);
  s.put(2, 0, '×', 'sign');
  s.rule(2, 0, n);

  const total = A * B;
  const single = db.filter((d) => d).length <= 1; // uma linha só: ela já é o resultado
  let row = 3;
  let pending = 0; // zeros do fim do de baixo, que descem na primeira linha escrita
  if (total === 0) {
    s.step('Qualquer número vezes zero é zero.', { ask: { q: `${A} × ${B} = ?`, blind: 'Quanto dá?', answer: 0 } });
    s.put(3, n, 0, 'result');
  } else {
    for (let j = 0; j < db.length; j++) {
      const y = db.at(-1 - j);
      const end = n - j;
      if (y === 0) {
        s.step(row === 3 ? 'Vezes 0 dá zero: ele só desce, e a conta começa uma casa à esquerda.' : 'Vezes 0 dá uma linha de zeros: pulo e ando uma casa para a esquerda.', { focus: { c: end, r: 2 } });
        if (row === 3) {
          s.put(3, end, 0, single ? 'result' : 'work');
          pending++;
        }
        continue;
      }
      const carries = [];
      let carry = 0;
      for (let i = 0; i < da.length; i++) {
        const x = da.at(-1 - i);
        const p = x * y + carry;
        const last = i === da.length - 1;
        const next = Math.floor(p / 10);
        const expr = `${y} × ${x}${carry ? ` + ${carry}` : ''}`;
        s.step(`${expr} = ${p}. ${next && !last ? `Escrevo ${p % 10} e vai ${next}.` : `Escrevo ${p}.`}`, { ask: { q: `${expr} = ?`, blind: `${y} vezes o ${nth(i, 'º')} algarismo de cima, da direita, contando o que tiver vindo: quanto dá?`, answer: p }, focus: { c: n - i, r: 1, with: { r: 2, c: end } }, part: { i, j, carry } });
        s.put(row, end - i, p % 10, single ? 'result' : 'work');
        if (next && last) s.put(row, end - i - 1, next, single ? 'result' : 'work');
        if (next && !last) carries.push(s.put(0, n - i - 1, next, 'carry'));
        carry = next;
      }
      // O "vai um" de uma linha atrapalha a seguinte: no papel a gente risca, aqui ele some.
      for (const cell of carries) cell.until = s.steps.length;
      row++;
    }
    if (!single) {
      s.step('Agora somo as linhas, coluna por coluna.');
      s.rule(row - 1, 0, n);
      const lines = s.cells.filter((x) => x.r >= 3 && x.r < row);
      const size = String(total).length;
      let up = 0;
      for (let i = 0; i < size; i++) {
        const c = n - i;
        const terms = [...lines.filter((x) => x.c === c).map((x) => Number(x.ch)), ...(up ? [up] : [])];
        const sum = terms.reduce((x, y) => x + y, 0);
        const next = Math.floor(sum / 10);
        const last = i === size - 1;
        s.step(terms.length === 1 ? `Só há o ${sum}: desce.` : `${terms.join(' + ')} = ${sum}. ${next && !last ? `Escrevo ${sum % 10} e vai ${next}.` : `Escrevo ${sum}.`}`, { ask: terms.length > 1 ? { q: `${terms.join(' + ')} = ?`, blind: `Somando as linhas, ${nth(i)} coluna da direita: quanto dá?`, answer: sum } : null, focus: { c, min: 3 } });
        s.put(row, c, sum % 10, 'result');
        up = next;
      }
    }
  }
  const result = format(total, places);
  if (places) {
    const line = s.cells.filter((x) => x.kind === 'result');
    const r = Math.max(...line.map((x) => x.r));
    s.step(`Conto as casas depois da vírgula nos dois números: ${places}. O resultado tem ${places === 1 ? 'a mesma' : `as mesmas ${places}`}: ${result}.`);
    for (let c = n - places; c <= n; c++) if (!line.some((x) => x.r === r && x.c === c)) line.push(s.put(r, c, 0, 'result'));
    line.find((x) => x.r === r && x.c === n - places).commaAt = s.now;
  } else s.step(`Pronto: ${result}.`);
  return s.done(result, { pending });
}

/**
 * Divisão na chave. `decimals` diz se continua depois da vírgula ou para no resto.
 * O que "desce" fica escrito na folha, ao lado do resto: é o número que se vai dividir em seguida.
 */
function division(D, d, decimals, scaled) {
  const s = new Sheet('div');
  const dd = digitsOf(D);
  let lead = 0; // zeros que o dividendo precisa ganhar para o divisor caber
  if (decimals && D) while (D * 10 ** lead < d) lead++;
  const key = dd.length + lead; // coluna do traço da chave
  const limit = decimals ? Math.max(DIV_PLACES, lead + 1) : 0;
  const q = [];
  let commaAfter = null;

  s.step(`${scaled ? `Multiplico os dois por ${scaled} para tirar a vírgula: o resultado não muda. ` : ''}Quero saber quantas vezes ${d} cabe em ${D}.`);
  s.number(0, dd.length - 1, D, 'given');
  s.number(0, key + String(d).length, d, 'given');
  const addQ = (digit) => q.push(s.put(1, key + 1 + q.length, digit, 'result'));
  const addComma = () => {
    commaAfter = q.length;
    q.at(-1).commaAt = s.now;
  };
  const text = () => (commaAfter === null ? q.map((x) => x.ch).join('') : `${q.slice(0, commaAfter).map((x) => x.ch).join('')},${q.slice(commaAfter).map((x) => x.ch).join('')}`);
  const placesNow = () => (commaAfter === null ? 0 : q.length - commaAfter);
  const finish = (rest) => {
    const result = text();
    if (!rest) s.step(`Resto zero: a conta fechou. ${D} ÷ ${d} = ${result}.${commaAfter === null ? ` Prova: ${result} × ${d} = ${D}.` : ''}`);
    else if (!decimals) s.step(`Sobrou ${rest}, que é menor que ${d}: esse é o resto. Prova: ${result} × ${d} + ${rest} = ${D}.`);
    else s.step(`Parei com ${placesNow()} casas. Ainda sobra resto, então ${result} é aproximado.`);
    return s.done(result, { key, exact: !rest, rest: decimals ? null : rest });
  };

  let row = 0;
  let col = dd.length - 1;
  let cur = D;
  if (D < d && !lead) {
    // Dividendo zero, ou menor que o divisor numa divisão que para no resto.
    s.step(D ? `${D} é menor que ${d}: não cabe nem uma vez. O quociente é 0.` : 'Zero dividido por qualquer número é zero.', { ask: { q: `Quantas vezes ${d} cabe em ${D}?`, blind: `Quantas vezes ${d} cabe em ${D}?`, answer: 0 }, free: true });
    addQ(0);
    return finish(D);
  }
  if (lead) {
    s.step(`${D} é menor que ${d}: não cabe nem uma vez. Escrevo 0 e a vírgula no quociente.`, { ask: { q: `Quantas vezes ${d} cabe em ${D}?`, blind: `Quantas vezes ${d} cabe em ${D}?`, answer: 0 }, focus: { r: 0, from: 0, to: col }, free: true });
    addQ(0);
    addComma();
    for (let z = 1; z <= lead; z++) {
      col++;
      cur *= 10;
      s.step(cur < d ? `Acrescento um zero: ${cur}. Ainda não cabe: mais um 0 no quociente.` : `Acrescento um zero: ${cur}. Agora cabe.`, { focus: { r: 0, from: 0, to: col } });
      s.put(0, col, 0, 'bring');
      if (cur < d) addQ(0);
    }
  } else {
    col = 0;
    cur = dd[0];
    while (cur < d) cur = cur * 10 + dd[++col];
    s.step(col ? `Pego os primeiros algarismos até ${d} caber: ${cur}.` : `Começo pelo ${cur}, que já dá para dividir por ${d}.`, { focus: { r: 0, from: 0, to: col } });
  }

  for (;;) {
    const from = col - String(cur).length + 1;
    const k = Math.floor(cur / d);
    s.step(`${d} cabe ${times(k)} em ${cur}, porque ${k} × ${d} = ${k * d}${k < 9 ? ` e ${k + 1} × ${d} = ${(k + 1) * d} já passa` : ''}.`, { ask: { q: `Quantas vezes ${d} cabe em ${cur}?`, blind: `Quantas vezes ${d} cabe no número de agora?`, answer: k }, focus: { r: row, from, to: col }, part: { t: q.length } });
    addQ(k);
    const rest = cur - k * d;
    s.step(`Tiro ${k * d} de ${cur}: sobra ${rest}.`, { ask: { q: `${cur} − ${k * d} = ?`, blind: 'Quanto sobra?', answer: rest }, focus: { r: row, from, to: col }, part: { t: q.length - 1 }, free: !rest });
    const taken = s.number(row + 1, col, k * d, 'taken');
    s.put(row + 1, taken[0].c - 1, '−', 'sign');
    s.rule(row + 1, Math.min(from, taken[0].c), col);
    row += 2;
    s.number(row, col, rest, 'work');
    cur = rest;

    // Desce algarismo até o divisor caber de novo, escrevendo 0 no quociente cada vez que não cabe.
    for (;;) {
      const digit = col < dd.length - 1 ? dd[col + 1] : null;
      if (digit === null && (!cur || !decimals || placesNow() >= limit)) return finish(cur);
      col++;
      const before = cur;
      cur = cur * 10 + (digit ?? 0);
      const how = digit === null ? `${commaAfter === null ? 'Acabaram os algarismos: ponho a vírgula no quociente e desço um zero' : 'Desço mais um zero'}: ${cur}.` : `Desço o ${digit}: ${cur}.`;
      s.step(cur < d ? `${how} ${d} não cabe em ${cur}: escrevo 0 no quociente.` : how, { ask: { q: `${digit === null ? 'Desce um zero' : `Desce o ${digit}`} ao lado do ${before}. Que número fica?`, blind: `${digit === null ? 'Desce um zero' : 'Desce o próximo algarismo'}: que número fica?`, answer: cur }, focus: { r: row, from: Math.max(0, col - String(cur).length + 1), to: col }, free: true });
      s.put(row, col, digit ?? 0, 'bring');
      if (digit === null && commaAfter === null) addComma();
      if (cur >= d) break;
      addQ(0);
    }
  }
}

/** Monta a folha de uma conta a partir do que a pessoa digitou. Devolve { error } quando não dá para fazer. */
export function build(op, aText, bText, { decimals = true } = {}) {
  if (!Object.hasOwn(OPS, op)) return { error: 'Escolha uma das quatro contas.' };
  const a = parseNumber(aText);
  const b = parseNumber(bText);
  if (a.error || b.error) return { error: a.error || b.error };
  const places = Math.max(a.places, b.places);
  const A = a.units * 10 ** (places - a.places);
  const B = b.units * 10 ** (places - b.places);
  const show = { a: format(a.units, a.places), b: format(b.units, b.places) };
  // Os números já sem vírgula, para quem desenha a conta não precisar ler texto.
  const nums = op === 'mul' ? { A: a.units, B: b.units, pa: a.places, pb: b.places } : { A, B, pa: places, pb: places };
  if (op === 'add') return { ...addition(A, B, places), ...show, nums };
  if (op === 'sub') return { ...subtraction(A, B, places), ...show, nums };
  if (op === 'mul') {
    if (String(b.units).length > 4) return { error: 'Na multiplicação, o de baixo pode ter até 4 algarismos. Troque a ordem: o resultado é o mesmo.' };
    return { ...multiplication(a.units, b.units, a.places, b.places), ...show, nums };
  }
  if (!B) return { error: `Não existe divisão por zero: nenhum número vezes 0 dá ${show.a}.` };
  return { ...division(A, B, decimals, places ? 10 ** places : 0), ...show, nums };
}

/** Os algarismos à vista num passo. */
export const visibleCells = (sheet, step) => sheet.cells.filter((x) => x.at <= step && (x.until === undefined || step < x.until));
