// Estado dos envelopes: em qual a pessoa está, até que passo foi em cada um e o que apostou. O que está dentro dos
// envelopes não se guarda: sai da semente, então recarregar mostra os mesmos.
import { createStore } from '../platform/tinyStore.js';
import { ENVELOPES, ENV_KEY } from './progress.js';

export { ENV_KEY, ENVELOPES };

/** Último passo de cada envelope: ali não há mais nada para abrir. */
export const LAST_STEP = [4, 4, 5];
/** Quem pulou a aposta. Fica anotado, para a tela não dizer "você disse" de quem não disse. */
export const SKIPPED = -1;
/** Quantas opções tem cada pergunta: uma resposta salva fora disso não é resposta. */
export const BETS = { n1: 5, why1: 3, w2: 4, why2: 3, w3: 3, why3: 3, hidden3: 3 };

const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

function load(storage) {
  try {
    const raw = JSON.parse(storage.getItem(ENV_KEY));
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

const doneIn = (raw) => (Array.isArray(raw.done) ? ENVELOPES.filter((id) => raw.done.includes(id)) : []);

/** De que passo em diante cada aposta já tem de existir. Um salvamento com passo adiante e sem a aposta volta para ela. */
const NEEDS = [{ 1: 'n1', 3: 'why1' }, { 1: 'w2', 3: 'why2' }, { 1: 'w3', 4: 'why3', 5: 'hidden3' }];
function reachable(step, envelope, bets) {
  for (let s = 1; s <= step; s++) if (NEEDS[envelope][s] && bets[NEEDS[envelope][s]] === undefined) return s - 1;
  return step;
}

/** Lê um salvamento sem confiar nele. */
function read(raw) {
  const bets = {};
  for (const [id, n] of Object.entries(BETS)) if (int(raw.bets?.[id], SKIPPED, n - 1)) bets[id] = raw.bets[id];
  const steps = LAST_STEP.map((last, i) => reachable(int(raw.steps?.[i], 0, last) ? raw.steps[i] : 0, i, bets));
  return { at: raw.at, steps, bets, done: doneIn(raw), seed: int(raw.seed, 0, 2 ** 32 - 1) ? raw.seed : null, round: int(raw.round, 0, 1e6) ? raw.round : 0 };
}

/** Só se está num envelope se os anteriores já foram até o fim. */
function settle(s) {
  const open = s.steps.findIndex((x, i) => x < LAST_STEP[i]);
  const furthest = open < 0 ? ENVELOPES.length - 1 : open;
  if (!int(s.at, 0, furthest)) s.at = furthest;
}

/**
 * Junta o que outra aba gravou. Na mesma rodada, vale o passo mais adiantado de cada envelope e a aposta que já estava
 * gravada, que foi a primeira. Se a outra aba recomeçou, a rodada dela é a que vale. Terminar não se desfaz em nenhum caso.
 */
export function mergeSaved(s, storage) {
  const other = read(load(storage));
  s.done = ENVELOPES.filter((id) => s.done.includes(id) || other.done.includes(id));
  if (other.seed === null || other.round < s.round) return;
  if (other.round > s.round) Object.assign(s, { steps: other.steps, bets: other.bets, seed: other.seed, round: other.round });
  else {
    Object.assign(s.bets, other.bets);
    s.seed = other.seed;
    s.steps = s.steps.map((x, i) => reachable(Math.max(x, other.steps[i]), i, s.bets));
  }
  settle(s);
}

export function createEnvelopeStore(storage, freshSeed) {
  const initial = read(load(storage));
  initial.seed ??= freshSeed;
  settle(initial);
  const store = createStore(initial);
  store.save = () => {
    const s = store.get();
    try {
      mergeSaved(s, storage);
      storage.setItem(ENV_KEY, JSON.stringify({ at: s.at, steps: s.steps, bets: s.bets, done: s.done, seed: s.seed, round: s.round }));
    } catch {
      /* armazenamento indisponível */
    }
  };
  return store;
}

/** Vai um passo adiante no envelope aberto. */
export function advance(s) {
  s.steps[s.at] = Math.min(LAST_STEP[s.at], s.steps[s.at] + 1);
  if (s.steps[s.at] === LAST_STEP[s.at] && !s.done.includes(ENVELOPES[s.at])) s.done.push(ENVELOPES[s.at]);
}

/** Responde e segue. Só vale uma vez: a aposta não muda depois de ver o resultado. */
export function answer(s, id, choice) {
  if (s.bets[id] !== undefined || !int(choice, SKIPPED, BETS[id] - 1)) return;
  s.bets[id] = choice;
  advance(s);
}

/** O envelope em que se pode entrar: os que já foram abertos e o primeiro que falta. */
export const canOpen = (s, i) => i === 0 || s.steps[i - 1] === LAST_STEP[i - 1];

/** Tudo de novo, com outros sorteios. O que já foi terminado continua terminado. */
export function restart(s, seed) {
  Object.assign(s, { at: 0, steps: LAST_STEP.map(() => 0), bets: {}, seed, round: s.round + 1 });
}
