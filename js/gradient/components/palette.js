// As cores das faixas de erro, as mesmas na tigela e no mapa: quanto mais fundo, mais claro. Uma cor só, do claro ao escuro,
// porque o erro é uma quantidade; o amarelo e a tinta ficam para a bola e o caminho dela.
export const BANDS = ['#ffffff', '#eff5ff', '#dde9fd', '#cadcfa', '#b6cef6', '#a1bff0', '#8bafe8', '#759fdf', '#608fd4'];
export const INK = '#1f2a44';
export const INK_SOFT = '#4c5873';
export const MARKER = '#ffe45c';
export const LINE = '#7d8aa5';

/** Prepara um canvas nítido em telas de alta densidade e devolve o contexto em pixels de CSS. */
export function crisp(canvas, width, height) {
  const ratio = Math.min(3, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}
