// Ponto de entrada do laboratório "Descida de gradiente".
import { clean, createGradientStore, drop, look, setBad, walk, MODES, RATES } from './state.js';
import { LANDS } from './engine.js';
import { GRAD_CHALLENGES, context } from './challenges.js';
import { GRAD_TIPS, GRAD_TOPICS } from './tips.js';
import { Stage } from './components/Stage.js';
import { PointsPanel, StepPanel, renderWorkPanel } from './components/Panels.js';
import { LabNotebook } from '../platform/LabNotebook.js';
import { LabDock } from '../platform/LabDock.js';
import { SideNav } from '../platform/SideNav.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { watchLab } from '../platform/studyDay.js';
import { initSiteNav, placeDock } from '../platform/SiteNav.js';
import { whenLeaving } from '../platform/sync/account.js';
import { afterLab } from '../platform/session.js';

const $ = (id) => document.getElementById(id);
const store = createGradientStore();
const { update } = store;

// ── caderno de teoria: todo botão "?" da página abre o conceito correspondente
const notebook = new LabNotebook({ topics: GRAD_TOPICS, tips: GRAD_TIPS, context: () => context(store.get()), key: 'gradlab:caderno', onSeenChange: updateNotebookCount });
function updateNotebookCount() {
  const { seen, total } = notebook.seenCount();
  $('nb-count').textContent = `${seen}/${total}`;
}
updateNotebookCount();
$('btn-notebook').addEventListener('click', () => notebook.open());
document.addEventListener('click', (e) => {
  const tip = e.target.closest('[data-tip]');
  if (!tip || !GRAD_TIPS[tip.dataset.tip]) return;
  e.preventDefault(); // o "?" da taxa fica dentro do rótulo do controle
  notebook.open(tip.dataset.tip);
});

// ── a descida: ver a bola andar é o conteúdo, então os dez passos vão um a um; quem pediu menos movimento vê o fim direto
const PACE = 110;
let running = null;
let left = 0;
function halt() {
  clearInterval(running);
  running = null;
  left = 0;
}
function run(n) {
  // Pedir mais passos com a bola andando soma ao que falta.
  if (running) return void (left += n);
  const go = (k) => update((s) => walk(s, k), 'point');
  if (n === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return go(n);
  left = n;
  const tick = () => {
    go(1);
    if (--left <= 0 || store.get().derived.blown) halt();
  };
  running = setInterval(tick, PACE);
  tick();
}

/** Cada desafio abre com a bola onde nasce e os dados certos: o que sobrou do anterior não pode resolvê-lo nem travá-lo. */
let challenge = null;
function onChallenge(id) {
  if (challenge !== null && id !== challenge) {
    halt();
    update(clean, 'point');
  }
  challenge = id;
}

new Stage(
  { modes: $('gr-modes'), lesson: $('gr-lesson'), sheets: $('gr-sheets'), curve: $('gr-curve'), bowl: $('gr-bowl'), map: $('gr-map'), bar: $('simbar') },
  store,
  {
    onMode(mode) {
      if (!MODES.includes(mode)) return;
      halt();
      update((s) => (s.mode = mode), 'mode', 'point');
    },
    onDrop(p) {
      halt();
      update((s) => drop(s, p), 'point');
    },
    onTurn: (yaw, pitch) => update((s) => look(s, yaw, pitch), 'camera'),
    onRate: (rate) => RATES.includes(rate) && update((s) => (s.rate = rate), 'rate', 'point'),
    onStep: run,
    onRestart() {
      halt();
      update((s) => drop(s, LANDS[s.mode].start), 'point');
    },
  }
);
new PointsPanel($('panel-points'), store, {
  onBad(bad) {
    halt();
    update((s) => setBad(s, bad), 'point');
  },
});
new StepPanel($('panel-step'), store);
renderWorkPanel($('panel-work'));
new SideNav(document.querySelector('.side'), [
  { id: 'panel-points', label: 'A reta' },
  { id: 'panel-step', label: 'A conta' },
  { id: 'panel-work', label: 'No trabalho' },
]);
// Antes da barra de desafios: ela confere o desafio assim que ele abre, e tem de encontrar a bola já no começo.
store.subscribe((s, t) => t.has('challenge') && onChallenge(dock.active(s).id));
const dock = new LabDock($('challenge-dock'), { store, challenges: GRAD_CHALLENGES, context, color: 'var(--lv1)', colorInk: 'var(--lv1-ink)', exit: () => afterLab('gradiente') });
placeDock($('challenge-dock'), document.querySelector('main'));
initSiteNav();
initShortcuts(
  [
    {
      title: 'Bola na curva ou no mapa',
      items: [
        { keys: ['Tab'], what: 'Chega até a bola' },
        { keys: ['Setas'], what: 'Movem a bola em 0,1' },
        { keys: ['Shift+Setas'], what: 'Movem a bola em 0,5' },
      ],
    },
  ],
  $('btn-shortcuts')
);

// ── faixa do modelo
$('model-title').textContent = 'Uma reta e 5 pedidos';
$('model-sub').innerHTML = `Ajustar a e b até errar o mínimo
  <button type="button" class="q" data-tip="treinar" aria-label="Explicar o que é treinar um modelo">?</button>`;

// primeira renderização
update(null, 'init', 'point', 'challenge');

// ── salvamento
let saveTimer = null;
let kept = true; // a última gravação coube?
store.subscribe((s, t) => {
  if (t.has('camera') && !t.has('point')) return; // girar não é progresso
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    kept = store.save();
  }, 300);
});
// Fechar ou recarregar logo depois de mexer não pode perder a última mudança.
whenLeaving(() => {
  if (saveTimer === null) return kept;
  clearTimeout(saveTimer);
  saveTimer = null;
  return (kept = store.save());
});

watchLab(); // usar o laboratório conta como dia de estudo
notebook.followHash();

document.documentElement.dataset.ready = '1';
