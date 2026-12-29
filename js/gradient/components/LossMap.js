// O mapa: a mesma superfície vista de cima, com curvas de nível. É nele que se lê a posição e se solta a bola,
// arrastando, tocando ou com as setas do teclado.
import { num } from '../../util.js';
import { band } from '../surface.js';
import { BANDS, INK, crisp } from './palette.js';

const PAD = { left: 34, right: 10, top: 10, bottom: 30 };
/** Tamanho do bloco de cor, em pixels: menor que isso não se nota, e custaria mais. */
const BLOCK = 3;
const sign = (v) => String(v).replace('-', '−');

export class LossMap {
  constructor(el, { onDrop }) {
    this.el = el;
    this.canvas = el.querySelector('canvas');
    this.svg = el.querySelector('svg');
    this.onDrop = onDrop;
    this.painted = '';
    this.svg.innerHTML = '<defs><clipPath id="gr-map-clip"><rect data-clip/></clipPath></defs><g data-axes></g><g clip-path="url(#gr-map-clip)"><path class="gr-trail" data-trail fill="none"/><g data-dots></g><g data-best></g></g><g data-arrow></g><g class="gr-ball" data-ball tabindex="0" role="slider"><circle class="hit" r="22"/><circle class="gr-dot" r="8"/></g>';
    this.ball = this.svg.querySelector('[data-ball]');
    const place = (e) => {
      const box = this.svg.getBoundingClientRect();
      this.onDrop(this.toPoint(e.clientX - box.left, e.clientY - box.top));
    };
    let [dragging, touch] = [false, false];
    this.svg.addEventListener('pointerdown', (e) => {
      // No toque, só quem pega a bola arrasta; o resto do desenho deixa a página rolar, e um toque curto solta a bola ali.
      touch = e.pointerType === 'touch';
      if (touch && !e.target.closest('[data-ball]')) return;
      dragging = true;
      this.svg.setPointerCapture(e.pointerId);
      place(e);
      this.ball.focus({ preventScroll: true });
    });
    this.svg.addEventListener('pointermove', (e) => dragging && place(e));
    this.svg.addEventListener('click', (e) => touch && !e.target.closest('[data-ball]') && place(e));
    for (const end of ['pointerup', 'pointercancel']) this.svg.addEventListener(end, () => (dragging = false));
    this.ball.addEventListener('keydown', (e) => {
      const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
      if (!move) return;
      e.preventDefault();
      const by = e.shiftKey ? 0.5 : 0.1;
      this.onDrop(this.p.map((v, i) => v + move[i] * by));
    });
  }

  toPoint(px, py) {
    const [[x0, x1], [y0, y1]] = this.range;
    return [x0 + ((px - PAD.left) / this.side) * (x1 - x0), y1 - ((py - PAD.top) / this.side) * (y1 - y0)];
  }

  /** `room`: a altura que há. O mapa é quadrado, então ela também limita a largura. */
  update(s, room = 440) {
    const { derived: d } = s;
    const width = Math.floor(Math.min(this.el.clientWidth, room - PAD.top - PAD.bottom + PAD.left + PAD.right));
    if (!width || !d.grid) return;
    this.range = d.land.range;
    this.side = width - PAD.left - PAD.right;
    this.p = d.p;
    const height = this.side + PAD.top + PAD.bottom;
    const key = `${s.mode}|${s.bad}|${width}`;
    if (key !== this.painted) this.paint(d, width, height);
    this.painted = key;

    const [[x0, x1], [y0, y1]] = this.range;
    const at = (p) => [PAD.left + ((p[0] - x0) / (x1 - x0)) * this.side, PAD.top + ((y1 - p[1]) / (y1 - y0)) * this.side];
    const $ = (name) => this.svg.querySelector(`[data-${name}]`);
    // Fora do mapa o caminho é cortado na borda, e a bola para nela: some daqui, mas o painel continua dizendo onde está.
    const [w, h] = [PAD.left + this.side, PAD.top + this.side];
    const cut = ([x, y]) => [Math.min(w + 400, Math.max(PAD.left - 400, x)), Math.min(h + 400, Math.max(PAD.top - 400, y))];
    const pts = d.trail.map((p) => cut(at(p)));
    $('trail').setAttribute('d', pts.length > 1 ? `M${pts.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}` : '');
    $('dots').innerHTML = pts.length > 1 ? pts.slice(-60).map(([x, y]) => `<circle class="gr-step" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.4"/>`).join('') : '';
    const [bx, by] = at(d.best.at);
    $('best').innerHTML = `<path class="gr-best" d="M${bx - 6} ${by}h12M${bx} ${by - 6}v12"/>`;
    const [x, y] = at(d.p);
    const out = x < PAD.left - 1 || x > w + 1 || y < PAD.top - 1 || y > h + 1;
    const edge = [Math.min(w, Math.max(PAD.left, x)), Math.min(h, Math.max(PAD.top, y))];
    this.ball.setAttribute('transform', `translate(${edge[0].toFixed(1)} ${edge[1].toFixed(1)})`);
    this.ball.classList.toggle('out', out);
    this.ball.setAttribute('aria-label', 'Bola no mapa do erro. Use as setas para mudar de lugar.');
    for (const [k, v] of [['min', 0], ['max', Math.ceil(d.grid.max)], ['now', Math.min(d.grid.max, d.loss).toFixed(2)]]) this.ball.setAttribute(`aria-value${k}`, v);
    this.ball.setAttribute('aria-valuetext', `${d.land.names.map((n, i) => `${n} ${sign(num(d.p[i], 2))}`).join(', ')}, erro ${num(d.loss, 2)}${out ? ', fora do mapa' : ''}`);
    this.arrow($('arrow'), at, d, out);
  }

  /** Para onde o próximo passo leva: a seta contrária à inclinação. */
  arrow(el, at, d, out) {
    const [a, b] = [at(d.p), at(d.next)];
    const size = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (out || size < 16) return (el.innerHTML = '');
    // Um passo enorme sairia do mapa: a seta mostra a direção e para em 90 pixels.
    const t = Math.min(1, 90 / size);
    const end = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const turn = Math.atan2(end[1] - a[1], end[0] - a[0]);
    const wing = (k) => `${(end[0] - 9 * Math.cos(turn + k)).toFixed(1)} ${(end[1] - 9 * Math.sin(turn + k)).toFixed(1)}`;
    el.innerHTML = `<path class="gr-arrow" d="M${a.map((v) => v.toFixed(1)).join(' ')}L${end.map((v) => v.toFixed(1)).join(' ')}M${wing(0.45)}L${end.map((v) => v.toFixed(1)).join(' ')}L${wing(-0.45)}"/>`;
  }

  /** O erro de algumas curvas, escrito em cima delas: sem isso o mapa mostra a forma e não o valor. */
  numbers(ctx, { land, grid, best, orders }, side) {
    const [[x0, x1], [y0, y1]] = land.range;
    const [dx, dy] = land.labels;
    ctx.font = '600 11px "Atkinson Hyperlegible Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    let last = -Infinity;
    for (const cut of grid.cuts) {
      // Do fundo para fora, o primeiro lugar em que o erro chega ao nível.
      let t = 0;
      while (land.loss([best.at[0] + dx * t, best.at[1] + dy * t], orders) < cut) t += 0.01;
      const [px, py] = [PAD.left + ((best.at[0] + dx * t - x0) / (x1 - x0)) * side, PAD.top + ((y1 - best.at[1] - dy * t) / (y1 - y0)) * side];
      const along = t * (side / (x1 - x0));
      if (px > PAD.left + side - 10 || py < PAD.top + 24 || along - last < 24) continue;
      last = along;
      ctx.strokeStyle = 'rgba(255,255,255,.92)';
      ctx.lineWidth = 4;
      ctx.strokeText(num(cut, cut % 1 ? 1 : 0), px, py);
      ctx.fillStyle = INK;
      ctx.fillText(num(cut, cut % 1 ? 1 : 0), px, py);
    }
  }

  paint(d, width, height) {
    const ctx = crisp(this.canvas, width, height);
    const { land, grid } = d;
    const [[x0, x1], [y0, y1]] = land.range;
    const { side } = this;
    for (let py = 0; py < side; py += BLOCK) {
      for (let px = 0; px < side; px += BLOCK) {
        const p = [x0 + ((px + BLOCK / 2) / side) * (x1 - x0), y1 - ((py + BLOCK / 2) / side) * (y1 - y0)];
        ctx.fillStyle = BANDS[band(land.loss(p, d.orders), grid.cuts)];
        ctx.fillRect(PAD.left + px, PAD.top + py, Math.min(BLOCK, side - px) + 0.4, Math.min(BLOCK, side - py) + 0.4);
      }
    }
    ctx.strokeStyle = 'rgba(31,42,68,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const at = ([u, v]) => [PAD.left + u * side, PAD.top + side - v * side];
    for (const { segments } of grid.lines) {
      for (const [a, b] of segments) {
        ctx.moveTo(...at(a));
        ctx.lineTo(...at(b));
      }
    }
    ctx.stroke();
    this.numbers(ctx, d, side);
    this.svg.setAttribute('width', width);
    this.svg.setAttribute('height', height);
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    for (const [k, v] of Object.entries({ x: PAD.left, y: PAD.top, width: side, height: side })) this.svg.querySelector('[data-clip]').setAttribute(k, v);
    const ticks = (lo, hi) => {
      const by = hi - lo > 7 ? 2 : 1;
      return Array.from({ length: Math.floor((hi - Math.ceil(lo)) / by) + 1 }, (_, k) => Math.ceil(lo) + k * by);
    };
    const [w, h] = [PAD.left + side, PAD.top + side];
    this.svg.querySelector('[data-axes]').innerHTML = `<rect class="gr-frame" x="${PAD.left}" y="${PAD.top}" width="${side}" height="${side}"/>${ticks(x0, x1).map((v) => `<text class="gr-tick" x="${PAD.left + ((v - x0) / (x1 - x0)) * side}" y="${h + 14}" text-anchor="middle">${sign(v)}</text>`).join('')}${ticks(y0, y1).map((v) => `<text class="gr-tick" x="${PAD.left - 6}" y="${PAD.top + ((y1 - v) / (y1 - y0)) * side + 4}" text-anchor="end">${sign(v)}</text>`).join('')}<text class="gr-ax" x="${w}" y="${h + 27}" text-anchor="end">${land.names[0]}</text><text class="gr-ax" x="${PAD.left + 6}" y="${PAD.top + 16}">${land.names[1]}</text>`;
  }
}
