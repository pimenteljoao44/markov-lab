// Geometria compartilhada entre o SVG (setas) e o Canvas (partículas):
// as partículas percorrem exatamente a mesma curva desenhada.

export const NODE_R = 40;

export function bezierPoint(g, t) {
  const u = 1 - t;
  if (g.type === 'q') {
    return [
      u * u * g.p0[0] + 2 * u * t * g.c[0] + t * t * g.p2[0],
      u * u * g.p0[1] + 2 * u * t * g.c[1] + t * t * g.p2[1],
    ];
  }
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [
    a * g.p0[0] + b * g.c1[0] + c * g.c2[0] + d * g.p3[0],
    a * g.p0[1] + b * g.c1[1] + c * g.c2[1] + d * g.p3[1],
  ];
}

export function bezierTangent(g, t) {
  const u = 1 - t;
  let x, y;
  if (g.type === 'q') {
    x = 2 * u * (g.c[0] - g.p0[0]) + 2 * t * (g.p2[0] - g.c[0]);
    y = 2 * u * (g.c[1] - g.p0[1]) + 2 * t * (g.p2[1] - g.c[1]);
  } else {
    x = 3 * u * u * (g.c1[0] - g.p0[0]) + 6 * u * t * (g.c2[0] - g.c1[0]) + 3 * t * t * (g.p3[0] - g.c2[0]);
    y = 3 * u * u * (g.c1[1] - g.p0[1]) + 6 * u * t * (g.c2[1] - g.c1[1]) + 3 * t * t * (g.p3[1] - g.c2[1]);
  }
  const L = Math.hypot(x, y) || 1;
  return [x / L, y / L];
}

export const startOf = (g) => g.p0;
export const endOf = (g) => (g.type === 'q' ? g.p2 : g.p3);

const unit = (dx, dy) => {
  const L = Math.hypot(dx, dy) || 1;
  return [dx / L, dy / L];
};

/** Altura que o traço e o número dele precisam no alto do papel. */
const ROOF = 16;

/**
 * Quanto a seta de a para b precisa se curvar para contornar os potes que estão no caminho. Uma seta que passa por dentro
 * de um pote parece entrar nele, e a pessoa lê duas transições onde há uma.
 * Positivo é para a direita do sentido, o mesmo lado de `edgeGeometry`. Zero quando o caminho está livre.
 * Com seta reversa o lado já está decidido (o direito); sem ela, vai pelo lado mais curto e, no empate, por cima.
 * O arco não sai do papel: se um lado não tem altura para contornar, vai pelo outro; se nenhum tem, passa rente, por trás
 * do pote. `floor` é até onde a curva pode descer.
 */
export function detour(a, b, jars, hasReverse, floor = Infinity, R = NODE_R) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  let right = 0, left = 0;
  for (const j of jars) {
    if (j === a || j === b) continue;
    const u = ((j.x - a.x) * dx + (j.y - a.y) * dy) / (L * L);
    const side = (j.x - a.x) * nx + (j.y - a.y) * ny;
    if (u < 0.08 || u > 0.92 || Math.abs(side) > R + 8) continue;
    const reach = 2 * u * (1 - u); // quanto do desvio do ponto de controle a curva alcança nessa altura
    right = Math.max(right, (R + 14 + side) / reach);
    left = Math.max(left, (R + 14 - side) / reach);
  }
  if (!right) return 0;
  // O ponto mais afastado da curva fica a meio caminho do ponto de controle.
  const mid = (a.y + b.y) / 2;
  const room = (sign) => (ny * sign < -0.3 ? Math.max(0, 2 * (mid - ROOF)) : ny * sign > 0.3 ? Math.max(0, 2 * (floor - mid)) : Infinity);
  const need = (sign) => (sign > 0 ? right : left);
  const bend = (sign) => sign * Math.min(need(sign), 170, room(sign));
  if (hasReverse) return bend(1);
  const up = ny < 0 ? 1 : -1; // para que lado fica o alto da tela
  const first = Math.abs(right - left) < 12 ? up : right < left ? 1 : -1;
  return need(first) > room(first) && need(-first) <= room(-first) ? bend(-first) : bend(first);
}

/**
 * Curva entre o nó a e o nó b.
 * - i ≠ j: Bézier quadrática; curva para a "direita" do sentido quando existe a seta reversa, ou o quanto `around` pedir.
 * - i = j: self-loop cúbico apontando para fora do centróide do grafo.
 */
export function edgeGeometry(a, b, isLoop, hasReverse, centroid, around = 0, R = NODE_R) {
  if (isLoop) {
    let [dx, dy] = [a.x - centroid[0], a.y - centroid[1]];
    if (Math.hypot(dx, dy) < 1) [dx, dy] = [0, -1];
    let ang = Math.atan2(dy, dx);
    if (ang > Math.PI / 5 && ang < (4 * Math.PI) / 5) ang = dx >= 0 ? Math.PI / 8 : (7 * Math.PI) / 8;
    const s = 0.42, w = 0.62, far = R * 2.45;
    const at = (r, t) => [a.x + r * Math.cos(t), a.y + r * Math.sin(t)];
    return { type: 'c', p0: at(R + 2, ang - s), c1: at(far, ang - w), c2: at(far, ang + w), p3: at(R + 4, ang + s) };
  }
  const dx = b.x - a.x, dy = b.y - a.y;
  const L = Math.hypot(dx, dy) || 1;
  const nx = -dy / L, ny = dx / L;
  const pair = hasReverse ? Math.min(Math.max(0.2 * L, 22), 70) : 0;
  const bend = Math.abs(around) > pair ? around : pair;
  const c = [(a.x + b.x) / 2 + nx * bend, (a.y + b.y) / 2 + ny * bend];
  const rim = (n, r) => {
    const [ux, uy] = unit(c[0] - n.x, c[1] - n.y);
    return [n.x + ux * r, n.y + uy * r];
  };
  let [p0, p2] = [rim(a, R + 2), rim(b, R + 4)];
  // O alto da curva não passa do teto. Baixar o ponto de controle muda onde ela toca os potes: duas ou três voltas bastam.
  for (let k = 0; k < 4 && (p0[1] + p2[1]) / 2 + c[1] < 2 * ROOF - 0.5; k++) {
    c[1] = 2 * ROOF - (p0[1] + p2[1]) / 2;
    [p0, p2] = [rim(a, R + 2), rim(b, R + 4)];
  }
  return { type: 'q', p0, c, p2 };
}

const f = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

/** Path SVG; `trim` recua o final (para a ponta da seta não ser invadida pelo traço). */
export function pathString(g, trim = 0) {
  if (g.type === 'q') {
    const tan = bezierTangent(g, 1);
    const end = [g.p2[0] - tan[0] * trim, g.p2[1] - tan[1] * trim];
    return `M${f(g.p0)}Q${f(g.c)} ${f(end)}`;
  }
  const tan = bezierTangent(g, 1);
  const end = [g.p3[0] - tan[0] * trim, g.p3[1] - tan[1] * trim];
  return `M${f(g.p0)}C${f(g.c1)} ${f(g.c2)} ${f(end)}`;
}

export function arrowString(g, size) {
  const tip = endOf(g);
  const [ux, uy] = bezierTangent(g, 1);
  const bx = tip[0] - ux * size * 1.25, by = tip[1] - uy * size * 1.25;
  const px = -uy * size * 0.62, py = ux * size * 0.62;
  return `M${f(tip)}L${f([bx + px, by + py])}L${f([bx - px, by - py])}Z`;
}

const LABEL_H = 20;
/** Lugares da curva onde o número pode ficar, do melhor para o pior. */
const SPOTS = [0.5, 0.45, 0.55, 0.4, 0.6, 0.34, 0.66, 0.28, 0.72, 0.22, 0.78, 0.16, 0.84];

/** Quanto dois retângulos (centro, largura, altura) se invadem, com 2 px de folga. Zero quando não se tocam. */
function overlap(a, b) {
  const dx = (a.w + b.w) / 2 + 2 - Math.abs(a.x - b.x);
  const dy = (a.h + b.h) / 2 + 2 - Math.abs(a.y - b.y);
  return dx > 0 && dy > 0 ? dx * dy : 0;
}

/** Quanto um retângulo entra num pote. */
function insideJar(r, jar, R) {
  const dx = Math.max(Math.abs(r.x - jar.x) - r.w / 2, 0);
  const dy = Math.max(Math.abs(r.y - jar.y) - r.h / 2, 0);
  const gap = R + 2 - Math.hypot(dx, dy);
  return gap > 0 ? gap * r.w : 0;
}

/**
 * Onde pôr o número de cada seta. O meio da curva é o lugar natural, mas ali duas setas podem se cruzar, e uma seta
 * comprida passa por dentro de um pote. Cada número anda pela própria curva até o primeiro lugar livre; sem nenhum, fica
 * no que atrapalha menos. As voltas para o próprio pote escolhem primeiro, porque têm menos para onde ir.
 * items: [{ g, loop, side, w }] · jars: [{ x, y }] · blocks: retângulos já ocupados → [[x, y]] na ordem de items.
 */
export function placeLabels(items, jars, blocks = [], R = NODE_R) {
  const taken = blocks.slice();
  const out = new Array(items.length);
  const order = items.map((_, k) => k).sort((a, b) => Number(items[b].loop) - Number(items[a].loop) || a - b);
  for (const k of order) {
    const { g, side, w } = items[k];
    let best = null;
    for (const t of SPOTS) {
      const [px, py] = bezierPoint(g, t);
      const [tx, ty] = bezierTangent(g, t);
      const r = { x: px - ty * side, y: Math.max(py + tx * side, LABEL_H / 2 + 2), w, h: LABEL_H };
      const cost = taken.reduce((sum, b) => sum + overlap(r, b), 0) + jars.reduce((sum, j) => sum + insideJar(r, j, R), 0);
      if (!best || cost < best.cost) best = { r, cost };
      if (!cost) break;
    }
    taken.push(best.r);
    out[k] = [best.r.x, best.r.y];
  }
  return out;
}
