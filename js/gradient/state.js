// Estado do laboratório de gradiente: onde a bola está, o caminho que ela fez, a taxa e o que se calcula disso.
import { completedEverywhere, createStore } from '../platform/tinyStore.js';
import { GRAD_KEY } from './progress.js';
import { clamp } from '../util.js';
import { BLOWN, LANDS, PITS, bottom, descend, ordersWith } from './engine.js';
import { contour, levels, sample, turn } from './surface.js';

export { GRAD_KEY };
export const MODES = Object.keys(LANDS);
/** A taxa de fábrica é pequena de propósito: quem aperta "10 passos" vê que mal saiu do lugar, e mexe nela. */
export const DEFAULTS = { mode: 'um', rate: 0.02, bad: false, camera: { yaw: -0.6, pitch: 0.75 } };
export const RATES = [0.005, 0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.12, 0.15, 0.17, 0.18, 0.19, 0.2, 0.21, 0.25];

/** Pontos guardados do caminho. O primeiro nunca sai: é dele que se mede o quanto a bola desceu. */
const MAX_TRAIL = 400;
/** Quadrados por lado na superfície, e quantas curvas de nível. */
const GRID = 26;
const CUTS = 8;
/** As curvas saem de uma grade mais fina que a dos quadrados: com a mesma, elas teriam quinas. */
const FINE = 72;
/** Perto o bastante do fundo para dizer que chegou. */
export const NEAR = 0.05;

const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const inside = (id, p) => p.map((v, i) => clamp(v, ...LANDS[id].range[i]));
/** Duas casas: números que se leem, e que se podem repetir à mão. */
const round = (p) => p.map((v) => Math.round(v * 100) / 100);

function loadSaved(storage) {
  try {
    return JSON.parse(storage.getItem(GRAD_KEY)) || {};
  } catch {
    return {};
  }
}

/** Aceita só um ponto do tamanho certo e dentro do que se vê: salvamento antigo ou editado não pode quebrar a página. */
export function sanitizePoint(id, raw) {
  const ok = Array.isArray(raw) && raw.length === LANDS[id].dims && raw.every((v) => typeof v === 'number' && Number.isFinite(v));
  return ok ? round(inside(id, raw)) : LANDS[id].start.slice();
}

const grids = new Map();
/** A superfície só depende da paisagem e dos dados: calcular a cada passo seria jogar tempo fora. */
function gridOf(mode, bad, orders) {
  const key = `${mode}|${bad}`;
  if (!grids.has(key)) {
    const grid = sample((p) => LANDS[mode].loss(p, orders), LANDS[mode].range, GRID);
    const low = bottom(mode, orders).loss;
    const { every, first } = LANDS[mode];
    const cuts = levels(every, CUTS, first);
    const fine = sample((p) => LANDS[mode].loss(p, orders), LANDS[mode].range, FINE);
    // Cada curva em posições de 0 a 1 nos dois eixos.
    const lines = cuts.map((cut) => ({ cut, segments: contour(fine, cut).map((ends) => ends.map((q) => q.map((v) => v / FINE))) }));
    grids.set(key, { ...grid, min: low, cuts, lines });
  }
  return grids.get(key);
}

function derive(s, tags) {
  const d = s.derived;
  const land = LANDS[s.mode];
  d.land = land;
  d.orders = ordersWith(s.bad && s.mode !== 'covas');
  d.p = s.at[s.mode];
  d.trail = s.trail[s.mode];
  d.steps = s.steps[s.mode];
  d.loss = land.loss(d.p, d.orders);
  d.grad = land.grad(d.p, d.orders);
  d.blown = !(d.loss < BLOWN);
  d.next = d.p.map((v, i) => v - s.rate * d.grad[i]);
  d.nextLoss = land.loss(d.next, d.orders);
  d.best = bottom(s.mode, d.orders);
  d.startLoss = land.loss(d.trail[0], d.orders);
  d.line = land.line ? land.line(d.p) : null;
  // Chegou: a bola está no fundo de alguma cova, a mais funda ou não.
  d.pit = s.mode !== 'covas' ? null : Object.keys(PITS).find((k) => far(d.p, PITS[k]) < 0.1) || null;
  d.rising = d.steps > 0 && d.loss > land.loss(d.trail.at(-2) ?? d.p, d.orders);
  d.fromStart = d.trail[0].every((v, i) => v === land.start[i]);
  d.arrived = s.mode === 'covas' ? Boolean(d.pit) : d.loss - d.best.loss < NEAR;
  d.grid = land.dims === 2 ? gridOf(s.mode, s.bad && s.mode !== 'covas', d.orders) : null;
  tags.add('derived');
}

// ── o que a pessoa faz

/** Pôr a bola num lugar com a mão: começa outra descida. */
export function drop(s, p, mode = s.mode) {
  s.at[mode] = round(inside(mode, p));
  s.trail[mode] = [s.at[mode]];
  s.steps[mode] = 0;
}

/** Descer `n` passos com a taxa de agora. */
export function walk(s, n = 1) {
  const { mode } = s;
  const orders = ordersWith(s.bad && mode !== 'covas');
  const path = descend(mode, s.at[mode], s.rate, orders, n);
  const all = [...s.trail[mode], ...path.slice(1)];
  s.trail[mode] = all.length > MAX_TRAIL ? [all[0], ...all.slice(1 - MAX_TRAIL)] : all;
  s.at[mode] = path.at(-1);
  s.steps[mode] += path.length - 1;
  // Só vale a cova a que se chegou descendo: soltar a bola na beirada dela não mostra nada.
  if (mode === 'covas') for (const k of Object.keys(PITS)) if (far(s.at.covas, PITS[k]) < 0.1 && far(s.trail.covas[0], PITS[k]) > 0.5) s.pits[k] = true;
}

/** Trocar os dados muda a paisagem: o caminho feito na antiga não vale na nova. */
export function setBad(s, bad) {
  s.bad = bad;
  for (const mode of ['um', 'dois']) drop(s, s.at[mode], mode);
}

/** Tudo como no começo: é assim que cada desafio abre, para nenhum nascer resolvido pelo que sobrou do anterior. */
export function clean(s) {
  s.bad = false;
  for (const mode of MODES) drop(s, LANDS[mode].start, mode);
}

export const look = (s, dYaw, dPitch) => (s.camera = turn(s.camera, dYaw, dPitch));

export function createGradientStore(storage = localStorage) {
  const saved = loadSaved(storage);
  const at = Object.fromEntries(MODES.map((id) => [id, sanitizePoint(id, saved.at?.[id])]));
  const initial = {
    mode: MODES.includes(saved.mode) ? saved.mode : DEFAULTS.mode,
    rate: RATES.includes(saved.rate) ? saved.rate : DEFAULTS.rate,
    bad: saved.bad === true,
    camera: { ...DEFAULTS.camera },
    at,
    trail: Object.fromEntries(MODES.map((id) => [id, [at[id]]])),
    steps: Object.fromEntries(MODES.map((id) => [id, 0])),
    pits: { deep: saved.pits?.deep === true, shallow: saved.pits?.shallow === true },
    challenges: {
      completed: Array.isArray(saved.completed) ? saved.completed.filter((x) => typeof x === 'string') : [],
      active: typeof saved.active === 'string' ? saved.active : null,
      hints: {},
    },
    derived: {},
  };
  const store = createStore(initial, derive);
  store.save = () => {
    const s = store.get();
    try {
      // Grava de onde a descida saiu, não onde está: ao recarregar ela recomeça dali, em vez de fingir que a bola foi posta na mão.
      const at = Object.fromEntries(MODES.map((id) => [id, sanitizePoint(id, s.trail[id][0])]));
      const before = loadSaved(storage).pits;
      const pits = { deep: s.pits.deep || before?.deep === true, shallow: s.pits.shallow || before?.shallow === true };
      storage.setItem(GRAD_KEY, JSON.stringify({ mode: s.mode, rate: s.rate, bad: s.bad, at, pits, completed: completedEverywhere(storage, GRAD_KEY, s.challenges.completed), active: s.challenges.active }));
      return true;
    } catch {
      return false; // armazenamento indisponível: quem fecha a página precisa saber
    }
  };
  return store;
}
