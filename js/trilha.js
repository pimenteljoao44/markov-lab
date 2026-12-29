// Ponto de entrada da trilha: a página inicial do caderno.
import { Trail } from './platform/Trail.js';
import { Palette } from './platform/Palette.js';
import { buildIndex } from './platform/search.js';
import { allPhases } from './platform/syllabus.js';
import { LABS } from './platform/labs.js';
import { TERMS } from './platform/cards.js';
import { initShortcuts } from './platform/Shortcuts.js';

const trail = new Trail(document.getElementById('phases'), document.getElementById('trail-side'), document.getElementById('trail-tools'));

// Procurar: leva até o item na trilha (abrindo a fase) ou até a fase.
new Palette({
  index: buildIndex({ phases: allPhases(), labs: LABS, terms: TERMS }),
  button: document.getElementById('btn-search'),
  onPick: (go) => (go.type === 'phase' ? trail.goToPhase(go.id) : trail.goToItem(go.id)),
});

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
  document.getElementById('btn-shortcuts')
);

document.documentElement.dataset.ready = '1';
