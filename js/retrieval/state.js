// Estado da busca em documentos: as três partes, as apostas e como a pessoa deixou os controles.
import { SKIPPED, storyState } from '../platform/storyState.js';
import { RAG_KEY, RAG_PARTS } from './progress.js';

export { RAG_KEY, RAG_PARTS, SKIPPED };

export const LAST_STEP = [3, 1, 1];
export const BETS = { modelo: 3, busca: 3, base: 3, client: 4, floor: 3 };
/** O que se escolhe em cada controle da parte 2. */
export const CHOICES = { cut: ['assunto', 'frase'], k: [1, 2, 3], who: ['ask', 'client'] };
export const START = { cut: 'assunto', k: 1, who: 'client' };

const readBoard = (v) => (v && Object.keys(CHOICES).every((name) => CHOICES[name].includes(v[name])) ? { cut: v.cut, k: v.k, who: v.who } : undefined);

export const story = storyState({
  key: RAG_KEY,
  parts: RAG_PARTS,
  last: LAST_STEP,
  bets: BETS,
  needs: [{ 1: 'modelo', 2: 'busca', 3: 'base' }, { 1: 'client' }, { 1: 'floor' }],
  fields: { board: { read: readBoard }, floor: { read: (v) => (Number.isFinite(v) && v >= 0 && v <= 0.6 ? v : undefined) } },
});
export const fresh = () => ({ board: { ...START }, floor: 0.3 });
export const createRagStore = (storage) => story.create(storage, fresh());
