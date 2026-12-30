// Ponto de entrada da trilha: a página inicial do caderno.
import { Trail } from './platform/Trail.js';
import { Palette } from './platform/Palette.js';
import { buildIndex } from './platform/search.js';
import { allPhases, allItems } from './platform/syllabus.js';
import { LABS } from './platform/labs.js';
import { TERMS } from './platform/cards.js';
import { openedExperiences } from './platform/progress.js';
import { initShortcuts } from './platform/Shortcuts.js';
import { initSiteNav } from './platform/SiteNav.js';

const $ = (id) => document.getElementById(id);
const trail = new Trail($('phases'), $('trail-side'), $('trail-tools'), $('session'));
initSiteNav();

// Procurar: leva até o item na trilha (abrindo a fase), até a fase ou à página de uma experiência.
const palette = new Palette({
  index: () => buildIndex({ phases: allPhases(), labs: LABS, terms: TERMS, opened: openedExperiences() }),
  button: $('btn-search'),
  onPick: (go) => {
    if (go.type === 'page') location.href = go.href;
    else if (go.type === 'phase') trail.goToPhase(go.id);
    else trail.goToItem(go.id);
  },
});

/**
 * Endereços que levam a um lugar da página: `#item=<id>` (vindo de um laboratório ou da revisão), `#procurar` e `#copia` (vindo
 * do endereço antigo, com o arquivo na mão).
 * Depois de usado, o endereço volta ao normal: recarregar não pode pular de novo para o mesmo item.
 */
function followHash() {
  const item = location.hash.match(/^#item=([\w-]+)$/)?.[1];
  const place = { '#procurar': () => palette.open(), '#copia': () => trail.goToBackup() }[location.hash];
  if (!item && !place) return;
  history.replaceState(null, '', location.pathname + location.search);
  if (place) place();
  else if (allItems().some((x) => x.item.id === item)) trail.goToItem(item);
}
window.addEventListener('hashchange', followHash);
followHash();

initShortcuts(
  [
    {
      title: 'Trilha',
      items: [
        { keys: ['Tab'], what: 'Passa pelas fases, pelos itens e pelos campos de explicação' },
        { keys: ['Enter', 'Espaço'], what: 'Abre ou fecha a fase em foco e marca o item em foco' },
        { keys: ['Ctrl+K', '/'], what: 'Procura um assunto, um laboratório ou um termo na trilha' },
      ],
    },
  ],
  $('btn-shortcuts')
);

document.documentElement.dataset.ready = '1';
