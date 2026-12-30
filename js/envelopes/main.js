// Ponto de entrada dos três envelopes.
import { ENV_KEY, createEnvelopeStore, mergeSaved } from './state.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { studiedToday, watchLab } from '../platform/studyDay.js';
import { randomSeed } from '../math/rng.js';

const store = createEnvelopeStore(localStorage, randomSeed());
new Sheet(document.getElementById('envelope'), store, { exit: () => afterLab('markov'), onDone: studiedToday, newSeed: randomSeed });
store.subscribe((s, t) => t.has('other-tab') || store.save());
// Outra aba andou: esta acompanha, em vez de gravar por cima depois.
window.addEventListener('storage', (e) => e.key === ENV_KEY && store.update((s) => mergeSaved(s, localStorage, { follow: true }), 'other-tab'));

initSiteNav();
initShortcuts([{ title: 'Envelopes', items: [{ keys: ['Tab'], what: 'Passa pelas respostas e botões' }, { keys: ['Enter'], what: 'Escolhe' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // apostar e abrir contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
