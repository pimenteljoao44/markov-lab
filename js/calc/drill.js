// Treino diário de conta e lógica: gera as perguntas, corrige e ajusta o nível.
// Tudo é função pura com o sorteio injetado, para o teste poder conferir milhares de perguntas.
//
// Uma pergunta: { kind, prompt, answer, options?, how, paper? }.
//   answer   número (inteiro) ou, com `options`, o índice da certa
//   how      o caminho de cabeça: é o que se treina, mais do que o resultado
//   paper    a mesma conta para abrir na folha, quando a pessoa quer ver por quê

export const MAX_LEVEL = 5;
/** Uma sessão: três contas, uma de lógica e uma de código. Curta de propósito: cabe antes de qualquer outra coisa. */
export const SET = ['conta', 'conta', 'conta', 'logica', 'codigo'];

const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, a, b) => a + Math.floor(rand() * (b - a + 1));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.').replace('-', '−');

// ── o caminho de cabeça

/** Somar: completa a dezena mais próxima quando falta pouco; senão, soma as dezenas e depois as unidades. */
export function howAdd(a, b) {
  const unit = b % 10;
  if (unit >= 7) return `${fmt(a)} + ${fmt(b + 10 - unit)} = ${fmt(a + b + 10 - unit)}, menos ${10 - unit} que pus a mais: ${fmt(a + b)}.`;
  if (unit && b > 10) return `${fmt(a)} + ${fmt(b - unit)} = ${fmt(a + b - unit)}, mais ${unit}: ${fmt(a + b)}.`;
  return `${fmt(a)} + ${fmt(b)} = ${fmt(a + b)}.`;
}

export function howSub(a, b) {
  const unit = b % 10;
  if (unit >= 7) return `${fmt(a)} − ${fmt(b + 10 - unit)} = ${fmt(a - b - 10 + unit)}, mais ${10 - unit} que tirei a mais: ${fmt(a - b)}.`;
  if (unit && b > 10) return `${fmt(a)} − ${fmt(b - unit)} = ${fmt(a - b + unit)}, menos ${unit}: ${fmt(a - b)}.`;
  return `${fmt(a)} − ${fmt(b)} = ${fmt(a - b)}.`;
}

/** Multiplicar: quebra um dos números em dezenas e unidades, faz as duas partes e soma. */
export function howMul(a, b) {
  const [big, small] = a >= b ? [a, b] : [b, a];
  // Tabuada: apoiar no vizinho que se sabe de cor. Repetir "7 × 8 = 56" não ensina caminho nenhum.
  if (big === 9) return `10 × ${small} = ${10 * small}, menos ${small}: ${9 * small}.`;
  if (big < 10 && small > 1) return `${big} × ${small - 1} = ${big * (small - 1)}, mais ${big}: ${big * small}.`;
  const parts = String(big).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter(Boolean);
  if (parts.length < 2) return `${fmt(big)} × ${fmt(small)} = ${fmt(big * small)}.`;
  return `Quebro o ${fmt(big)}: ${parts.map((p) => `${fmt(p)} × ${fmt(small)} = ${fmt(p * small)}`).join('; ')}. Somando: ${fmt(big * small)}.`;
}

/** Dividir: quebra o dividendo em pedaços redondos que o divisor conhece. Só para divisão exata. */
export function howDiv(a, b) {
  const parts = String(a / b).split('').map((d, i, all) => Number(d) * 10 ** (all.length - 1 - i)).filter(Boolean);
  if (parts.length < 2) return `${fmt(b)} × ${fmt(a / b)} = ${fmt(a)}, então dá ${fmt(a / b)}.`;
  return `Quebro o ${fmt(a)}: ${parts.map((p) => `${fmt(p * b)} ÷ ${fmt(b)} = ${fmt(p)}`).join('; ')}. Somando: ${fmt(a / b)}.`;
}

const PERCENT = {
  5: (n) => `10% é ${fmt(n / 10)}; a metade disso é ${fmt(n / 20)}.`,
  10: (n) => `10% é o número dividido por 10: ${fmt(n / 10)}.`,
  15: (n) => `10% é ${fmt(n / 10)} e 5% é a metade, ${fmt(n / 20)}. Juntos: ${fmt((n * 15) / 100)}.`,
  20: (n) => `10% é ${fmt(n / 10)}; o dobro é ${fmt(n / 5)}.`,
  25: (n) => `25% é um quarto: metade é ${fmt(n / 2)}, metade de novo é ${fmt(n / 4)}.`,
  30: (n) => `10% é ${fmt(n / 10)}; três vezes isso é ${fmt((n * 30) / 100)}.`,
  50: (n) => `50% é a metade: ${fmt(n / 2)}.`,
};

// ── contas

const add = (a, b, prompt = `${fmt(a)} + ${fmt(b)}`) => ({ prompt, answer: a + b, how: howAdd(a, b), paper: ['add', a, b] });
const sub = (a, b, prompt = `${fmt(a)} − ${fmt(b)}`) => ({ prompt, answer: a - b, how: howSub(a, b), paper: ['sub', a, b] });
const mul = (a, b, prompt = `${fmt(a)} × ${fmt(b)}`) => ({ prompt, answer: a * b, how: howMul(a, b), paper: ['mul', Math.max(a, b), Math.min(a, b)] });
const div = (a, b, prompt = `${fmt(a)} ÷ ${fmt(b)}`) => ({ prompt, answer: a / b, how: howDiv(a, b), paper: ['div', a, b] });
const percent = (p, n, prompt = `${p}% de ${fmt(n)}`) => ({ prompt, answer: (n * p) / 100, how: PERCENT[p](n) });

/** Ordem de grandeza: escolher entre respostas dez vezes diferentes, como quem confere um número numa reunião. */
function estimate(rand) {
  const a = between(rand, 21, 98);
  const b = between(rand, 11, 98) * 100 + between(rand, 1, 99);
  const [ra, rb] = [Math.round(a / 10) * 10, Math.round(b / 1000) * 1000 || 1000];
  const near = ra * rb;
  // A certa cai em qualquer posição: se fosse sempre a do meio, em dois dias ninguém mais precisaria estimar.
  const answer = Math.floor(rand() * 3);
  const options = [0, 1, 2].map((i) => `cerca de ${fmt(near * 10 ** (i - answer))}`);
  return { prompt: `Sem fazer a conta exata: ${fmt(a)} pedidos por dia, cada um de R$ ${fmt(b)}. Quanto dá por dia?`, options, answer, how: `Arredondo: ${fmt(ra)} × ${fmt(rb)} = ${fmt(near)}. O exato é ${fmt(a * b)}, da mesma ordem.` };
}

const CONTA = {
  1: [(r) => add(between(r, 12, 89), between(r, 11, 49)), (r) => { const b = between(r, 11, 48); return sub(b + between(r, 11, 49), b); }, (r) => mul(between(r, 3, 9), between(r, 3, 9))],
  2: [(r) => mul(between(r, 12, 49), between(r, 3, 9)), (r) => { const b = between(r, 3, 9); return div(b * between(r, 12, 60), b); }, (r) => add(between(r, 120, 780), between(r, 15, 98)),
    (r) => { const n = between(r, 12, 45); const h = between(r, 3, 8); return mul(n, h, `Um robô lança ${n} notas por hora. Quantas em ${h} horas?`); }],
  3: [(r) => percent(pick(r, [5, 10, 20, 25, 50]), between(r, 3, 45) * 20), (r) => { const b = between(r, 120, 480); return sub(b + between(r, 105, 510), b); }, (r) => mul(between(r, 13, 89), pick(r, [11, 12, 15])),
    (r) => { const n = between(r, 4, 9); const q = between(r, 21, 95); return div(n * q, n, `${fmt(n * q)} chamados divididos por igual entre ${n} pessoas. Quantos para cada uma?`); }],
  4: [(r) => mul(between(r, 21, 79), between(r, 13, 39)), (r) => { const b = between(r, 12, 25); return div(b * between(r, 21, 85), b); },
    (r) => { const p = pick(r, [5, 10, 15, 20, 25, 30]); const n = between(r, 4, 40) * 20; const x = percent(p, n); return { prompt: `Um item de R$ ${fmt(n)} tem ${p}% de desconto. Por quanto sai?`, answer: n - x.answer, how: `${x.how} Tirando de ${fmt(n)}: ${fmt(n - x.answer)}.` }; },
    (r) => { const h = between(r, 2, 6); const m = between(r, 2, 11) * 5; return { prompt: `Uma rotina leva ${h} h ${m} min. Quantos minutos são?`, answer: h * 60 + m, how: `${h} × 60 = ${h * 60}, mais ${m}: ${h * 60 + m}.` }; }],
  5: [estimate, (r) => mul(between(r, 31, 98), between(r, 23, 89)), (r) => { const b = between(r, 14, 48); return div(b * between(r, 105, 420), b); },
    (r) => { const n = between(r, 2, 12) * 1000; const p = pick(r, [5, 10, 15, 20, 25]); const x = percent(p, n); return { prompt: `A equipe trata ${fmt(n)} documentos por mês e a automação resolve ${p}% deles. Quantos sobram para as pessoas?`, answer: n - x.answer, how: `${x.how} Sobram ${fmt(n)} − ${fmt(x.answer)} = ${fmt(n - x.answer)}.` }; }],
};

// ── lógica: a regra é de trabalho, a resposta sai da tabela-verdade

const YES = ['Sim', 'Não'];
const FACTS = [
  ['o crédito está aprovado', 'o crédito não está aprovado'],
  ['há estoque', 'não há estoque'],
  ['o diretor autorizou', 'o diretor não autorizou'],
];
const state = (values) => values.map((v, i) => FACTS[i][v ? 0 : 1]).join('; ');
const asYes = (v) => (v ? 0 : 1);
const cap = (s) => s[0].toUpperCase() + s.slice(1);

const LOGICA = {
  1: (r) => {
    const [a, b] = [r() < 0.5, r() < 0.5];
    const or = r() < 0.5;
    const v = or ? a || b : a && b;
    return { prompt: `O pedido só sai se o crédito está aprovado ${or ? 'OU' : 'E'} há estoque. Agora: ${state([a, b])}. Ele sai?`, options: YES, answer: asYes(v), how: or ? `No OU basta um dos dois. ${a || b ? 'Há pelo menos um: sai.' : 'Não há nenhum: não sai.'}` : `No E precisam os dois. ${v ? 'Os dois estão aí: sai.' : 'Falta pelo menos um: não sai.'}` };
  },
  2: (r) => {
    const [a, b] = [r() < 0.5, r() < 0.5];
    const v = a && !b;
    return { prompt: `O sistema avisa o comprador se o crédito está aprovado E NÃO há estoque. Agora: ${state([a, b])}. Ele avisa?`, options: YES, answer: asYes(v), how: `Troco o NÃO primeiro: “não há estoque” é ${b ? 'falso' : 'verdadeiro'}. Crédito aprovado é ${a ? 'verdadeiro' : 'falso'}. Com E, ${v ? 'os dois valem: avisa.' : 'basta um falhar: não avisa.'}` };
  },
  3: (r) => {
    const [a, b, c] = [r() < 0.6, r() < 0.5, r() < 0.5];
    const outer = r() < 0.5;
    const v = outer ? (a && b) || c : a && (b || c);
    const rule = outer ? '(o crédito está aprovado E há estoque) OU o diretor autorizou' : 'o crédito está aprovado E (há estoque OU o diretor autorizou)';
    const inner = outer ? a && b : b || c;
    return { prompt: `O pedido sai se ${rule}. Agora: ${state([a, b, c])}. Ele sai?`, options: YES, answer: asYes(v), how: `Primeiro o parêntese: ${inner ? 'verdadeiro' : 'falso'}. Depois ${outer ? `OU com “o diretor autorizou”, que é ${c ? 'verdadeiro' : 'falso'}` : `E com “o crédito está aprovado”, que é ${a ? 'verdadeiro' : 'falso'}`}: ${v ? 'sai' : 'não sai'}.` };
  },
  4: (r) => {
    const and = r() < 0.5;
    const right = and ? 'não há crédito aprovado OU não há estoque' : 'não há crédito aprovado E não há estoque';
    const wrong = and ? 'não há crédito aprovado E não há estoque' : 'não há crédito aprovado OU não há estoque';
    const first = r() < 0.5;
    const options = (first ? [right, wrong] : [wrong, right]).map(cap);
    return { prompt: `A regra é: “há crédito aprovado ${and ? 'E' : 'OU'} há estoque”. Quando ela NÃO vale?`, options, answer: first ? 0 : 1, how: `Negar troca o ${and ? 'E por OU' : 'OU por E'} e nega cada parte. ${and ? 'Basta faltar um dos dois para a regra cair.' : 'Só cai quando faltam os dois.'}` };
  },
  5: (r) => {
    const kind = Math.floor(r() * 4);
    const options = ['Sim', 'Não', 'Não dá para saber'];
    const base = 'Regra: se o pedido foi faturado, então ele foi aprovado. ';
    return [
      { prompt: `${base}Este pedido foi faturado. Ele foi aprovado?`, options, answer: 0, how: 'É a regra lida na ordem: faturado leva a aprovado.' },
      { prompt: `${base}Este pedido não foi aprovado. Ele foi faturado?`, options, answer: 1, how: 'Se tivesse sido faturado, teria sido aprovado. Como não foi, também não foi faturado.' },
      { prompt: `${base}Este pedido foi aprovado. Ele foi faturado?`, options, answer: 2, how: 'A regra não anda para trás: pode estar aprovado e ainda esperando o faturamento. Este é o erro mais comum.' },
      { prompt: `${base}Este pedido não foi faturado. Ele foi aprovado?`, options, answer: 2, how: 'A regra só fala do que foi faturado. Um pedido não faturado pode ou não estar aprovado.' },
    ][kind];
  },
};

// ── código: seguir um programa curto na cabeça, linha por linha

const CODIGO = {
  1: (r) => {
    const [x, a, m] = [between(r, 2, 9), between(r, 2, 9), between(r, 2, 5)];
    return { prompt: `x = ${x}\nx = x + ${a}\nx = x × ${m}\nQuanto vale x?`, answer: (x + a) * m, how: `${x} + ${a} = ${x + a}; ${x + a} × ${m} = ${(x + a) * m}.` };
  },
  2: (r) => {
    const [x, a, n] = [between(r, 1, 9), between(r, 2, 9), between(r, 3, 6)];
    return { prompt: `x = ${x}\nrepita ${n} vezes:\n    x = x + ${a}\nQuanto vale x?`, answer: x + a * n, how: `Somar ${a} por ${n} vezes é somar ${a * n}: ${x} + ${a * n} = ${x + a * n}.` };
  },
  3: (r) => {
    const n = between(r, 4, 9);
    const start = between(r, 0, 5);
    return { prompt: `total = ${start}\npara i de 1 até ${n}:\n    total = total + i\nQuanto vale total?`, answer: start + (n * (n + 1)) / 2, how: `1 + 2 + … + ${n} = ${n} × ${n + 1} ÷ 2 = ${(n * (n + 1)) / 2}${start ? `, mais os ${start} do começo: ${start + (n * (n + 1)) / 2}` : ''}.` };
  },
  4: (r) => {
    const n = between(r, 6, 12);
    const list = Array.from({ length: n }, (_, i) => i + 1).filter((i) => i % 2 === 0);
    const sum = list.reduce((a, b) => a + b, 0);
    return { prompt: `total = 0\npara i de 1 até ${n}:\n    se o resto de i ÷ 2 é 0:\n        total = total + i\nQuanto vale total?`, answer: sum, how: `Resto 0 na divisão por 2 são os pares: ${list.join(' + ')} = ${sum}.` };
  },
  5: (r) => {
    const x = between(r, 20, 60);
    const d = between(r, 3, 7);
    const trail = [];
    let v = x;
    let n = 0;
    while (v >= d) {
      v -= d;
      n++;
      if (n <= 2) trail.push(v);
    }
    return { prompt: `x = ${x}\nvezes = 0\nenquanto x ≥ ${d}:\n    x = x − ${d}\n    vezes = vezes + 1\nQuanto vale x no fim?`, answer: v, how: `Tirar ${d} até não dar mais é dividir: ${d} cabe ${n} vezes em ${x}, e o que sobra em x é o resto, ${v}.` };
  },
};

/** Uma pergunta de um tipo e nível. Repetir a mesma na sessão não treina nada: `avoid` traz as que já saíram. */
export function question(kind, level, rand, avoid = []) {
  const lv = Math.min(MAX_LEVEL, Math.max(1, level));
  const make = () => ({ kind, level: lv, ...(kind === 'conta' ? pick(rand, CONTA[lv])(rand) : (kind === 'logica' ? LOGICA : CODIGO)[lv](rand)) });
  let q = make();
  for (let i = 0; i < 20 && avoid.includes(q.prompt); i++) q = make();
  return q;
}

/** As cinco perguntas de hoje. Lógica e código sobem de nível juntos. */
export function buildSet(levels, rand) {
  const out = [];
  for (const kind of SET) out.push(question(kind, levels[kind === 'conta' ? 'conta' : 'logica'], rand, out.map((q) => q.prompt)));
  return out;
}

/** Lê a resposta digitada: aceita espaço, ponto de milhar e sinal. Devolve null quando não é um número inteiro. */
export function readAnswer(text) {
  const s = String(text ?? '').trim().replace(/[\s.]/g, '').replace('−', '-').replace(/^R\$/i, '').replace(/,0+$/, '');
  return /^-?\d{1,12}$/.test(s) ? Number(s) : null;
}

export const isRight = (q, given) => given !== null && given === q.answer;

/**
 * O nível depois da sessão, por assunto: tudo certo sobe um; metade ou menos desce um.
 * No meio fica igual: é onde se aprende. results: [{ kind, ok }].
 */
export function nextLevels(levels, results) {
  const next = { ...levels };
  for (const [key, kinds] of [['conta', ['conta']], ['logica', ['logica', 'codigo']]]) {
    const own = results.filter((r) => kinds.includes(r.kind));
    if (!own.length) continue;
    const right = own.filter((r) => r.ok).length;
    if (right === own.length) next[key] = Math.min(MAX_LEVEL, levels[key] + 1);
    else if (right * 2 < own.length) next[key] = Math.max(1, levels[key] - 1);
  }
  return next;
}
