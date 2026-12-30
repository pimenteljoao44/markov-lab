// Caderno de teoria do laboratório de gradiente: cada conceito com os números que estão na tela.
// body(ctx) e math(ctx) devolvem HTML; ctx = { s, d }. Aqui não há texto digitado pela pessoa.
import { num, texNum } from '../util.js';
import { MEAN_ITEMS, RATE_LIMIT } from './engine.js';

const tex = (t, display = true) => `<span class="tex" data-tex="${t}"${display ? ' data-display' : ''}></span>`;
/** Os números da reta agora; em "Duas covas" não há reta, e o texto usa a que menos erra. */
const lineOf = ({ d }) => d.line ?? [2, 10];

export const GRAD_TOPICS = ['O erro', 'A descida', 'A paisagem', 'No trabalho'];

export const GRAD_TIPS = {
  // ───────── O erro ─────────
  parametro: {
    topic: 'O erro',
    title: 'Parâmetro, ou peso',
    body: (ctx) => {
      const [a, b] = lineOf(ctx);
      return `<p>A reta é um modelo de dois números: <b>b = ${num(b, 2)}</b> é o tempo do pedido médio, de ${MEAN_ITEMS} itens, e <b>a = ${num(a, 2)}</b> é quanto cada item a mais acrescenta. Esses números são os <mark>parâmetros</mark>, ou pesos.</p>
      <p>A forma da reta ninguém treina: foi escolhida antes. O que o treino procura são os valores de a e b. Um modelo de linguagem é a mesma história com bilhões de pesos no lugar de dois.</p>`;
    },
  },
  erro: {
    topic: 'O erro',
    title: 'Erro, ou perda',
    body: ({ d }) => `<p>Para cada pedido, veja o quanto a reta erra, eleve ao quadrado e tire a média: esse é o <mark>erro</mark>, que os textos técnicos chamam de perda (<i>loss</i>). Agora ele vale <b>${num(d.loss, 2)}</b>.</p>
      <p>O quadrado faz duas coisas: errar para cima ou para baixo conta igual, e errar muito pesa bem mais que errar pouco. Escolher essa medida é uma decisão: trocar a medida troca o que o modelo vai considerar “bom”.</p>`,
    math: () => tex('E = \\dfrac{1}{n}\\sum (\\text{previsto} - \\text{real})^2'),
  },

  // ───────── A descida ─────────
  inclinacao: {
    topic: 'A descida',
    title: 'Inclinação, ou derivada',
    body: ({ s, d }) => `<p>A <mark>derivada</mark> diz quanto o erro muda quando se mexe um pouquinho num número. Aqui, mexendo em ${d.land.names[0]}, a inclinação é <b>${num(d.grad[0], 2)}</b>: ${Math.abs(d.grad[0]) < 0.05 ? 'quase zero, o chão está plano' : d.grad[0] < 0 ? 'negativa, então aumentar esse número diminui o erro' : 'positiva, então aumentar esse número piora o erro'}.</p>
      <p>Na curva de “Um número” ela é a reta encostada na curva, no lugar da bola. ${s.mode === 'um' ? 'Mova a bola e veja a reta deitar perto do fundo.' : ''}</p>`,
  },
  gradiente: {
    topic: 'A descida',
    title: 'Gradiente',
    body: ({ d }) => `<p>Com vários números para ajustar, há uma inclinação para cada um. A lista delas é o <mark>gradiente</mark>. Agora ele é (${d.grad.map((g) => num(g, 2)).join('; ')}).</p>
      <p>O gradiente aponta para onde o erro mais <em>cresce</em>. A descida anda no sentido contrário. No mapa, isso é cruzar as curvas de nível em ângulo reto, morro abaixo.</p>`,
    math: () => tex('\\nabla E = \\left( \\dfrac{\\partial E}{\\partial a},\\; \\dfrac{\\partial E}{\\partial b} \\right)'),
  },
  taxa: {
    topic: 'A descida',
    title: 'Taxa de aprendizado',
    body: ({ s, d }) => `<p>A <mark>taxa</mark> multiplica a inclinação para dar o tamanho do passo. Está em <b>${num(s.rate, 3)}</b>. Pequena demais, a bola chega, mas leva passos sem fim. Grande demais, ela pula o fundo.</p>
      <p>${d.line ? `Nestes pedidos há um limite exato: acima de ${num(RATE_LIMIT, 3)}, cada pulo deixa o a mais longe do lugar certo que o anterior, e o erro acaba explodindo.${d.land.dims === 2 ? ' No começo ele ainda pode cair, por causa do b. E, se o a já estiver exatamente no lugar, não há pulo.' : ''}` : 'O limite depende de quão fechada é a cova: a mesma taxa pode servir numa e pular para fora de outra.'} Num modelo grande ninguém sabe o limite de antemão: experimenta-se, e costuma-se diminuir a taxa ao longo do treino.</p>`,
    math: ({ s, d }) => tex(`\\text{novo} = ${texNum(d.p[0])} - ${texNum(s.rate, 3)} \\times (${texNum(d.grad[0])}) = ${texNum(d.next[0])}`),
  },
  convergir: {
    topic: 'A descida',
    title: 'Convergir e parar',
    body: ({ d }) => `<p>Perto do fundo a inclinação some, e os passos também: a descida <mark>converge</mark>. ${d.line ? `O menor erro possível aqui é ${num(d.best.loss, 2)}, e não zero: nenhuma reta passa por todos os pontos.` : 'Aqui ela pode convergir em duas covas, e só uma é a mais funda.'}</p>
      <p>${d.line ? 'Esse resto não é defeito do treino. É o que o modelo escolhido não consegue explicar. Mais passos não resolvem; outro modelo ou outros dados, talvez.' : 'Convergir quer dizer que a bola parou, não que ela achou o melhor lugar.'}</p>`,
  },

  // ───────── A paisagem ─────────
  mapa: {
    topic: 'A paisagem',
    title: 'Curvas de nível',
    body: () => `<p>O mapa é a tigela vista de cima. Cada <mark>curva de nível</mark> liga os lugares de mesmo erro, como num mapa de montanha. De uma para a outra o erro sobe sempre o mesmo tanto; por isso curvas apertadas são ladeira forte, e afastadas, terreno suave.</p>
      <p>A figura em 3D serve para ver a forma. Para ler valores e posições, use o mapa: numa vista inclinada o olho se engana.</p>`,
  },
  covas: {
    topic: 'A paisagem',
    title: 'Mínimo local',
    body: () => `<p>A descida só enxerga a inclinação em volta. Num <mark>mínimo local</mark> ela é zero e o passo some, mesmo que exista um lugar mais fundo longe dali.</p>
      <p>Com uma reta e o erro ao quadrado isso não acontece: a tigela tem um fundo só. Redes neurais têm paisagens com muitas covas, morros e planícies. A superfície de “Duas covas” foi inventada para mostrar o efeito, não saiu de um modelo de verdade.</p>
      <p>Por isso, treinar duas vezes com pontos de partida sorteados pode dar dois modelos diferentes, com erros parecidos.</p>`,
  },
  sobreajuste: {
    topic: 'A paisagem',
    title: 'Descer demais: sobreajuste',
    body: () => `<p>Aqui a bola desce o erro dos <em>cinco pedidos do treino</em>. Um modelo com pesos demais para poucos dados consegue levar esse erro quase a zero decorando os exemplos, e aí erra nos pedidos novos: é o <mark>sobreajuste</mark>.</p>
      <p>Até uma reta erra, em média, mais em pedidos novos do que nos do treino, porque foi ajustada a eles. Num modelo com muitos pesos a diferença pode ser enorme. Por isso se separa uma parte dos dados que o treino nunca vê, e se mede o erro nela.</p>`,
  },

  // ───────── No trabalho ─────────
  treinar: {
    topic: 'No trabalho',
    title: 'Treinar um modelo',
    body: () => `<p><mark>Treinar</mark> é isto que você está fazendo: escolher uma forma de modelo, medir o erro nos dados, e ajustar os pesos passo a passo, contra o gradiente. É o princípio de qualquer rede neural.</p>
      <p>Num modelo de linguagem muda quase todo o resto: a forma do modelo, a quantidade de dados e as etapas de ajuste depois do treino principal. Lá os dados são textos, o erro mede o quanto ele se surpreende com a próxima palavra, e cada passo usa só um punhado de exemplos por vez, porque usar todos seria caro demais.</p>`,
  },
  dados: {
    topic: 'No trabalho',
    title: 'Dado errado, fundo errado',
    body: ({ d }) => `<p>Um único <mark>dado errado</mark> tira a tigela do lugar. Digitando 25 minutos onde eram 15, o fundo vai de a = 2 para a = 3,15${d.line ? `; nos pedidos de agora, ele está em a = ${num(d.best.at[0], 2)}` : ''}. A descida chega lá com a mesma confiança.</p>
      <p>O erro ao quadrado agrava: um valor muito fora puxa a reta com força. Antes de treinar, vale mais uma tarde conferindo os extremos do que uma semana trocando de modelo.</p>`,
  },
  trabalho: {
    topic: 'No trabalho',
    title: 'O que perguntar a um fornecedor',
    body: () => `<p>Quando alguém disser que “o modelo é treinado com os seus dados”, pergunte: <b>quais dados</b>, e quem conferiu? <b>Qual erro</b> o treino diminui, e ele é o que importa para o negócio? O resultado foi medido em <b>dados que o treino não viu</b>?</p>
      <p>E vale separar treinar de consultar: muitos produtos não ajustam peso nenhum, só buscam nos seus documentos na hora da pergunta. Custam, erram e se corrigem de jeitos diferentes.</p>`,
  },
};
