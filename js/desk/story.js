// O que a mesa de decisão diz. Todo número sai do motor, sobre o processo do exemplo, que é inventado.
import { average, measure } from './engine.js';

/** Do pedido até faturar, em dias úteis por passagem. Da análise, 35 de cada 100 voltam ao cadastro. */
export const PROCESS = [
  { name: 'Cadastro', days: 1, back: 0, to: 0, skip: 0 },
  { name: 'Análise de crédito', days: 1, back: 0.35, to: 0, skip: 0 },
  { name: 'Espera por aprovação', days: 5, back: 0, to: 0, skip: 0 },
  { name: 'Separação', days: 1.5, back: 0, to: 0, skip: 0 },
];
export const CHECK = 1; // a análise, que é a etapa da promessa
export const WAIT = 2;
/** O corte prometido, e quantos voltariam para o ganho sumir. */
export const CUT = 77;
export const MORE_BACK = 60;
/** O prazo que a diretoria acompanha na parte 2. */
export const LIMIT = 5;
export const FAR = 10;

const change = (i, what) => PROCESS.map((s, k) => (k === i ? { ...s, ...what } : s));
const faster = (1 - CUT / 100) * PROCESS[CHECK].days;
export const cases = {
  today: average(PROCESS),
  ai: average(change(CHECK, { days: faster })),
  worse: average(change(CHECK, { days: faster, back: MORE_BACK / 100 })),
};
const half = change(WAIT, { days: PROCESS[WAIT].days / 2 });
const skip = change(WAIT, { skip: 0.5 });
export const plans = {
  today: measure(PROCESS, LIMIT),
  half: measure(half, LIMIT),
  skip: measure(skip, LIMIT),
  halfFar: measure(half, FAR),
  skipFar: measure(skip, FAR),
  small: measure(change(WAIT, { skip: 1 }), LIMIT),
};

export const dias = (v) => v.toFixed(1).replace('.', ',');
export const of100 = (p) => Math.round(100 * p);
const saved = of100(1 - cases.ai.mean / cases.today.mean);
const slice = of100(cases.today.perStep[CHECK] / cases.today.mean);
const plain = PROCESS.reduce((sum, s) => sum + s.days, 0);

// ── parte 1
export const TOTAL = [
  { label: '75%', reply: `Seria assim se o pedido inteiro fosse só a análise. Ela é ${slice}% do caminho.` },
  { label: '50%', reply: `A análise teria de ser mais da metade do caminho. Ela é ${slice}%.` },
  { label: '25%', reply: `Mais do que a análise inteira: ela é ${slice}% do caminho.` },
  { label: '10%', right: true, reply: 'É por aí.' },
];
export const totalSays = `Cai <mark>${saved}%</mark>: de ${dias(cases.today.mean)} para ${dias(cases.ai.mean)} dias.`;
export const whySum = `Os dias das etapas somam ${dias(plain)}. Mas ${of100(PROCESS[CHECK].back)} de cada 100 análises voltam ao cadastro. Contando as voltas, dá ${dias(cases.today.mean)}.`;
export const lessonSlice = `${CUT}% de quê? Cortar o tempo de uma etapa economiza, no máximo, o tempo que o pedido passa nela.`;
export const sliceWhen = 'Isso vale se nada mais muda. Se há fila, ou se a mudança altera quantos voltam, a conta é outra.';

export const BACK = [
  { label: `Perto de ${dias(cases.ai.mean)} dias: ainda ganha`, reply: `Cada volta passa de novo pelo cadastro e pela análise, e agora são ${MORE_BACK} em cada 100.` },
  { label: `Perto de ${dias(cases.today.mean)}, como hoje`, right: true, reply: 'Isso.' },
  { label: 'Perto de 12: piora', reply: 'Quase isso: mais um pouco de volta, e piorava mesmo.' },
];
export const backSays = `Os mesmos <mark>${dias(cases.worse.mean)} dias</mark>. O ${CUT}% continua verdadeiro, e o ganho sumiu.`;
export const lessonTwo = 'Peça os dois números, medidos do mesmo jeito, antes e depois: quanto tempo levou e quantos voltaram.';
export const measured = 'Estimativa diz o que o fornecedor espera, e ele escolhe o caso que mostra. Medição diz quantos casos, em que período, comparados com o quê e contados por quem. Sem isso, a decisão não é comprar: é pedir um piloto medido por você.';

// ── parte 2
export const FAST = [
  { label: 'A: a espera cai pela metade', reply: 'A ajuda todo mundo um pouco. Mas poucos chegam a terminar em tão pouco tempo.' },
  { label: 'B: os pequenos não esperam', right: true, reply: 'Isso. Quem não espera termina cedo, e é isso que esta régua conta.' },
  { label: 'Dá na mesma', reply: 'Na média, dá. Nesta régua, não.' },
];
export const fastSays = `Em até ${LIMIT} dias: A entrega <mark>${of100(plans.half.within)}</mark> de cada 100, e B entrega <mark>${of100(plans.skip.within)}</mark>. Hoje são ${of100(plans.today.within)}.`;
export const SLOW = [
  { label: 'A: a espera cai pela metade', right: true, reply: 'Isso. Em B, quem continua esperando espera tanto quanto antes.' },
  { label: 'B: os pequenos não esperam', reply: 'Os grandes continuam esperando tudo, e são eles que mais demoram.' },
  { label: 'Dá na mesma', reply: 'Na média, dá. Nesta régua, não.' },
];
export const slowSays = `Os 10 mais lentos de cada 100 passam de <mark>${dias(plans.half.slow)} dias</mark> com A, e de <mark>${dias(plans.skip.slow)}</mark> com B. Hoje passam de ${dias(plans.today.slow)}.`;
export const PLAN_ROWS = [
  ['Hoje', plans.today],
  ['A: espera pela metade', plans.half],
  ['B: pequenos não esperam', plans.skip],
].map(([name, r]) => [name, dias(r.mean), String(of100(r.within)), dias(r.slow)]);
export const whoWins = `Em B, os pequenos caem de ${dias(plans.today.mean)} para ${dias(plans.small.mean)} dias, e os grandes continuam em ${dias(plans.today.mean)}.`;
export const lessonRuler = 'Mesma média, vencedor diferente. Combine a régua e o prazo antes de ver o resultado.';
export const deadline = `O prazo também muda o vencedor: em até ${LIMIT} dias ganha B; em até ${FAR}, ganha A, com ${of100(plans.halfFar.within)} contra ${of100(plans.skipFar.within)} de cada 100.`;
export const approval = 'Falta uma coluna que esta conta não faz: o que a aprovação evitava. Antes de tirar, pergunte quantos pedidos pequenos ela barrou no último ano, e se alguém pode partir um pedido grande em vários pequenos. O que não tem volta continua esperando uma pessoa.';
export const spread = 'Neste exemplo o tempo de cada etapa varia muito: algumas esperas acabam em uma hora, outras passam de dez dias.';

// ── no trabalho
export const LIMITS = 'A conta não vê fila: se a etapa seguinte não dá conta, o pedido espera ali e o ganho some. Também não vê erro novo que a mudança crie. Serve para comparar e para saber o que perguntar, não para prometer um prazo.';
