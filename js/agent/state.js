// Estado do agente: as três partes, as apostas e onde estão as conferências. O lugar delas não é aposta: a pessoa muda
// quantas vezes quiser, e vale o último.
import { SKIPPED, int, storyState } from '../platform/storyState.js';
import { AGENT_KEY, AGENT_PARTS } from './progress.js';
import { STEPS } from './engine.js';

export { AGENT_KEY, AGENT_PARTS, SKIPPED };

export const LAST_STEP = [1, 3, 2];
export const BETS = { alone: 5, truck: 4, offer: 3 };
/** Onde o colega pôs as três conferências: por igual, que é o que quase todo mundo faria. */
export const EVEN = [7, 14, 20];

/** Três passos diferentes, em ordem. Qualquer outra coisa não é um plano. */
const readPlan = (v) => (Array.isArray(v) && v.length === 3 && v.every((x, i) => int(x, 1, STEPS) && (!i || x > v[i - 1])) ? [...v] : undefined);

export const story = storyState({
  key: AGENT_KEY,
  parts: AGENT_PARTS,
  last: LAST_STEP,
  bets: BETS,
  needs: [{ 1: 'alone' }, { 1: 'truck' }, { 1: 'offer' }],
  fields: { plan: { read: readPlan } },
});

export const createAgentStore = (storage) => story.create(storage, { plan: [...EVEN] });
