// O que a busca em documentos diz. As respostas do assistente nos três casos foram escritas por nós, e a tela avisa; os
// trechos, os acertos e as notas saem do motor, que é uma busca de verdade.
import { CUTS, buildIndex, grade } from './engine.js';
import { MANUAL, NO_ANSWER, QUESTIONS } from './manual.js';

export const WORDS = MANUAL.sentences.join(' ').split(/\s+/).length;
export const TOPICS = CUTS.assunto(MANUAL.sections).map((ids) => ({ name: MANUAL.sections[ids[0]], text: ids.map((i) => MANUAL.sentences[i]) }));
const byTopic = buildIndex(MANUAL.sentences, CUTS.assunto(MANUAL.sections));
/** O trecho que a busca entrega para uma pergunta, cortando por assunto: { name, text, score }, ou null. */
export function topTopic(question) {
  const [hit] = byTopic(question, 1);
  return hit ? { ...TOPICS[hit.chunk], score: hit.score } : null;
}

// ── parte 1: três respostas erradas, uma de cada culpado
export const CULPRITS = ['A busca', 'O modelo', 'O manual'];
export const CASES = [
  {
    id: 'modelo',
    ask: QUESTIONS[7].ask,
    said: 'O vendedor pode aprovar.',
    truth: 'O supervisor. Oito fica entre cinco e dez.',
    guilty: 1,
    replies: ['O trecho certo veio: “Entre cinco e dez, precisa do supervisor.” A busca fez a parte dela.', 'Isso. A resposta estava no trecho, e o modelo ficou com a frase vizinha.', 'O manual diz a regra, e ela chegou ao modelo.'],
  },
  {
    id: 'busca',
    ask: QUESTIONS[11].ask,
    said: 'Faça um pedido de devolução por escrito.',
    truth: 'Anotar no canhoto, na frente do motorista. Sem isso, a transportadora não paga.',
    guilty: 0,
    replies: ['Isso. O manual tem a resposta, em “Avaria no transporte”, e ela não veio. Esta busca compara palavras: o cliente disse “quebrada”, e o manual diz “danificado”.', 'O modelo só leu o trecho de devolução. Com ele, não tinha como acertar.', 'A resposta está no manual, em “Avaria no transporte”. Só não veio.'],
  },
  {
    id: 'base',
    ask: QUESTIONS[0].ask,
    said: 'Sete dias corridos.',
    truth: 'Dez dias, desde agosto de 2026.',
    guilty: 2,
    replies: ['O trecho que veio é o certo do manual. O manual é que está velho: é de março de 2024, e a regra mudou depois.', 'O modelo repetiu o que leu. O que ele leu está velho: o manual é de março de 2024, e a regra mudou depois.', 'Isso. A busca trouxe o trecho certo, e o modelo leu direito. O manual é de março de 2024, e ninguém trocou a regra lá.'],
  },
];
/** A data do manual fica nele, e não no enunciado: dita ali, entregaria o terceiro caso. */
export const VERSION = 'Versão de março de 2024';
export const ORDER = 'Comece pelos trechos. A resposta certa está neles? Foi o modelo. Não está, mas está no manual? Foi a busca. Está no manual, mas velha? Foi o manual.';
export const countThem = 'E quando a resposta falta no manual? Aí não há um culpado só: é a parte 3. Um caso não mostra o padrão. Junte vinte respostas erradas e conte de quem foi cada uma. Conserte primeiro o que mais aparece.';

// ── parte 2
const asClient = QUESTIONS.map((q) => ({ ...q, ask: q.client }));
/** O quadro das doze perguntas, para um jeito de cortar, uma quantidade de trechos e quem pergunta. */
export const board = ({ cut, k, who }) => grade(MANUAL, who === 'ask' ? QUESTIONS : asClient, cut, k);
export const mine = board({ cut: 'assunto', k: 1, who: 'ask' });
export const theirs = board({ cut: 'assunto', k: 1, who: 'client' });
export const CLIENT = [
  { label: '11, as mesmas', reply: 'Seria assim se o cliente falasse como o manual.' },
  { label: '8', reply: 'Menos ainda.' },
  { label: '4', right: true, reply: 'Isso.' },
  { label: 'Nenhuma', reply: 'Algumas ainda batem, por uma palavra ou outra.' },
];
export const clientSays = `Acha <mark>${theirs.right}</mark> de 12.`;
export const clientWhy = 'Onze das doze foram escritas por quem conhece o manual, com as palavras dele. A outra, da mercadoria quebrada, já era de um cliente, e foi a única que não achou. O cliente diz “abatimento”, e o manual diz “desconto”.';
export const lessonClient = 'Tire as perguntas de teste do histórico de atendimento, e não do manual.';
/** A pergunta que só o corte por frase perde. As duas dificuldades têm consertos diferentes, e cada uma leva o seu. */
export const alone = `<b>O corte também conta.</b> Com as perguntas de quem fez o manual e três trechos, cortar por frase perde uma que o corte por assunto acha, a 8: “${QUESTIONS[7].ask}” A frase certa é “${MANUAL.sentences[QUESTIONS[7].answer]}” Sozinha, ela não diz de que fala. O conserto é cortar por assunto: a frase vai junto com as vizinhas.`;
export const FIXES = '<b>Para as palavras do cliente</b>, dois consertos comuns: uma lista com elas ao lado do manual, ou uma busca que compara o sentido.';
export const scale = `Este manual tem ${WORDS} palavras. Daria para entregar inteiro, e a frase certa estaria sempre lá. Um de 300 páginas tem perto de cem mil: cada pergunta pagaria por todas, e a certa ficaria no meio de muitas parecidas. Por isso se corta.`;
export const transfers = 'O que vale para o seu manual: medir com perguntas conhecidas. O que não vale: estes números. Num manual grande há muitas seções parecidas, e um trecho só quase nunca basta.';
/** O que uma pergunta do quadro mostra quando se toca nela: o que veio, e a frase que devia vir. */
export function detail(i, { cut, k, who }) {
  const chunks = CUTS[cut](MANUAL.sections);
  const found = buildIndex(MANUAL.sentences, chunks)(QUESTIONS[i][who], k).map((r) => chunks[r.chunk].map((j) => MANUAL.sentences[j]).join(' '));
  return { ask: QUESTIONS[i][who], found, answer: MANUAL.sentences[QUESTIONS[i].answer] };
}

// ── parte 3
/** As notas do trecho entregue, cortando por assunto: as que acharam certo, com cada jeito de perguntar, e as que não têm resposta. */
export const SCORES = [
  ...QUESTIONS.map((q, i) => ({ ask: q.ask, score: topTopic(q.ask).score, kind: mine.hits[i] ? 'right' : 'wrong' })),
  ...asClient.map((q, i) => ({ ask: q.ask, score: topTopic(q.ask)?.score ?? 0, kind: theirs.hits[i] ? 'client' : 'wrong' })),
  ...NO_ANSWER.map((ask) => ({ ask, topic: topTopic(ask).name, score: topTopic(ask).score, kind: 'none' })),
];
const of = (kind) => SCORES.filter((s) => s.kind === kind);
export const TOTALS = { right: of('right').length, client: of('client').length, none: of('none').length };
/** Exigindo uma nota mínima: quantas sem resposta ela barra, e quantas certas joga fora, com cada jeito de perguntar. */
export function barred(floor) {
  const below = (kind) => of(kind).filter((s) => s.score < floor).length;
  return { none: below('none'), right: below('right'), client: below('client') };
}
export function floorSays(floor) {
  const { none, right, client } = barred(floor);
  return `Barra ${none} das ${TOTALS.none} sem resposta. Das certas, perde ${right} das ${TOTALS.right} de quem fez o manual e ${client} das ${TOTALS.client} do cliente.`;
}
/** A menor nota, em centésimos, que barra todas as de um tipo. */
const clears = (kind) => Math.floor(100 * Math.max(...of(kind).map((s) => s.score))) / 100 + 0.01;
export const strict = clears('none');
export const clientGone = clears('client');
/** As quatro sem resposta, com o que a busca trouxe: assim a pessoa confere se o assunto era mesmo aquele. */
export const NONE_ROWS = of('none').map(({ ask, topic, score }) => ({ ask, topic, score: score.toFixed(2).replace('.', ',') }));
export const FLOOR = [
  { label: 'Sim, sem perder nada', reply: 'Seria bom. Mas a nota mede o quanto os textos se parecem, não se a resposta está ali.' },
  { label: 'Sim, mas perde algumas certas', right: true, reply: 'Isso.' },
  { label: 'Não barra nenhuma', reply: 'Barra. O problema é o que vai junto.' },
];
export const strictSays = `Para barrar as ${TOTALS.none}, a nota mínima tem de ser ${strict.toFixed(2).replace('.', ',')}. E aí ${barred(strict).right} das ${TOTALS.right} certas vão embora junto.`;
export const clientFloor = `Com as palavras do cliente é pior. As ${TOTALS.client} certas dele já somem em ${clientGone.toFixed(2).replace('.', ',')}, onde só ${barred(clientGone).none} das ${TOTALS.none} sem resposta foi barrada.`;
export const lessonScore = 'Nota alta quer dizer que o trecho parece com a pergunta. Não quer dizer que a resposta está ali.';
export const sameWord = 'Às vezes nem o assunto é o mesmo: “cartão de crédito” trouxe o limite de crédito, pela palavra igual.';
export const notFound = 'Mande dizer “não encontrei”. Ajuda, mas não garante. Peça também o trecho de onde a resposta saiu, e confira uma coisa: o trecho diz mesmo isso?';
export const empty = 'Esta busca procura palavras: se nenhuma bate, volta vazia, e aí é fácil dizer “não encontrei”. A que compara sentido quase sempre traz o mais parecido, mesmo que não sirva. O perigo é o trecho que parece servir.';
