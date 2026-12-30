// O que o agente de 95% diz. Todo número sai do motor, e cada frase tem a condição em que vale.
import { BETTER, GATE, HIT, STEPS, TIRED, of100, runPlan, solves, wholeTask } from './engine.js';
import { EVEN } from './state.js';

/** Os passos, na ordem de um ERP. A nota é só preparada: ela é emitida no portão, junto com a saída, depois que alguém pôde olhar. */
export const STEP_NAMES = [
  'abrir o e-mail', 'conferir quem mandou', 'achar o pedido', 'achar o item', 'ler a quantidade nova', 'acertar a unidade', 'ver o estoque',
  'recalcular preço e imposto', 'ver o limite de crédito', 'gravar a alteração', 'preparar a nota', 'montar a carga',
  'registrar a saída', 'lançar o frete', 'calcular a comissão', 'somar na meta do mês', 'avisar o vendedor', 'anotar no histórico', 'anexar os documentos', 'fechar o chamado',
];

/** 7, 12 e 20 */
export const list = (steps) => (steps.length < 2 ? steps.join('') : `${steps.slice(0, -1).join(', ')} e ${steps.at(-1)}`);

/** O plano que resolve com uma mudança só a partir do que o colega fez: é o que "Me mostre um jeito" usa. */
export const FIXED = [7, GATE, STEPS];
export const alone = runPlan([]);
export const even = runPlan(EVEN);

// ── parte 1
const slow = `Cada passo sozinho é bom. Mas cada um estraga ${of100(1 - HIT)} de cada 100 dos que ainda estavam certos, e isso acontece ${STEPS} vezes.`;
export const ALONE = [
  { value: 10, reply: `Cada passo estraga ${of100(1 - HIT)} de cada 100 só dos que ainda estavam certos. Como sobram cada vez menos, a queda vai ficando mais lenta.` },
  { value: 35, reply: 'Isso. Falta decidir onde pôr uma pessoa.' },
  { value: 50, reply: `Depois de 14 passos sobram ${of100(alone.first[13])} certos, e ainda faltam seis.` },
  { value: 70, reply: slow },
  { value: 90, reply: slow },
];
export const lessonAlone = `${of100(HIT)} por passo não é ${of100(HIT)} por pedido. Pergunte pelo pedido inteiro.`;

// ── parte 2
export const TRUCK = [
  { value: 5, reply: 'Perto disso, só com alguém conferindo logo antes de ele sair. Aqui a conferência veio dois passos depois.' },
  { value: 10, reply: `${100 - of100(even.right)} é o que termina errado no sistema. O caminhão sai antes do fim.` },
  { value: 25, reply: 'É por aí.' },
  { value: 45, reply: 'Seria assim sem ninguém conferindo. A conferência do passo 7 segurou uma parte.' },
];
export const truckWhy = `Depois da conferência do passo ${EVEN[0]}, o agente fez mais ${GATE - EVEN[0] === 5 ? 'cinco' : GATE - EVEN[0]} passos, e o caminhão saiu. Quando a conferência do ${EVEN[1]} achou o erro, ele já estava na rua.`;
export const truckLate = `No fim, ${of100(even.right)} pedidos estão certos no sistema. <b>Em ${of100(even.late)} deles o caminhão tinha saído errado</b>: corrigiram a tela, não o que já estava na rua.`;

const span = (a, b) => (a === b ? `o passo ${a}` : `do ${a} ao ${b}`);
/** O que o plano deixa sem ninguém olhando. Aparece embaixo da lista a cada mudança, sempre em até duas linhas no celular. */
export function planSays(plan) {
  if (solves(plan)) return 'Conseguiu. Alguém confere logo antes do caminhão, e alguém confere o fim.';
  const before = plan.filter((c) => c <= GATE).at(-1) ?? 0;
  const last = plan.at(-1);
  if (before === GATE) return `O caminhão está protegido. Mas ninguém confere ${span(last + 1, STEPS)}.`;
  return `Ninguém confere ${span(before + 1, GATE)}, antes de o caminhão sair${last === STEPS ? '' : `, nem ${span(Math.max(last, GATE) + 1, STEPS)}`}.`;
}
/** O antes e o depois. Quem seguiu e depois mexeu de novo na lista ouve o plano que resolve, e não o que ficou lá. */
export function truckAfter(plan) {
  const good = solves(plan) ? plan : FIXED;
  const now = runPlan(good);
  return `As mesmas três conferências, em ${list(good)}. Caminhões errados: de ${of100(even.out)} para <b>${of100(now.out)}</b>. Certos no sistema: ${of100(even.right)} antes, ${of100(now.right)} depois. E nenhum pedido certo na tela com o caminhão errado.`;
}
export const lessonTruck = 'Entre a resposta de um assistente e o pedido ainda há uma pessoa, que pode perceber o erro. O agente age direto: a correção pode chegar depois do caminhão.';
export const stopRule = 'Por isso, antes do que não tem volta, o agente prepara e o sistema para. Só segue quando uma pessoa aceita. E alguém confere o fim: o que vem depois da última conferência, ninguém olha.';

// ── parte 3
const pair = [GATE, STEPS];
export const offer = { alone: runPlan([], { hit: BETTER }), old: runPlan(FIXED), both: runPlan(pair, { hit: BETTER }), tired: runPlan(pair, { hit: BETTER, notice: TIRED }) };
export const OFFER = [
  { label: 'O antigo, conferido logo antes do caminhão e no fim', reply: 'O antigo erra mais. Mas alguém olha logo antes de o caminhão sair.' },
  { label: 'O novo, sozinho', right: true, reply: `Isso. ${of100(1 - BETTER)} de cada 100 por passo parece nada, mas são ${GATE} passos até o caminhão, sem ninguém olhando.` },
  { label: 'Dá na mesma', reply: `São ${of100(offer.alone.out)} contra ${of100(offer.old.out)}. O novo erra menos, e ninguém olha antes de o caminhão sair.` },
];
export const offerSays = `O novo, sozinho: <mark>${of100(offer.alone.out)}</mark>. O antigo, conferido: <mark>${of100(offer.old.out)}</mark>.`;
export const OFFER_ROWS = [
  ['O novo, sozinho', offer.alone],
  [`O antigo, com conferência em ${list(FIXED)}`, offer.old],
  [`O novo, com conferência em ${list(pair)}`, offer.both],
].map(([name, r]) => [name, of100(r.right), of100(r.out), Math.round(r.read)]);
export const offerRead = `O agente melhor não dispensou quem confere. Com as conferências em ${list(pair)}, a pessoa ainda lê ${Math.round(offer.both.read)} passos por pedido. Com o antigo, em ${list(FIXED)}, eram ${Math.round(offer.old.read)}.`;
/** Em quantas conferências do agente novo não há erro nenhum para achar, contando as duas. */
export const nothingToFind = [offer.both.first[GATE - 1], BETTER ** (STEPS - GATE)];
/** Com quantas percebidas em 10 o agente novo volta a ganhar nas duas contas. O empate fica entre 4 e 5. */
export const RECOVERS = 5;
export const tiredSays = `Com o agente novo, em cerca de 9 de cada 10 conferências não há nada para achar. A pessoa para de procurar e começa a aprovar quase sem ler. Se ela passar a perceber só ${Math.round(10 * TIRED)} de cada 10 vezes, o novo dá ${of100(offer.tired.right)} certos e ${of100(offer.tired.out)} caminhões errados, e perde para o antigo bem conferido, com ${of100(offer.old.right)} e ${of100(offer.old.out)}. Percebendo ${RECOVERS} de cada 10, já volta a ganhar.`;
export const lessonTired = 'Conferência que ninguém lê é carimbo.';
export const tiredTip = 'De vez em quando, ponha na fila um pedido de teste com um erro conhecido, com alguém pronto para tirá-lo antes do caminhão. Veja se quem confere pega.';

// ── no trabalho
export const ASK_FIRST = [
  `<b>${of100(HIT)}% de quê?</b> De cada passo ou da tarefa inteira? Medido em quantos casos?`,
  '<b>O que não tem volta ou custa caro?</b> Ali o sistema para e espera uma pessoa, que vê o pedido, e não um resumo escrito pelo agente.',
  '<b>O que uma regra pega sozinha?</b> Quantidade fora do comum, total que não bate. A regra vem antes da pessoa.',
  '<b>Se ele repetir um passo, o sistema faz duas vezes?</b> E depois de quantas tentativas ele para?',
  '<b>Fica registrado o que ele fez,</b> com o nome dele, e quem aprovou?',
];
/** A conta de bolso: 100 e 0 só aparecem quando são verdade. */
export function pocketSays(steps, hits) {
  const whole = wholeTask(steps, hits);
  if (whole === 100) return 'todas saem inteiras certas.';
  if (whole > 99) return 'mais de 99 de cada 100 saem inteiras certas.';
  if (whole < 1) return 'menos de 1 de cada 100 sai inteira certa.';
  const n = Math.round(whole);
  return `${n === 1 ? 'cerca de 1 de cada 100 sai inteira certa' : `cerca de ${n} de cada 100 saem inteiras certas`}.`;
}
export const LIMITS = 'A conta supõe que um erro não puxa o outro, que refazer é uma tentativa nova e que quem confere percebe 9 de cada 10 vezes. Um agente pode repetir o mesmo engano: quem devolve precisa dizer o que estava errado. Use a conta para comparar planos, não para prometer um número.';
/** Os dois estudos foram lidos na fonte. O que eles dizem aqui é o que está neles, sem arredondar a favor. */
export const SOURCES = [
  { href: 'https://arxiv.org/abs/2608.29128', name: 'APIFlow-Bench', says: 'com 19 modelos, em tarefas de 20 partes, a conta previa 41 de cada 100 e vieram 74. Os acertos andavam juntos, e a correção da tarefa inteira era menos exigente.' },
  { href: 'https://arxiv.org/abs/2609.01660', name: 'How Fast Do Agents Rot?', says: 'com nove modelos, a queda teve o formato da conta em 28 de 36 casos.' },
];
export const permission = 'Falta uma pergunta, a da permissão. Este agente entrou com o usuário de alguém do comercial. Então também podia mudar a tabela de preços, dar desconto e excluir pedido, e esta tarefa não pede nada disso. O que passa por essa porta está no <a href="permissao.html">Simulador de permissão</a>.';
