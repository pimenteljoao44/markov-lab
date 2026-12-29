// Desenha a figura de uma conta até o passo de agora. O que se lê nela e onde fica vêm de figure.js; aqui só há SVG.
import { escapeHtml } from '../../util.js';
import { figureOf, layout, shown } from '../figure.js';

const mid = (a, size) => a + size / 2;
const text = (cls, x, y, value, anchor = 'middle') => (value ? `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>` : '');
const box = (cls, x, y, w, h, inside) => `<g class="fg-piece ${cls}"><rect x="${x + 1}" y="${y + 1}" width="${w - 2}" height="${h - 2}" rx="4"/>${inside}</g>`;

function areaSvg(figure, g, now) {
  const [top, bottom] = [g.y[0], g.y.at(-1) + g.h.at(-1)];
  const middle = mid(top, bottom - top);
  let out = '';
  for (const c of now.cells) out += box(c.state, g.x[c.col], g.y[c.row], g.w[c.col], g.h[c.row], text('', mid(g.x[c.col], g.w[c.col]), mid(g.y[c.row], g.h[c.row]) + 5, c.text));
  if (now.left) {
    const { col, open, text: left, rest } = now.left;
    const x = g.x[col];
    const w = g.x.at(-1) + g.w.at(-1) - x;
    const fits = left.length * g.font * 0.62 < w - 6;
    out += box('left', x, top, w, bottom - top, rest ? text('', mid(x, w), middle - 4, 'sobra') + text('', mid(x, w), middle + 13, left) : text('', mid(x, w), middle + 5, fits ? left : ''));
    if (open) out += text('fg-side', mid(x, w), top - 10, '?');
  }
  now.across.forEach((a, k) => (out += text('fg-side', mid(g.x[k], g.w[k]), top - 10, a)));
  figure.down.forEach((d, k) => (out += text('fg-side', g.x[0] - 8, mid(g.y[k], g.h[k]) + 5, d.text, 'end')));
  return out;
}

function lineSvg(g, now) {
  const { base, points } = g;
  const [lo, hi] = [Math.min(...points), Math.max(...points)];
  const mark = (x, value, state) => `<g class="fg-mark ${state}"><circle cx="${x}" cy="${base}" r="5"/>${text('', x, base + 24, value)}</g>`;
  let [arcs, marks] = ['', mark(points[0], now.start, 'done')];
  now.jumps.forEach((j, k) => {
    const [a, b] = [points[k], points[k + 1]];
    const rise = Math.min(64, 26 + Math.abs(b - a) / 5);
    arcs += `<g class="fg-jump ${j.state}"><path d="M${a} ${base - 7} Q${mid(a, b - a)} ${base - 7 - 2 * rise} ${b} ${base - 7}"/>${text('', mid(a, b - a), base - rise - 13, j.text)}</g>`;
    if (j.state !== 'later') marks += mark(b, j.land, j.state);
  });
  return `<line class="fg-axis" x1="${Math.max(0, lo - 24)}" y1="${base}" x2="${Math.min(g.width, hi + 24)}" y2="${base}"/>${arcs}${marks}`;
}

/** Preenche `el` com a figura da folha neste passo. Escondido (largura zero), espera ser mostrado. */
export function drawFigure(el, sheet, step, { quiet = false } = {}) {
  const width = Math.floor(el.clientWidth);
  if (!width) return;
  const figure = figureOf(sheet);
  const now = shown(figure, sheet, step, { quiet });
  const g = figure.none ? null : layout(figure, width);
  if (!g) {
    el.innerHTML = `<p class="fg-say">${escapeHtml(figure.none ? now.say : 'Nesta largura os números da figura ficariam pequenos demais para ler.')}</p>`;
    return;
  }
  // A frase embaixo diz em palavras o que o desenho mostra; o desenho em si não é lido duas vezes.
  el.innerHTML = `
    <svg class="fg" width="${width}" height="${g.height}" viewBox="0 0 ${width} ${g.height}" style="font-size:${g.font}px" aria-hidden="true">${figure.type === 'line' ? lineSvg(g, now) : areaSvg(figure, g, now)}</svg>
    <p class="fg-say">${escapeHtml(now.say)}</p>
    ${g.stretched ? '<p class="fg-note">Fora de escala, para os números caberem.</p>' : ''}`;
}
