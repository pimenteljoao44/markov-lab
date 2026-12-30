// Desafios do laboratório de gradiente: validadores puros sobre o estado.
// check(ctx) → { done, progress ∈ [0,1], live? }   ctx = { s, d }  (d = s.derived)
import { num } from '../util.js';
import { BAD_MINUTES, LANDS, lineBest, ordersWith } from './engine.js';

export const context = (s) => ({ s, d: s.derived });

/** Limite de passos do desafio "Chegue em 25". */
const FEW = 25;
/** De quantas vezes o erro precisa subir seguidas para dizer que explodiu. */
const CLIMBS = 5;

const lossesOf = ({ s, d }) => d.trail.map((p) => LANDS[s.mode].loss(p, d.orders));

/** Quantas vezes a bola passou para o outro lado do fundo, em a. Só conta o pulo que se vê: perto do fundo ele some na tela. */
const SEEN = 0.1;
const crossings = ({ d }) => d.trail.slice(1).filter((p, i) => {
  const [now, before] = [p[0] - d.best.at[0], d.trail[i][0] - d.best.at[0]];
  return now * before < 0 && Math.abs(now) > SEEN && Math.abs(before) > SEEN;
}).length;

/** Quantas subidas seguidas o erro teve no fim do caminho. */
function climbs(ctx) {
  const list = lossesOf(ctx);
  let n = 0;
  while (n + 1 < list.length && list.at(-1 - n) > list.at(-2 - n)) n++;
  return n;
}

/** De 0 (onde a bola começou) a 1 (no fundo). */
const fallen = ({ d }) => Math.max(0.05, Math.min(1, 1 - Math.sqrt(Math.max(0, d.loss - d.best.loss) / Math.max(1e-9, d.startLoss - d.best.loss))));

export const GRAD_CHALLENGES = [
  {
    id: 'na-mao',
    title: 'Ache o fundo na mão',
    desc: 'Em “Um número”, mude a até o erro ficar abaixo de 1,7. Ainda sem dar passos: só com a mão.',
    hints: ['Arraste a bola pela curva; no teclado, foque nela e use as setas. Olhe a reta nos pontos: ela melhora ou piora?', 'O fundo da curva fica entre 1,5 e 2,5.'],
    check: ({ s, d }) => {
      const ok = s.mode === 'um' && !s.bad;
      return {
        done: ok && d.steps === 0 && d.loss < 1.7,
        progress: ok ? Math.max(0.05, 1 - Math.sqrt(Math.max(0, d.loss - d.best.loss) / 25)) : 0,
        live: s.bad ? 'volte aos dados certos' : ok ? (d.steps ? 'você deu passos: agora mova a bola com a mão' : `erro agora: ${num(d.loss, 2)}`) : 'passe para “Um número”',
      };
    },
    success: 'Você achou o fundo porque via a curva inteira. O computador não vê: ele só sabe a inclinação do lugar onde está, e é com ela que vai descer.',
  },
  {
    id: 'sinal',
    title: 'Para que lado?',
    type: 'quiz',
    desc: 'Em a = 0, a inclinação do erro é −20,8. Para onde a descida leva o a?',
    hints: ['A descida anda contra a inclinação.', 'Menos com menos dá mais: 0 − taxa × (−20,8).'],
    quiz: () => ({
      options: [
        { label: 'Para um a maior', correct: true },
        { label: 'Para um a menor', why: 'Seria andar a favor da inclinação: o erro subiria. A conta tira a inclinação, e tirar um número negativo aumenta.' },
        { label: 'Não anda, porque a inclinação é negativa', why: 'Ela só não anda quando a inclinação é zero, no fundo. O sinal diz a direção.' },
      ],
    }),
    success: 'O sinal dá a direção e o tamanho dá a força do passo. Longe do fundo a inclinação é grande e o passo também; chegando perto, os dois somem.',
  },
  {
    id: 'em-25',
    title: `Chegue em ${FEW} passos`,
    desc: `Em “Dois números”, saindo de onde a bola nasce, chegue ao fundo em até ${FEW} passos. A taxa de fábrica não dá conta.`,
    hints: ['Dê 10 passos e veja quanto a bola andou. Dá para dar passos maiores?', 'Aumente a taxa para algo entre 0,1 e 0,17 e aperte Recomeçar.'],
    check: ({ s, d }) => {
      const ok = s.mode === 'dois' && !s.bad;
      return {
        done: ok && d.fromStart && d.steps > 0 && d.steps <= FEW && d.arrived,
        progress: ok && d.fromStart && d.steps ? fallen({ d }) : 0.05,
        live: !ok ? (s.bad ? 'volte aos dados certos' : 'passe para “Dois números”') : !d.fromStart ? 'aperte Recomeçar: a bola precisa sair de onde nasce' : d.steps > FEW ? `${d.steps} passos: passou de ${FEW}. Mude a taxa e recomece` : `${d.steps} de ${FEW} passos · erro ${num(d.loss, 2)}`,
      };
    },
    success: 'Mesmos dados, mesmo modelo: só o tamanho do passo mudou. É um número que alguém escolhe antes do treino, e escolher mal custa tempo e dinheiro de máquina.',
  },
  {
    id: 'zigue-zague',
    title: 'Passo grande demais, mas nem tanto',
    desc: 'Ache uma taxa em que a bola pula de um lado para o outro do fundo pelo menos 4 vezes, e mesmo assim chega.',
    hints: ['No mapa, o caminho deve cruzar o fundo de lado a lado, cada vez mais perto.', 'Experimente 0,15 ou 0,17.'],
    check: ({ s, d }) => {
      const ok = s.mode !== 'covas';
      const n = ok ? crossings({ d }) : 0;
      return {
        done: ok && n >= 4 && d.arrived && d.steps > 0,
        progress: ok ? Math.max(0.05, Math.min(1, n / 4) * 0.6 + (d.arrived && n ? 0.4 : 0)) : 0,
        live: ok ? `cruzou o fundo ${n} ${n === 1 ? 'vez' : 'vezes'}${n >= 4 && !d.arrived ? ' · falta chegar' : ''}` : 'volte para “Um número” ou “Dois números”',
      };
    },
    success: 'A bola foi e voltou, e mesmo assim o erro caiu em todo passo: cada pulo errou por menos que o anterior. A taxa está alta, perto do limite. Num treino de verdade o gráfico do erro também treme, mas em boa parte porque cada passo usa só alguns exemplos.',
  },
  {
    id: 'explode',
    title: 'Faça o treino explodir',
    desc: `Longe do fundo, aumente a taxa até o erro subir ${CLIMBS} passos seguidos.`,
    hints: ['Se cada pulo cai mais longe do fundo que o anterior, o erro acaba crescendo.', 'Passe de 0,2. Se a bola já estiver no fundo, aperte Recomeçar: ali a inclinação é quase zero, e o erro sobe devagar ou nem sobe. De longe se vê logo.'],
    check: (ctx) => {
      const n = climbs(ctx);
      return { done: n >= CLIMBS || ctx.d.blown, progress: Math.max(0.05, Math.min(1, n / CLIMBS)), live: n ? `o erro subiu ${n} ${n === 1 ? 'vez seguida' : 'vezes seguidas'}` : ctx.d.arrived ? 'a bola já está no fundo, e dali o erro quase não sobe: aperte Recomeçar' : 'o erro ainda não está subindo' };
    },
    success: 'O modelo não ficou “burro” e os dados não mudaram: o passo é que ficou maior que a ladeira. Quando alguém disser que o treino divergiu, a primeira pergunta é qual foi a taxa.',
  },
  {
    id: 'duas-covas',
    title: 'Pare nas duas covas',
    desc: 'Em “Duas covas”, faça a descida parar uma vez em cada uma. O que decide em qual ela cai?',
    hints: ['A bola só sente a ladeira de onde está. Solte-a em lugares diferentes.', 'Solte uma vez à esquerda do meio e outra à direita, e dê passos até parar. Uma taxa de 0,1 vai bem.'],
    check: ({ s }) => {
      const n = Number(s.pits.deep) + Number(s.pits.shallow);
      return { done: n === 2, progress: Math.max(0.05, n / 2), live: s.mode !== 'covas' ? 'passe para “Duas covas”' : n === 0 ? 'nenhuma cova ainda' : n === 1 ? `falta a ${s.pits.deep ? 'mais rasa' : 'mais funda'}` : 'as duas' };
    },
    success: 'O lugar de partida decidiu o de chegada. Na cova rasa a inclinação é zero, e a descida para sem saber que existe outra melhor. Por isso o mesmo treino, repetido, pode dar modelos diferentes.',
  },
  {
    id: 'dado-errado',
    title: 'Treine com um dado errado',
    desc: `Em “Dois números”, ligue “um pedido digitado errado” (${BAD_MINUTES} minutos no lugar de 15) e desça até o fundo.`,
    hints: ['O botão fica embaixo dos pontos.', 'Com a taxa em 0,1, uns 20 passos bastam. Depois compare a com 2.'],
    check: ({ s, d }) => {
      const ok = s.mode === 'dois' && s.bad;
      const near = ok && d.startLoss - d.best.loss < 5;
      return { done: ok && !near && d.steps > 0 && d.arrived, progress: ok ? fallen({ d }) : 0.05, live: s.mode !== 'dois' ? 'passe para “Dois números”' : !s.bad ? 'ligue o pedido digitado errado' : near ? 'solte a bola mais longe do fundo, e desça' : `a = ${num(d.p[0], 2)} · erro ${num(d.loss, 2)}` };
    },
    success: () => `O treino funcionou: chegou ao fundo. Só que o fundo tinha mudado de lugar, e a reta passou a dizer ${num(lineBest(ordersWith(true))[0], 2)} minutos por item em vez de 2. Descer bem não conserta dado ruim.`,
  },
  {
    id: 'quem-ajusta',
    title: '“Aprende com os seus dados”',
    type: 'quiz',
    desc: 'Um fornecedor diz que o modelo “aprende com os seus dados”. Pelo que você viu aqui, o que muda dentro do modelo?',
    hints: ['O que mudava a cada passo: os pontos, a fórmula da reta, ou os números a e b?', 'Os pedidos ficaram parados o tempo todo.'],
    quiz: () => ({
      options: [
        { label: 'Os números que ele usa para calcular, para errar menos nesses dados', correct: true },
        { label: 'Ele passa a guardar uma cópia dos dados para consultar', why: 'Consultar os seus documentos na hora da pergunta é outra técnica, a de busca (RAG). Treinar mexe nos números do modelo.' },
        { label: 'Ele escreve regras novas, que alguém pode ler', why: 'Não há regra escrita: há números ajustados. Por isso é difícil perguntar a um modelo treinado “por que”.' },
      ],
    }),
    success: 'Então as perguntas certas são: com quais dados, medindo qual erro, e o erro foi conferido em dados que o treino não viu? Quem não sabe responder às três não sabe o que o modelo aprendeu.',
  },
];
