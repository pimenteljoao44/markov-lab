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
    truth: 'Dez dias. O comercial mudou a regra em agosto de 2026. Este manual é de março de 2024.',
    guilty: 2,
    replies: ['O trecho que veio é o certo do manual. O manual é que está velho.', 'O modelo repetiu o que leu. O que ele leu está velho.', 'Isso. A busca trouxe o trecho certo, e o modelo leu direito. Ninguém trocou a regra no manual.'],
  },
];
export const ORDER = 'Primeiro, os trechos. Se a resposta não está neles, procure no manual. Se os dois concordam com a resposta errada, pergunte a quem cuida da regra.';
export const countThem = 'Um caso não mostra o padrão. Junte vinte respostas erradas e conte de quem foi cada uma. Conserte primeiro o que mais aparece.';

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
export const clientWhy = `As primeiras doze foram escritas por quem conhece o manual, com as palavras dele. O cliente diz “abatimento”, e o manual diz “desconto”.`;
export const lessonClient = 'Tire as perguntas de teste do histórico de atendimento, e não do manual.';
export const alone = `Cortando em frases soltas, há uma pergunta que nunca acha a resposta, nem entregando três trechos: “${QUESTIONS[7].ask}” A frase certa é “${MANUAL.sentences[QUESTIONS[7].answer]}” Sozinha, ela não diz de que fala.`;
export const FIXES = 'Dois consertos comuns: uma lista com as palavras do cliente ao lado do manual, ou uma busca que compara o sentido.';
export const scale = `Este manual tem ${WORDS} palavras. Daria para entregar inteiro, e a frase certa estaria sempre lá. Um de 300 páginas tem perto de cem mil: cada pergunta pagaria por todas, e a certa ficaria no meio de muitas parecidas. Por isso se corta.`;
export const transfers = 'O que vale para o seu manual: medir com perguntas conhecidas. O que não vale: estes números. Num manual grande há muitas seções parecidas, e um trecho só quase nunca basta.';
/** O que uma pergunta do quadro mostra quando se toca nela: o que veio, e a frase que devia vir. */
export function detail(i, { cut, k, who }) {
  const chunks = CUTS[cut](MANUAL.sections);
  const found = buildIndex(MANUAL.sentences, chunks)(QUESTIONS[i][who], k).map((r) => chunks[r.chunk].map((j) => MANUAL.sentences[j]).join(' '));
  return { ask: QUESTIONS[i][who], found, answer: MANUAL.sentences[QUESTIONS[i].answer] };
}

// ── parte 3
/** As notas do trecho entregue, cortando por assunto: as que acharam certo, a que achou errado e as que não têm resposta. */
export const SCORES = [
  ...QUESTIONS.map((q, i) => ({ ask: q.ask, score: topTopic(q.ask).score, kind: mine.hits[i] ? 'right' : 'wrong' })),
  ...NO_ANSWER.map((ask) => ({ ask, score: topTopic(ask).score, kind: 'none' })),
];
const of = (kind) => SCORES.filter((s) => s.kind === kind);
export const TOTALS = { right: of('right').length, none: of('none').length };
/** Exigindo uma nota mínima: quantas sem resposta ela barra, e quantas certas joga fora. */
export const barred = (floor) => ({ none: of('none').filter((s) => s.score < floor).length, right: of('right').filter((s) => s.score < floor).length });
export function floorSays(floor) {
  const { none, right } = barred(floor);
  return `Barra ${none} das ${TOTALS.none} sem resposta${right ? `, e joga fora ${right} das ${TOTALS.right} certas` : ', e não perde nenhuma certa'}.`;
}
/** A menor nota que barra todas as sem resposta. */
export const strict = Math.floor(100 * Math.max(...of('none').map((s) => s.score))) / 100 + 0.01;
export const FLOOR = [
  { label: 'Sim, sem perder nada', reply: 'Seria bom. Mas a nota mede se o assunto é parecido, não se a resposta está ali.' },
  { label: 'Sim, mas perde algumas certas', right: true, reply: 'Isso.' },
  { label: 'Não barra nenhuma', reply: 'Barra. O problema é o que vai junto.' },
];
export const strictSays = `Para barrar as ${TOTALS.none}, a nota mínima tem de ser ${strict.toFixed(2).replace('.', ',')}. E aí ${barred(strict).right} das ${TOTALS.right} certas vão embora junto.`;
export const lessonScore = 'Nota alta quer dizer mesmo assunto. Não quer dizer que a resposta está ali.';
export const notFound = 'Mande dizer “não encontrei”. Ajuda, mas não garante. Peça também o trecho de onde a resposta saiu, e confira uma coisa: o trecho diz mesmo isso?';
export const empty = 'Esta busca procura palavras: se nenhuma bate, volta vazia, e aí é fácil dizer “não encontrei”. A que compara sentido quase sempre traz o mais parecido, mesmo que não sirva. O perigo é o trecho que parece servir.';
