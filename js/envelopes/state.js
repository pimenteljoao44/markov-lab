// Estado dos envelopes. As regras (primeira aposta, duas abas, recomeçar) são as de toda história em partes, em
// platform/storyState.js. O que está dentro dos envelopes não se guarda: sai da semente, então recarregar mostra os mesmos.
import { SKIPPED, int, storyState } from '../platform/storyState.js';
import { ENVELOPES, ENV_KEY } from './progress.js';

export { ENV_KEY, ENVELOPES, SKIPPED };

/** Último passo de cada envelope: ali não há mais nada para abrir. */
export const LAST_STEP = [4, 4, 5];
/** Quantas opções tem cada pergunta: uma resposta salva fora disso não é resposta. */
export const BETS = { n1: 5, why1: 3, w2: 4, why2: 3, w3: 3, why3: 3, hidden3: 3 };

export const story = storyState({
  key: ENV_KEY,
  parts: ENVELOPES,
  last: LAST_STEP,
  bets: BETS,
  needs: [{ 1: 'n1', 3: 'why1' }, { 1: 'w2', 3: 'why2' }, { 1: 'w3', 4: 'why3', 5: 'hidden3' }],
  fields: { seed: { read: (v) => (int(v, 0, 2 ** 32 - 1) ? v : undefined), shared: true } },
});

export const { mergeSaved, advance, answer, canOpen } = story;
export const createEnvelopeStore = (storage, freshSeed) => story.create(storage, { seed: freshSeed });
/** Tudo de novo, com outros sorteios. */
export const restart = (s, seed) => story.restart(s, { seed });
