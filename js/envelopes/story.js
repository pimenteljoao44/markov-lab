// O que os envelopes dizem. Texto puro montado dos números do motor: o teste lê cada frase pronta e refaz a conta.
import { num } from '../util.js';
import { BETWEEN, MONTHS, SHIFTED, STEADY, band, chanceBetween, chances, countInside, openEnvelope, openMany, pocketBand, risksAlong, sources } from './engine.js';

export const SMALL = 100;
export const BIG = 2000;
export const TINY = 20;
export const TIMES = 50;

/** As aberturas são iguais para todo mundo, e a tela diz isso. Os cinquenta envelopes seguintes são sorteados na hora. */
const FIXED = { small: 2, big: 1002, shifted: 2002 };

const risk = risksAlong(STEADY);
export const CENTER = 12; // de cada 100, arredondado: 12,1
export const BANDS = {
  small: band(SMALL, risk[2]),
  big: band(BIG, risk[2]),
  tiny: band(TINY, risk[2]),
  months: risk.map((p) => band(BIG, p)),
};
export const OPENED = {
  small: openEnvelope({ rules: STEADY, clients: SMALL, seed: FIXED.small }),
  big: openEnvelope({ rules: STEADY, clients: BIG, seed: FIXED.big }),
  shifted: openEnvelope({ rules: SHIFTED, clients: BIG, seed: FIXED.shifted }),
};

/** Os cinquenta envelopes de cada tamanho, da semente da pessoa. */
export const MANY = {
  small: (seed) => openMany({ rules: STEADY, clients: SMALL, seed, times: TIMES }),
  big: (seed) => openMany({ rules: STEADY, clients: BIG, seed: seed + 1, times: TIMES }),
  tiny: (seed) => openMany({ rules: STEADY, clients: TINY, seed: seed + 2, times: TIMES }),
  hidden: (seed) => openMany({ rules: SHIFTED, clients: SMALL, seed: seed + 3, times: TIMES }),
};

export const big = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
/** De cada 100, com a precisão que o tamanho permite. */
export const per100 = (n, clients) => num((100 * n) / clients, clients > SMALL && (100 * n) % clients ? 1 : 0);
/** A faixa em clientes, que é como ela decide, e em "de cada 100", que é como se compara. */
export const fromTo = ({ lo, hi }) => `de ${big(lo)} a ${big(hi)}`;
export const range = (b, clients) => `de ${per100(b.lo, clients)} a ${per100(b.hi, clients)}`;
const inFifty = (n) => (n === 0 ? `em nenhum dos ${TIMES}` : `em ${n} dos ${TIMES}`);

// ── envelope 1
export const N1 = [
  { value: 5, reply: 'Cinco é só o primeiro mês. Nos outros dois ainda cai gente, do atraso e da negociação.' },
  { value: 12, reply: 'É o número da conta. Falta ver o envelope.' },
  { value: 15, reply: 'Cinco por mês, três vezes, dá 15. Mas metade já voltou a pagar no primeiro mês.' },
  { value: 30, reply: 'É mais que o dobro da conta. Metade volta a pagar logo no primeiro mês.' },
  { value: 50, reply: 'Cinquenta é quem volta a pagar no primeiro mês. Inadimplentes são bem menos.' },
];

export function whereFrom() {
  const s = sources(STEADY);
  const month = s.map((x) => num((x.late + x.talking) * 100, 1).replace(',0', ''));
  const direct = Math.round(s.reduce((a, x) => a + x.late, 0) * 100);
  const talked = Math.round(s.reduce((a, x) => a + x.talking, 0) * 100);
  return `De onde sai o ${CENTER}: ${month[0]} no primeiro mês, mais ${month[1]} no segundo, mais ${month[2]} no terceiro. Desses ${CENTER}, uns ${direct} vão direto do atraso, e uns ${talked} passam antes pela negociação.`;
}

export const WHY1 = [
  { label: 'O modelo errou a conta', reply: `A conta está certa. Doze é a média de muitos envelopes, não a promessa de cada um.` },
  { label: 'Estes clientes eram melhores', reply: 'Eles seguiram a mesma regra que todos. Foi só o sorteio.' },
  { label: 'Cem clientes é pouco: o número balança', reply: 'Isso. Com a mesma regra, outro envelope daria outro número.', right: true },
];

export function fiftySmall(results) {
  const exact = results.filter((x) => x === CENTER).length;
  return `Mesma regra, ${SMALL} clientes em cada um. O menor deu ${Math.min(...results)}. O maior deu ${Math.max(...results)}. Exatamente ${CENTER}, ${exact ? 'só ' : ''}${inFifty(exact)}.`;
}
export const bandSays = `Em mais de 9 de cada 10 envelopes, o número fica entre ${BANDS.small.lo} e ${BANDS.small.hi}. Isso é a faixa.`;
export const lessonOne = `Doze é o melhor palpite que existe, e ele erra em ${Math.round((1 - chances(SMALL, risk[2])[CENTER]) * 100)} de cada 100 envelopes. Leve a faixa, não só o número.`;

// ── envelope 2
export const W2 = [
  { label: `Continua ${fromTo(BANDS.small)}`, short: `${fromTo(BANDS.small)} de cada 100`, reply: 'Se ela não encolhesse, juntar mais clientes não serviria para nada.' },
  { label: 'De 9 a 15', short: 'de 9 a 15 de cada 100', reply: 'Encolhe mais que isso. De 9 a 15 é a faixa de uns 400 clientes.' },
  { label: 'De 11 a 13', short: 'de 11 a 13 de cada 100', reply: 'É por aí.' },
  { label: 'Vira 12 cravado', short: '12 cravado', reply: 'Nem com 2.000 o acaso some. Ele encolhe.' },
];
export const modelTwo = `O modelo espera ${fromTo(BANDS.big)} clientes: ${range(BANDS.big, BIG)} de cada 100.`;

const widthOf = (b, clients) => (100 * (b.hi - b.lo)) / clients;
export const shrink = widthOf(BANDS.small, SMALL) / widthOf(BANDS.big, BIG);
export const WHY2 = [
  { label: '20 vezes', reply: `Seria ótimo, mas o acaso encolhe devagar: ${BIG / SMALL} vezes mais clientes, faixa ${num(shrink, 1)} vezes mais estreita.` },
  { label: 'Entre 4 e 5 vezes', reply: `Isso: de ${num(widthOf(BANDS.small, SMALL), 0)} pontos de largura para ${num(widthOf(BANDS.big, BIG), 1)}.`, right: true },
  { label: 'Não encolheu', reply: `Encolheu ${num(shrink, 1)} vezes: de ${num(widthOf(BANDS.small, SMALL), 0)} pontos de largura para ${num(widthOf(BANDS.big, BIG), 1)}.` },
];

/** Dos cinquenta sorteados, os extremos em "de cada 100". */
export function spread(results, clients) {
  return `Com ${big(clients)} clientes, os ${TIMES} envelopes foram ${range({ lo: Math.min(...results), hi: Math.max(...results) }, clients)} de cada 100.`;
}
export const lessonTwo = 'Para a faixa, em cada 100, cair pela metade, é preciso 4 vezes mais clientes.';
export const tinySays = `Com ${TINY} clientes, a faixa vai ${range(BANDS.tiny, TINY)} de cada 100. Um único cliente a mais já muda ${100 / TINY} pontos.`;

// ── envelope 3
export const W3 = [
  { label: `${fromTo(BANDS.big).replace('de', 'De')}, a do modelo`, short: 'a do modelo', reply: 'É levar o número junto com o quanto ele costuma balançar.' },
  { label: 'Uma mais larga, por garantia', short: 'uma mais larga', reply: 'Com os mesmos clientes, alargar a faixa faz ela acertar mais e dizer menos.' },
  { label: 'Só o número: 242', short: 'só o 242', reply: 'Ele quase nunca vem cravado. Quem ouve só 242 estranha um 250, que é normal.' },
];
export function monthSays(k) {
  const { lo, hi } = BANDS.months[k];
  const n = OPENED.shifted[k];
  const where = n >= lo && n <= hi ? 'Dentro da faixa.' : 'Fora da faixa.';
  return `Até o mês ${k + 1}, o modelo esperava de ${lo} a ${hi} inadimplentes. São ${n} ao todo${k === MONTHS - 1 ? `, quase ${Math.ceil((100 * n) / BIG)} de cada 100` : ''}. ${where}`;
}
export const WHY3 = [
  { label: 'Azar', reply: 'Um pouco fora acontece 1 vez em cada 10. Tão longe assim, menos de uma vez em um milhão.' },
  { label: 'Dois mil clientes ainda é pouco', reply: 'Com mais clientes a faixa seria mais estreita ainda, e o envelope cairia mais fora.' },
  { label: 'A regra mudou no caminho', reply: 'Isso.', right: true },
];
export const lessonThree = 'De cada 100 atrasados no mês, os que viram inadimplentes passaram de 5 para 20. Começou no mês 2. Ninguém avisou. No trabalho também não avisam.';
export const HIDDEN = [{ label: 'Quase nenhum' }, { label: 'Uns 25', right: true }, { label: 'Quase todos' }];
export function hiddenSays(results) {
  const n = countInside(results, BANDS.small);
  return `Em ${n || 'nenhum'} dos ${TIMES}, o número caiu dentro da faixa ${fromTo(BANDS.small)}. A regra tinha piorado, e nada parecia errado.`;
}
export const hiddenExact = chanceBetween(SMALL, risksAlong(SHIFTED)[2], BANDS.small.lo, BANDS.small.hi);

export const CLOSING = [
  'Cem clientes: a faixa já nasce larga. Acerta tanto quanto a de dois mil, mas diz pouco, e esconde metade das mudanças como esta.',
  'Dois mil: faixa estreita. Serve para decidir, e mostra quando algo mudou.',
  'Nenhuma faixa vale depois que a regra muda. Mais dados não consertam uma regra velha: eles mostram o erro.',
];
/** A ficha do trabalho, com um número da pessoa. A primeira conta é contra o esperado; a segunda, contra outro mês. */
export const pocketSays = (n) => ({
  expected: `só pelo acaso vêm ${fromTo(pocketBand(n))}, em umas 9 de cada 10 vezes.`,
  between: `Para comparar com o mês passado, use 2 no lugar de 1,5, porque os dois meses balançam: se vieram ${big(Math.round(n))}, ${fromTo(pocketBand(Math.round(n), BETWEEN))}. Só vale com praticamente o mesmo total de clientes, contados no mesmo prazo. Se o total mudou, faça a primeira conta, com o esperado para o total de agora.`,
});
export const LIMITS = 'A conta supõe que um cliente não puxa o outro. Numa crise eles se puxam, e a faixa de verdade é mais larga. Os números da regra são ilustrativos.';
