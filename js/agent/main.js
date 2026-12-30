// Ponto de entrada do agente de 95%.
import { AGENT_KEY, createAgentStore, story } from './state.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { studiedToday, watchLab } from '../platform/studyDay.js';

const store = createAgentStore(localStorage);
new Sheet(document.getElementById('agente'), store, { exit: () => afterLab('agente'), onDone: studiedToday });
store.subscribe((s, t) => t.has('other-tab') || store.save());
// Outra aba andou: esta acompanha, em vez de gravar por cima depois.
window.addEventListener('storage', (e) => e.key === AGENT_KEY && store.update((s) => story.mergeSaved(s, localStorage, { follow: true }), 'other-tab'));

initSiteNav();
initShortcuts([{ title: 'O agente de 95%', items: [{ keys: ['Tab'], what: 'Passa pelas respostas, passos e botões' }, { keys: ['Enter'], what: 'Escolhe, ou traz uma conferência para o passo' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // apostar e mexer contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
