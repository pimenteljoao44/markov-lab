// Estado do simulador de permissão: as três partes, as apostas e os controles ligados.
import { SKIPPED, storyState } from '../platform/storyState.js';
import { GUARD_KEY, GUARD_PARTS } from './progress.js';
import { CONTROLS } from './engine.js';

export { GUARD_KEY, GUARD_PARTS, SKIPPED };

export const LAST_STEP = [2, 1, 1];
export const BETS = { read: 4, cut: 3 };
/** A mesa abre com a instrução no prompt já ligada: é o que quase todo mundo faz primeiro. */
export const START = ['prompt'];

const readOn = (v) => (Array.isArray(v) && v.every((c) => CONTROLS.includes(c)) ? CONTROLS.filter((c) => v.includes(c)) : undefined);

export const story = storyState({
  key: GUARD_KEY,
  parts: GUARD_PARTS,
  last: LAST_STEP,
  bets: BETS,
  needs: [{ 2: 'read' }, {}, { 1: 'cut' }],
  fields: { on: { read: readOn } },
});
export const createGuardStore = (storage) => story.create(storage, { on: [...START] });
