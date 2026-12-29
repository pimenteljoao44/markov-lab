// A superfície do erro em 3D, desenhada num canvas com projeção própria. Serve para ver a forma; os valores se leem no mapa.
// Gira com o dedo, com o mouse ou pelos botões.
import { num } from '../../util.js';
import { band, faces, project, toCube } from '../surface.js';
import { BANDS, INK, INK_SOFT, LINE, MARKER, crisp } from './palette.js';

const FONT = '600 12px "Atkinson Hyperlegible Mono", monospace';

export class Bowl {
  constructor(el, { onTurn }) {
    this.el = el;
    this.canvas = el.querySelector('canvas');
    let from = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      from = [e.clientX, e.clientY];
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!from) return;
      // No toque, para cima e para baixo é a página que rola: a altura da vista muda pelos botões.
      onTurn((e.clientX - from[0]) * 0.01, e.pointerType === 'touch' ? 0 : (e.clientY - from[1]) * 0.01);
      from = [e.clientX, e.clientY];
    });
    for (const end of ['pointerup', 'pointercancel']) this.canvas.addEventListener(end, () => (from = null));
  }

  /** `room`: a altura que há. */
  update(s, room = 420) {
    const { derived: d, camera } = s;
    const width = Math.floor(this.el.clientWidth);
    if (!width || !d.grid) return;
    const height = Math.round(Math.min(width * 0.9, room));
    const ctx = crisp(this.canvas, width, height);
    const { grid, land } = d;
    // O cubo inteiro cabe em qualquer giro: a largura e a altura não dependem de para onde ele está virado.
    const scale = Math.min(width / 1.72, height / (Math.cos(camera.pitch) + 1.62 * Math.sin(camera.pitch)));
    const at = (p) => {
      const q = project(p, camera);
      return [width / 2 + q.x * scale, height / 2 + q.y * scale];
    };
    const path = (points) => {
      ctx.beginPath();
      points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...p));
    };
    const cube = (p) => toCube(p, land.loss(p, d.orders), land.range, grid);

    // O chão: onde o mapa ficaria.
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 1;
    path([[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]].map(([x, y]) => at([x, y, -0.5])));
    ctx.stroke();

    ctx.lineJoin = 'round';
    for (const f of faces(grid, camera)) {
      path(f.corners.map((q) => [width / 2 + q.x * scale, height / 2 + q.y * scale]));
      ctx.closePath();
      ctx.fillStyle = BANDS[band(f.value, grid.cuts)];
      ctx.fill();
      ctx.strokeStyle = 'rgba(31,42,68,.13)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
    }
    // As mesmas curvas do mapa, na altura delas.
    ctx.strokeStyle = 'rgba(31,42,68,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const { cut, segments } of grid.lines) {
      const z = (cut - grid.min) / (grid.max - grid.min) - 0.5;
      for (const [a, b] of segments) {
        ctx.moveTo(...at([a[0] - 0.5, a[1] - 0.5, z]));
        ctx.lineTo(...at([b[0] - 0.5, b[1] - 0.5, z]));
      }
    }
    ctx.stroke();

    this.axes(ctx, at, land);

    // O caminho da bola, só no pedaço que se vê.
    const visible = (p) => p.every((v, i) => v >= land.range[i][0] && v <= land.range[i][1]);
    const trail = d.trail.filter(visible);
    if (trail.length > 1) {
      path(trail.map((p) => at(cube(p))));
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = INK;
      for (const p of trail.slice(-40)) {
        ctx.beginPath();
        ctx.arc(...at(cube(p)), 2.2, 0, 7);
        ctx.fill();
      }
    }
    if (visible(d.p)) {
      const c = cube(d.p);
      // Um fio até o chão: sem ele não se sabe em cima de que ponto a bola está.
      path([at(c), at([c[0], c[1], -0.5])]);
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = INK_SOFT;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(...at(c), 7, 0, 7);
      ctx.fillStyle = MARKER;
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    this.canvas.setAttribute('aria-label', `Superfície do erro em 3D. A bola está em ${land.names.map((n, i) => `${n} igual a ${num(d.p[i], 2)}`).join(' e ')}, com erro ${num(d.loss, 2)}${visible(d.p) ? '' : ', fora do pedaço que aparece'}.`);
  }

  /** Os nomes dos eixos, nos lados do chão que estão mais perto de quem olha. */
  axes(ctx, at, land) {
    ctx.font = FONT;
    ctx.fillStyle = INK_SOFT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lower = (p, q) => (at(p)[1] > at(q)[1] ? p : q);
    const x = lower([0, -0.62, -0.5], [0, 0.62, -0.5]);
    const y = lower([-0.62, 0, -0.5], [0.62, 0, -0.5]);
    ctx.fillText(land.names[0], ...at(x));
    ctx.fillText(land.names[1], ...at(y));
    for (const [i, side] of [[0, x], [1, y]]) {
      for (const [k, v] of [[-0.5, land.range[i][0]], [0.5, land.range[i][1]]]) ctx.fillText(num(v, 0).replace('-', '−'), ...at(i ? [side[0], k * 0.92, -0.5] : [k * 0.92, side[1], -0.5]));
    }
  }
}
