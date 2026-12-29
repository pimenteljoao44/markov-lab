// Geometria do laboratório de gradiente: a superfície vista de um lado, e as curvas de nível vistas de cima.
// Função pura: quem desenha é components/. A projeção é ortográfica (sem perspectiva), para o que está mais longe não
// encolher e parecer mais baixo.

/** Girar em volta do eixo de pé (yaw) e inclinar a vista (pitch), em radianos. Fora destes limites não se vê o fundo. */
export const PITCH = [0.35, 1.45];
export const turn = ({ yaw, pitch }, dYaw, dPitch) => ({ yaw: ((yaw + dYaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI, pitch: Math.min(PITCH[1], Math.max(PITCH[0], pitch + dPitch)) });

/**
 * Um ponto do cubo de lado 1 centrado na origem (x, y no chão, z para cima) visto pela câmera:
 * { x, y } na tela, com y para baixo, e `near`, que cresce para quem está mais perto de quem olha.
 */
export function project([x, y, z], { yaw, pitch }) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const [u, v] = [c * x - s * y, s * x + c * y]; // v aponta para longe
  const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
  return { x: u, y: -(z * cp + v * sp), near: z * sp - v * cp };
}

/** Valores do erro numa grade de (n + 1) × (n + 1) pontos: values[j][i] é o do i-ésimo x e do j-ésimo y. */
export function sample(loss, [[x0, x1], [y0, y1]], n) {
  const at = (lo, hi, k) => lo + ((hi - lo) * k) / n;
  const values = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => loss([at(x0, x1, i), at(y0, y1, j)])));
  const flat = values.flat();
  return { n, values, min: Math.min(...flat), max: Math.max(...flat) };
}

/**
 * Níveis de erro para as curvas: de tanto em tanto, como num mapa de montanha. É o que faz valer a leitura de sempre, curvas
 * apertadas onde a ladeira é forte.
 */
export const levels = (every, count, from = every) => Array.from({ length: count }, (_, k) => from + k * every);

/** Em que faixa um valor cai: 0 é a mais funda. A mesma faixa tem a mesma cor na superfície e no mapa. */
export const band = (value, cuts) => {
  const k = cuts.findIndex((c) => value < c);
  return k < 0 ? cuts.length : k;
};

/** Os quadradinhos da superfície, do mais longe para o mais perto: desenhados nessa ordem, os da frente cobrem os de trás. */
export function faces({ n, values, min, max }, camera) {
  const height = (v) => (v - min) / (max - min || 1) - 0.5;
  const pts = values.map((row, j) => row.map((v, i) => project([i / n - 0.5, j / n - 0.5, height(v)], camera)));
  const out = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const corners = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
      out.push({ corners, value: (values[j][i] + values[j][i + 1] + values[j + 1][i + 1] + values[j + 1][i]) / 4, near: corners.reduce((s, c) => s + c.near, 0) / 4 });
    }
  }
  return out.sort((p, q) => p.near - q.near);
}

/** Leva um ponto da paisagem para o cubo: posição no chão e altura do erro. */
export const toCube = ([x, y], value, [[x0, x1], [y0, y1]], { min, max }) => [(x - x0) / (x1 - x0) - 0.5, (y - y0) / (y1 - y0) - 0.5, (value - min) / (max - min || 1) - 0.5];

/**
 * Curva de nível pelo método dos quadrados: em cada quadradinho, liga os pontos das bordas em que o erro cruza o nível.
 * Devolve segmentos [[x, y], [x, y]] em coordenadas da grade (0 a n). Nos dois casos ambíguos, a média do centro decide.
 */
export function contour({ n, values }, level) {
  const cross = (p, q, vp, vq) => {
    const t = (level - vp) / (vq - vp);
    return [p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])];
  };
  const out = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const at = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
      const v = at.map(([x, y]) => values[y][x]);
      const up = v.map((x) => x >= level);
      const edge = (k) => cross(at[k], at[(k + 1) % 4], v[k], v[(k + 1) % 4]);
      const cut = [0, 1, 2, 3].filter((k) => up[k] !== up[(k + 1) % 4]);
      if (cut.length === 2) out.push([edge(cut[0]), edge(cut[1])]);
      else if (cut.length === 4) {
        const middle = (v[0] + v[1] + v[2] + v[3]) / 4 >= level;
        // Separa os cantos que não estão do lado do centro.
        const pairs = middle === up[0] ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]];
        for (const [a, b] of pairs) out.push([edge(a), edge(b)]);
      }
    }
  }
  return out;
}
