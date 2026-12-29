// "Um número": o erro como uma curva, a bola em cima dela e a reta encostada, que é a inclinação daquele lugar.
import { num } from '../../util.js';

const PAD = { left: 40, right: 14, top: 14, bottom: 34 };
const sign = (v) => String(v).replace('-', '−');

export class Curve {
  constructor(el, { onDrop }) {
    this.el = el;
    this.svg = el.querySelector('svg');
    this.svg.innerHTML = '<g data-axes></g><path class="gr-curve" data-curve fill="none"/><path class="gr-tangent" data-tangent/><path class="gr-trail" data-trail fill="none"/><g data-dots></g><g data-arrow></g><g class="gr-ball" data-ball tabindex="0" role="slider"><circle class="hit" r="22"/><circle class="gr-dot" r="8"/></g><text class="gr-ax" data-slope text-anchor="middle"></text>';
    this.ball = this.svg.querySelector('[data-ball]');
    const place = (e) => onDrop([this.toA(e.clientX - this.svg.getBoundingClientRect().left)]);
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
      const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (!move) return;
      e.preventDefault();
      onDrop([this.a + move * (e.shiftKey ? 0.5 : 0.1)]);
    });
  }

  toA(px) {
    return this.lo + ((px - PAD.left) / this.w) * (this.hi - this.lo);
  }

  /** `room`: a altura que há. */
  update(s, room = 400) {
    const { derived: d } = s;
    const width = Math.floor(this.el.clientWidth);
    if (!width || d.land.dims !== 1) return;
    const height = Math.round(Math.max(210, Math.min(width * 0.62, room)));
    [this.lo, this.hi] = d.land.range[0];
    this.a = d.p[0];
    this.w = width - PAD.left - PAD.right;
    const h = height - PAD.top - PAD.bottom;
    const f = (a) => d.land.loss([a], d.orders);
    const top = Math.max(f(this.lo), f(this.hi));
    const X = (a) => PAD.left + ((a - this.lo) / (this.hi - this.lo)) * this.w;
    const Y = (e) => PAD.top + h - (e / top) * h;
    const $ = (name) => this.svg.querySelector(`[data-${name}]`);
    this.svg.setAttribute('width', width);
    this.svg.setAttribute('height', height);
    this.svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const ticks = Array.from({ length: this.hi - this.lo + 1 }, (_, k) => this.lo + k);
    const marks = [0, 10, 20, 30, 40, 50, 60].filter((v) => v <= top);
    $('axes').innerHTML = `${marks.map((v) => `<path class="gr-grid" d="M${PAD.left} ${Y(v)}H${width - PAD.right}"/><text class="gr-tick" x="${PAD.left - 6}" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${ticks.map((v) => `<text class="gr-tick" x="${X(v)}" y="${PAD.top + h + 16}" text-anchor="middle">${sign(v)}</text>`).join('')}<text class="gr-ax" x="${width - PAD.right}" y="${height - 4}" text-anchor="end">a (minutos por item)</text><text class="gr-ax" x="${PAD.left + 20}" y="${PAD.top + 10}">erro</text>`;
    const curve = Array.from({ length: 81 }, (_, k) => this.lo + ((this.hi - this.lo) * k) / 80);
    $('curve').setAttribute('d', `M${curve.map((a) => `${X(a).toFixed(1)} ${Y(f(a)).toFixed(1)}`).join('L')}`);

    const inside = this.a >= this.lo && this.a <= this.hi;
    const here = [X(Math.min(this.hi, Math.max(this.lo, this.a))), inside ? Y(d.loss) : PAD.top];
    this.ball.setAttribute('transform', `translate(${here[0].toFixed(1)} ${here[1].toFixed(1)})`);
    this.ball.classList.toggle('out', !inside);
    this.ball.setAttribute('aria-label', 'Bola na curva do erro. Use as setas para mudar a.');
    for (const [k, v] of [['min', this.lo], ['max', this.hi], ['now', Math.min(this.hi, Math.max(this.lo, this.a)).toFixed(2)]]) this.ball.setAttribute(`aria-value${k}`, v);
    this.ball.setAttribute('aria-valuetext', `a ${sign(num(this.a, 2))}, erro ${num(d.loss, 2)}${inside ? '' : ', fora do gráfico'}`);

    // A reta encostada: do mesmo comprimento na tela qualquer que seja a inclinação.
    const slope = d.grad[0];
    const [dx, dy] = [this.w / (this.hi - this.lo), (-slope * h) / top];
    const k = 70 / Math.hypot(dx, dy);
    $('tangent').setAttribute('d', inside ? `M${here[0] - dx * k} ${here[1] - dy * k}L${here[0] + dx * k} ${here[1] + dy * k}` : '');
    const label = $('slope');
    label.textContent = inside ? `inclinação ${sign(num(slope, 1))}` : 'fora do gráfico';
    label.setAttribute('x', Math.min(width - 80, Math.max(PAD.left + 80, here[0])));
    label.setAttribute('y', here[1] < 60 ? here[1] + 34 : here[1] - 20);

    const seen = d.trail.filter(([a]) => a >= this.lo && a <= this.hi).map(([a]) => [X(a), Y(f(a))]);
    $('trail').setAttribute('d', seen.length > 1 ? `M${seen.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}` : '');
    $('dots').innerHTML = seen.length > 1 ? seen.slice(-60).map(([x, y]) => `<circle class="gr-step" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`).join('') : '';
    // No eixo, o próximo passo: é a que se anda, para o lado.
    const to = X(Math.min(this.hi, Math.max(this.lo, d.next[0])));
    const base = PAD.top + h - 5;
    const dir = Math.sign(to - here[0]);
    $('arrow').innerHTML = inside && Math.abs(to - here[0]) > 6 ? `<path class="gr-arrow" d="M${here[0]} ${base}H${to}M${to - 8 * dir} ${base - 5}L${to} ${base}L${to - 8 * dir} ${base + 5}"/><path class="gr-drop" d="M${here[0]} ${here[1] + 9}V${base}"/>` : '';
  }
}
