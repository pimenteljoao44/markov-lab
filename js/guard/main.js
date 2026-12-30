// Ponto de entrada do simulador de permissão.
import { GUARD_KEY, createGuardStore, story } from './state.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { studiedToday, watchLab } from '../platform/studyDay.js';

const store = createGuardStore(localStorage);
new Sheet(document.getElementById('permissao'), store, { exit: () => afterLab('permissao'), onDone: studiedToday });
store.subscribe((s, t) => t.has('other-tab') || store.save());
window.addEventListener('storage', (e) => e.key === GUARD_KEY && store.update((s) => story.mergeSaved(s, localStorage, { follow: true }), 'other-tab'));

initSiteNav();
initShortcuts([{ title: 'Simulador de permissão', items: [{ keys: ['Tab'], what: 'Passa pelas respostas e controles' }, { keys: ['Enter'], what: 'Escolhe, ou liga e desliga um controle' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // apostar e ligar controles contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
