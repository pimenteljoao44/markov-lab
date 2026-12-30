// Os dois desenhos dos envelopes: a multidão de quadradinhos, um por cliente, e a régua com um ponto por envelope.
// Nenhum deles é a única fonte de um número: o texto ao lado diz tudo o que eles mostram.
import { mulberry32 } from '../../math/rng.js';

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Que cliente cai primeiro, sempre na mesma ordem espalhada: em fila, pareceria que os primeiros da lista é que caem. */
function shuffled(n) {
  const rand = mulberry32(n);
  const list = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Pinta a multidão: `before` já tinham caído, `now` é o total deste mês. */
export function drawCrowd(canvas, total, before, now) {
  const width = canvas.parentElement.clientWidth;
  if (!width) return;
  const cols = total > 200 ? 80 : 20;
  const cell = Math.min(26, Math.floor(width / cols));
  const [w, h] = [cols * cell, Math.ceil(total / cols) * cell];
  const ratio = window.devicePixelRatio || 1;
  Object.assign(canvas, { width: w * ratio, height: h * ratio });
  Object.assign(canvas.style, { width: `${w}px`, height: `${h}px` });
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const gap = cell > 8 ? 3 : 1;
  const [off, old, fresh] = [css('--line'), css('--ink'), css('--blue')];
  shuffled(total).forEach((place, k) => {
    ctx.fillStyle = k < before ? old : k < now ? fresh : off;
    ctx.fillRect((place % cols) * cell, Math.floor(place / cols) * cell, cell - gap, cell - gap);
  });
}

/** Até onde vai a régua, em "de cada 100". Um envelope pequeno de muito azar encosta no fim dela. */
export const RULER_MAX = 35;
const at = (v) => `${(Math.min(v, RULER_MAX) / RULER_MAX) * 100}%`;

export const rulerAxis = () => `<div class="ev-axis" aria-hidden="true">${[0, 5, 10, 15, 20, 25, 30, 35].map((v) => `<span style="left:${at(v)}">${v}</span>`).join('')}</div>`;

/**
 * Uma linha da régua: a faixa, o centro e um ponto por envelope, empilhados onde se repetem.
 * band e results em clientes; a régua é sempre a mesma, em "de cada 100", para as linhas se compararem.
 */
export function rulerRow({ label, clients, band, results = [], mark = null, center = null }) {
  const share = (n) => (100 * n) / clients;
  const bin = Math.max(0.5, 100 / clients); // pontos a menos de meio ponto um do outro ocupam a mesma pilha
  const piles = new Map();
  const dots = results
    .map((n) => {
      const x = Math.round(share(n) / bin) * bin;
      const level = piles.get(x) || 0;
      piles.set(x, level + 1);
      return `<i class="ev-dot" style="left:${at(x)};bottom:${3 + level * 6}px"></i>`;
    })
    .join('');
  const height = Math.max(26, 10 + Math.max(0, ...piles.values()) * 6);
  return `<div class="ev-row"><p class="ev-label">${label}</p>
    <div class="ev-track" style="height:${height}px" aria-hidden="true">
      ${band ? `<i class="ev-band" style="left:${at(share(band.lo))};width:calc(${at(share(band.hi))} - ${at(share(band.lo))})"></i>` : ''}
      ${center === null ? '' : `<i class="ev-center" style="left:${at(center)}"></i>`}
      ${dots}${mark === null ? '' : `<i class="ev-mark" style="left:${at(share(mark))}"></i>`}
    </div></div>`;
}
