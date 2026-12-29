// Ponto de entrada da folha de uma entrega: entrega.html#<id do item>.
import { WorkSheet } from './platform/WorkSheet.js';
import { initShortcuts } from './platform/Shortcuts.js';
import { initSiteNav } from './platform/SiteNav.js';

initSiteNav();
new WorkSheet(document.getElementById('sheet'), location.hash.slice(1));
window.addEventListener('hashchange', () => location.reload());

initShortcuts([{ title: 'Entrega', items: [{ keys: ['Tab'], what: 'Passa para o próximo campo' }] }], document.getElementById('btn-shortcuts'));

document.documentElement.dataset.ready = '1';
