// Ponto de entrada da tela da conta: conta.html.
import { AccountPage } from './platform/sync/AccountPage.js';
import { initShortcuts } from './platform/Shortcuts.js';
import { initSiteNav } from './platform/SiteNav.js';

initSiteNav();
new AccountPage(document.getElementById('account'));
if (location.hash === '#versoes') document.getElementById('versoes')?.scrollIntoView();

initShortcuts([{ title: 'Conta', items: [{ keys: ['Tab'], what: 'Passa para o próximo campo ou botão' }] }], document.getElementById('btn-shortcuts'));

document.documentElement.dataset.ready = '1';
