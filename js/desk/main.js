// Ponto de entrada da mesa de decisão.
import { DESK_KEY, story } from './state.js';
import { Sheet } from './components/Sheet.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { afterLab } from '../platform/session.js';
import { studiedToday, watchLab } from '../platform/studyDay.js';
import { loadTrail } from '../platform/progress.js';

const store = story.create(localStorage);
const form = { href: 'entrega.html#entrega-ficha', label: 'Preencher a ficha do fornecedor' };
/** A ficha vem primeiro, enquanto não foi feita: é ela que diz se dá para acreditar no número. */
const exits = () => (loadTrail().checks.has('entrega-ficha') ? [afterLab('mesa')] : [form, afterLab('mesa')]);
new Sheet(document.getElementById('mesa'), store, { exits, onDone: studiedToday });
store.subscribe((s, t) => t.has('other-tab') || store.save());
window.addEventListener('storage', (e) => e.key === DESK_KEY && store.update((s) => story.mergeSaved(s, localStorage, { follow: true }), 'other-tab'));

initSiteNav();
initShortcuts([{ title: 'Mesa de decisão', items: [{ keys: ['Tab'], what: 'Passa pelas respostas e pelos campos' }, { keys: ['Enter'], what: 'Escolhe' }] }], document.getElementById('btn-shortcuts'));
watchLab(); // apostar e montar a mesa contam como estudo do dia

store.update(null, 'init');
document.documentElement.dataset.ready = '1';
