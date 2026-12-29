// Os pedidos e a reta: é aqui que se vê o que os números a e b querem dizer, e o quanto a reta erra em cada pedido.
import { num } from '../../util.js';
import { MEAN_ITEMS, predict } from '../engine.js';

const [W, H] = [330, 210];
const PAD = { left: 30, right: 10, top: 10, bottom: 32 };
const X = (items) => PAD.left + ((items - 0) / 8) * (W - PAD.left - PAD.right);
const Y = (minutes) => H - PAD.bottom - (minutes / 28) * (H - PAD.top - PAD.bottom);

/** O gráfico como texto SVG, para os pedidos e a reta de agora. */
export function pointsSvg({ orders, line, bad }) {
  const grid = [0, 10, 20].map((v) => `<path class="gr-grid" d="M${PAD.left} ${Y(v)}H${W - PAD.right}"/><text class="gr-tick" x="${PAD.left - 5}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('');
  const ticks = [2, 4, 6, 8].map((v) => `<text class="gr-tick" x="${X(v)}" y="${H - PAD.bottom + 14}" text-anchor="middle">${v}</text>`).join('');
  const sticks = orders.map((o) => `<path class="gr-miss" d="M${X(o.items)} ${Y(o.minutes)}V${Y(predict(line, o.items)).toFixed(1)}"/>`).join('');
  const dots = orders.map((o, i) => `<circle class="gr-order ${bad && i === orders.length - 1 ? 'bad' : ''}" cx="${X(o.items)}" cy="${Y(o.minutes)}" r="5.5"/>`).join('');
  return `<svg class="gr-points" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><clipPath id="gr-clip"><rect x="${PAD.left}" y="${PAD.top}" width="${W - PAD.left - PAD.right}" height="${H - PAD.top - PAD.bottom}"/></clipPath></defs>${grid}${ticks}
    <text class="gr-ax" x="${W - PAD.right}" y="${H - 3}" text-anchor="end">itens do pedido</text><text class="gr-ax" x="${PAD.left + 5}" y="${PAD.top + 9}">minutos</text>
    <g clip-path="url(#gr-clip)">${sticks}<path class="gr-line" d="M${X(0)} ${Y(predict(line, 0)).toFixed(1)}L${X(8)} ${Y(predict(line, 8)).toFixed(1)}"/></g>${dots}</svg>`;
}

/** Uma linha por pedido: o que a reta diz, o que foi, e o quanto errou. */
export const missesOf = (orders, line) => orders.map((o) => ({ ...o, said: predict(line, o.items), miss: predict(line, o.items) - o.minutes, arm: o.items - MEAN_ITEMS }));

export const readLine = ([a, b]) => `Pedido de ${MEAN_ITEMS} itens: ${num(b, 1).replace('-', '−')} min. Cada item a mais: ${num(a, 1).replace('-', '−')} min.`;
