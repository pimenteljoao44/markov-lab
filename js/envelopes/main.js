// Ponto de entrada dos três envelopes.
import { ENV_KEY, createEnvelopeStore, mergeSaved } from './state.js';
import { envelopesDone } from './progress.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { currentDay, studiedToday, watchLab } from '../platform/studyDay.js';
import { loadTrail, syncReview } from '../platform/progress.js';
import { loadReview, reunionText } from '../platform/review.js';
import { TERMS } from '../platform/cards.js';
import { randomSeed } from '../math/rng.js';

const store = createEnvelopeStore(localStorage, randomSeed());
/** Terminar conta como estudo e já marca o dia do reencontro: deixado para a próxima visita à trilha, ele atrasaria com ela. */
const onDone = () => {
  studiedToday();
  syncReview(loadTrail(), currentDay());
};
// Quem terminou numa versão antiga do caderno ainda não tem o dia marcado. Quem já tem fica como está.
if (envelopesDone()) syncReview(loadTrail(), currentDay());
const reunion = () => reunionText(TERMS.filter((card) => card.after === 'envelopes'), loadReview(), currentDay());
new Sheet(document.getElementById('envelope'), store, { exit: () => afterLab('markov'), onDone, reunion, newSeed: randomSeed });
store.subscribe((s, t) => t.has('other-tab') || store.save());
// Outra aba andou: esta acompanha, em vez de gravar por cima depois.
window.addEventListener('storage', (e) => e.key === ENV_KEY && store.update((s) => mergeSaved(s, localStorage, { follow: true }), 'other-tab'));

initSiteNav();
initShortcuts([{ title: 'Envelopes', items: [{ keys: ['Tab'], what: 'Passa pelas respostas e botões' }, { keys: ['Enter'], what: 'Escolhe' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // apostar e abrir contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
