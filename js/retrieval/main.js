// Ponto de entrada da busca em documentos.
import { RAG_KEY, createRagStore, story } from './state.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { studiedToday, watchLab } from '../platform/studyDay.js';

const store = createRagStore(localStorage);
new Sheet(document.getElementById('busca'), store, { exit: () => afterLab('recuperacao'), onDone: studiedToday });
store.subscribe((s, t) => t.has('other-tab') || store.save());
window.addEventListener('storage', (e) => e.key === RAG_KEY && store.update((s) => story.mergeSaved(s, localStorage, { follow: true }), 'other-tab'));

initSiteNav();
initShortcuts([{ title: 'Busca em documentos', items: [{ keys: ['Tab'], what: 'Passa pelas respostas e controles' }, { keys: ['Enter'], what: 'Escolhe' }, { keys: ['←', '→'], what: 'Na régua, muda a nota mínima' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // acusar e mexer contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
