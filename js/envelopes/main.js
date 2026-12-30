// Ponto de entrada dos três envelopes.
import { createEnvelopeStore } from './state.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { studiedToday, watchLab } from '../platform/studyDay.js';
import { randomSeed } from '../math/rng.js';

const store = createEnvelopeStore(localStorage, randomSeed());
new Sheet(document.getElementById('envelope'), store, { exit: () => afterLab('markov'), onDone: studiedToday, newSeed: randomSeed });
store.subscribe(() => store.save());

initSiteNav();
initShortcuts([{ title: 'Envelopes', items: [{ keys: ['Tab'], what: 'Passa pelas respostas e botões' }, { keys: ['Enter'], what: 'Escolhe' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // apostar e abrir contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
