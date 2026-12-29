// Desenha a figura de uma conta até o passo de agora. Quem sabe geometria e frase é figure.js; aqui só há SVG.
import { escapeHtml } from '../../util.js';
import { caption, figureOf, layout, pieceState, remaining } from '../figure.js';

const mid = (a, size) => a + size / 2;
const text = (cls, x, y, value, anchor = 'middle') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${value}</text>`;

function areaSvg(figure, g, step, quiet) {
  const [top, bottom] = [g.y[0], g.y.at(-1) + g.h.at(-1)];
  const right = g.x.at(-1) + g.w.at(-1);
  let out = '';
  for (const p of figure.pieces) {
    const state = pieceState(p, step);
    // Na divisão a largura é a resposta: a faixa só existe depois de tirada.
    if (figure.grow && state === 'later') continue;
    out += `<g class="fg-piece ${state}"><rect x="${g.x[p.col] + 1}" y="${g.y[p.row] + 1}" width="${g.w[p.col] - 2}" height="${g.h[p.row] - 2}" rx="4"/>${state === 'later' ? '' : text('', mid(g.x[p.col], g.w[p.col]), mid(g.y[p.row], g.h[p.row]) + 5, p.text)}</g>`;
  }
  if (figure.grow) {
    const drawn = figure.pieces.filter((p) => step >= p.from).length;
    const over = drawn === figure.pieces.length;
    const x = over ? right : g.x[drawn];
    const w = right + g.extra - x;
    const left = remaining(figure, step);
    if (w > 0) {
      out += `<g class="fg-piece left"><rect x="${x + 1}" y="${top + 1}" width="${w - 2}" height="${bottom - top - 2}" rx="4"/>`;
      if (over && left !== null) out += text('', mid(x, w), mid(top, bottom - top) - 4, 'sobra') + text('', mid(x, w), mid(top, bottom - top) + 13, left);
      else if (left !== null && !(quiet && drawn) && left.length * g.font * 0.62 < w - 6) out += text('', mid(x, w), mid(top, bottom - top) + 5, left);
      out += `</g>${over ? '' : text('fg-side', mid(x, w), top - 10, '?')}`;
    }
  }
  figure.across.forEach((a, k) => {
    if (!figure.grow || pieceState(figure.pieces[k], step) !== 'later') out += text('fg-side', mid(g.x[k], g.w[k]), top - 10, a.text);
  });
  figure.down.forEach((d, k) => (out += text('fg-side', g.x[0] - 8, mid(g.y[k], g.h[k]) + 5, d.text, 'end')));
  return out;
}

function lineSvg(figure, g, step) {
  const { base, points } = g;
  const [lo, hi] = [Math.min(...points), Math.max(...points)];
  const mark = (x, value, state) => `<g class="fg-mark ${state}"><circle cx="${x}" cy="${base}" r="5"/>${text('', x, base + 24, value)}</g>`;
  let [arcs, marks] = ['', mark(points[0], figure.start.text, 'done')];
  figure.pieces.forEach((p, k) => {
    const state = pieceState(p, step);
    const [a, b] = [points[k], points[k + 1]];
    const rise = Math.min(64, 26 + Math.abs(b - a) / 5);
    arcs += `<g class="fg-jump ${state}"><path d="M${a} ${base - 7} Q${mid(a, b - a)} ${base - 7 - 2 * rise} ${b} ${base - 7}"/>${state === 'later' ? '' : text('', mid(a, b - a), base - rise - 13, p.text)}</g>`;
    if (state !== 'later') marks += mark(b, p.land.text, state);
  });
  return `<line class="fg-axis" x1="${Math.max(0, lo - 24)}" y1="${base}" x2="${Math.min(g.width, hi + 24)}" y2="${base}"/>${arcs}${marks}`;
}

/** Preenche `el` com a figura da folha neste passo. Escondido (largura zero), espera ser mostrado. */
export function drawFigure(el, sheet, step, { quiet = false } = {}) {
  const width = Math.floor(el.clientWidth);
  if (!width) return;
  const figure = figureOf(sheet);
  const g = figure.none ? null : layout(figure, width);
  if (!g) {
    el.innerHTML = `<p class="fg-say">${escapeHtml(figure.none || 'Nesta largura os números da figura ficariam pequenos demais para ler.')}</p>`;
    return;
  }
  // A frase embaixo diz em palavras o que o desenho mostra; o desenho em si não é lido duas vezes.
  el.innerHTML = `
    <svg class="fg" width="${width}" height="${g.height}" viewBox="0 0 ${width} ${g.height}" style="font-size:${g.font}px" aria-hidden="true">${figure.type === 'line' ? lineSvg(figure, g, step) : areaSvg(figure, g, step, quiet)}</svg>
    <p class="fg-say">${escapeHtml(caption(figure, sheet, step, { quiet }))}</p>
    ${g.stretched ? '<p class="fg-note">Fora de escala, para os números caberem.</p>' : ''}`;
}
