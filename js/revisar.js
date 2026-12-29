// Ponto de entrada da página de revisão.
import { ReviewSession } from './platform/ReviewSession.js';
import { initShortcuts } from './platform/Shortcuts.js';
import { initSiteNav } from './platform/SiteNav.js';

initSiteNav();
new ReviewSession(document.getElementById('review'));

initShortcuts(
  [
    {
      title: 'Revisão',
      items: [
        { keys: ['Espaço', 'Enter'], what: 'Mostra a resposta' },
        { keys: ['1'], what: 'Errei: o cartão volta amanhã' },
        { keys: ['2'], what: 'Difícil: volta em metade do prazo' },
        { keys: ['3'], what: 'Lembrei: sobe uma caixa' },
        { keys: ['4'], what: 'Fácil: sobe duas caixas' },
        { keys: ['Z', 'Ctrl+Z'], what: 'Desfaz a última resposta' },
      ],
    },
  ],
  document.getElementById('btn-shortcuts')
);

document.documentElement.dataset.ready = '1';
