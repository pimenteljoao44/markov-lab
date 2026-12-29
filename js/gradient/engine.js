// Motor do laboratório de gradiente: o erro de uma reta, a inclinação dele e a descida, passo a passo.
// Tudo é função pura. Os números foram escolhidos para dar conta de cabeça: a reta que menos erra é "2 minutos por item,
// 10 minutos no pedido médio", e isso se confere com lápis.

/** Pedidos conferidos: quantos itens tinham e quantos minutos levaram. */
export const ORDERS = [
  { items: 1, minutes: 5 },
  { items: 2, minutes: 4 },
  { items: 4, minutes: 11 },
  { items: 6, minutes: 15 },
  { items: 7, minutes: 15 },
];
/** O tamanho do pedido médio. A reta é escrita em volta dele: b é o tempo do pedido médio, a é o que cada item a mais soma. */
export const MEAN_ITEMS = 4;
/** O último pedido digitado errado: 25 minutos no lugar de 15. */
export const BAD_MINUTES = 25;

export const ordersWith = (bad) => (bad ? [...ORDERS.slice(0, -1), { ...ORDERS.at(-1), minutes: BAD_MINUTES }] : ORDERS);

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

/** O que a reta diz para um pedido. */
export const predict = ([a, b], items) => a * (items - MEAN_ITEMS) + b;

/** Erro médio: a média dos quadrados do quanto a reta erra em cada pedido. */
export const lineLoss = (p, orders) => mean(orders.map((o) => (predict(p, o.items) - o.minutes) ** 2));

/** A inclinação do erro em a e em b: para que lado, e com que força, cada pedido puxa a reta. */
export const lineGrad = (p, orders) => [
  2 * mean(orders.map((o) => (predict(p, o.items) - o.minutes) * (o.items - MEAN_ITEMS))),
  2 * mean(orders.map((o) => predict(p, o.items) - o.minutes)),
];

/** O fundo da tigela, pela conta fechada: só existe porque o modelo é uma reta. */
export function lineBest(orders) {
  const xs = orders.map((o) => o.items - MEAN_ITEMS);
  const [mx, my] = [mean(xs), mean(orders.map((o) => o.minutes))];
  const a = mean(xs.map((x, i) => (x - mx) * (orders[i].minutes - my))) / mean(xs.map((x) => (x - mx) ** 2));
  return [a, my - a * mx];
}

// Duas covas: uma superfície inventada, para mostrar o que a tigela não mostra. A da esquerda é a mais funda.
const pitLoss = ([x, y]) => (x * x - 4) ** 2 / 8 + 0.6 * x + y * y + 3;
const pitGrad = ([x, y]) => [(x * (x * x - 4)) / 2 + 0.6, 2 * y];

/** Onde a inclinação em x some, por aproximação de Newton a partir de um palpite. */
function pitAt(x) {
  for (let i = 0; i < 40; i++) x -= ((x * (x * x - 4)) / 2 + 0.6) / ((3 * x * x - 4) / 2);
  return x;
}
export const PITS = { deep: [pitAt(-2), 0], shallow: [pitAt(2), 0] };

/** No modo de um número, o tempo do pedido médio já está certo e só falta achar a. */
const KNOWN_B = 10;

/**
 * As três paisagens. `range` é o pedaço que se vê, com o mesmo tamanho nos dois eixos: só assim a descida cruza as curvas
 * de nível em ângulo reto também na tela; `every`, de quanto em quanto sobem as curvas de nível, e `labels`, para que lado do fundo ficam os números delas;
 * `start`, onde a bola nasce; `loss` e `grad` recebem o ponto e os pedidos.
 */
export const LANDS = {
  um: {
    dims: 1,
    names: ['a'],
    range: [[-1, 5]],
    start: [0],
    loss: ([a], orders) => lineLoss([a, KNOWN_B], orders),
    grad: ([a], orders) => [lineGrad([a, KNOWN_B], orders)[0]],
    line: ([a]) => [a, KNOWN_B],
  },
  dois: {
    dims: 2,
    names: ['a', 'b'],
    range: [[-2, 6], [6, 14]],
    every: 10,
    labels: [1, 0],
    start: [-1, 7],
    loss: lineLoss,
    grad: lineGrad,
    line: (p) => p,
  },
  covas: {
    dims: 2,
    names: ['peso 1', 'peso 2'],
    range: [[-3, 3], [-3, 3]],
    every: 1.5,
    first: 3,
    labels: [0, 1],
    start: [0.6, 1.8],
    loss: (p) => pitLoss(p),
    grad: (p) => pitGrad(p),
    line: null,
  },
};

/** O menor erro que existe na paisagem, e onde. */
export function bottom(id, orders) {
  if (id === 'covas') return { at: PITS.deep, loss: pitLoss(PITS.deep) };
  const at = id === 'um' ? [lineGradRoot(orders)] : lineBest(orders);
  return { at, loss: LANDS[id].loss(at, orders) };
}
/** Com b preso em 10, o melhor a é onde a inclinação em a é zero. Ela é uma reta em a: dois pontos bastam. */
function lineGradRoot(orders) {
  const [g0, g1] = [0, 1].map((a) => lineGrad([a, KNOWN_B], orders)[0]);
  return g0 / (g0 - g1);
}

/** Erro acima disto: a descida explodiu, e continuar só produziria números sem sentido. */
export const BLOWN = 1e6;

/** Um passo: cada número anda contra a inclinação dele, na medida da taxa. */
export function step(id, p, rate, orders) {
  const g = LANDS[id].grad(p, orders);
  return p.map((v, i) => v - rate * g[i]);
}

/** Vários passos. Para antes se explodir; devolve todos os pontos, com o de partida. */
export function descend(id, p, rate, orders, n) {
  const path = [p];
  for (let i = 0; i < n && LANDS[id].loss(path.at(-1), orders) < BLOWN; i++) path.push(step(id, path.at(-1), rate, orders));
  return path;
}

/** A partir de que taxa a descida deixa de convergir perto do fundo: 2 dividido pela maior curvatura. */
export const RATE_LIMIT = 2 / (2 * mean(ORDERS.map((o) => (o.items - MEAN_ITEMS) ** 2)));
