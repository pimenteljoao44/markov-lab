// Estado da história da mesa. A folha da pessoa fica em sheet.js, com chave própria.
import { SKIPPED, storyState } from '../platform/storyState.js';
import { DESK_KEY, DESK_PARTS } from './progress.js';

export { DESK_KEY, DESK_PARTS, SKIPPED };

export const LAST_STEP = [2, 2, 1];
export const BETS = { total: 4, back: 3, fast: 3, slow: 3 };

export const story = storyState({
  key: DESK_KEY,
  parts: DESK_PARTS,
  last: LAST_STEP,
  bets: BETS,
  needs: [{ 1: 'total', 2: 'back' }, { 1: 'fast', 2: 'slow' }, {}],
  tools: ['mesa'],
});
