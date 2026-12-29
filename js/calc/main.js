// Ponto de entrada de "Conta e lógica": o treino de hoje e a conta no papel, na mesma página.
import { mulberry32, randomSeed } from '../math/rng.js';
import { Drill } from './components/Drill.js';
import { Paper } from './components/Paper.js';
import { GOALS, loadCalc, updateCalc } from './state.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { nextToday } from '../platform/session.js';
import { currentDay, studiedToday, watchLab } from '../platform/studyDay.js';
import { toast } from '../components/Toast.js';
import { escapeHtml } from '../util.js';

const $ = (id) => document.getElementById(id);
const rand = mulberry32(randomSeed());

function save(change) {
  if (updateCalc(change)) return;
  toast('Não consegui guardar o treino', { type: 'warn', sub: 'O navegador bloqueou o armazenamento. Você pode continuar, mas o nível não fica salvo.' });
}

// ── metas: contam na trilha
function renderGoals() {
  const { completed } = loadCalc();
  $('goals').innerHTML = `<h2>Do papel até a cabeça</h2><ul>${GOALS.map((g) => `<li class="${completed.includes(g.id) ? 'done' : ''}"><span aria-hidden="true">${completed.includes(g.id) ? '✓' : ''}</span>${escapeHtml(g.title)}${completed.includes(g.id) ? '<span class="sr"> (feito)</span>' : ''}</li>`).join('')}</ul>`;
}
function reach(id) {
  save((calc) => {
    if (!calc.completed.includes(id)) calc.completed.push(id);
  });
  studiedToday();
  renderGoals();
}

// ── as duas partes da página
function show(tab) {
  for (const b of document.querySelectorAll('[data-tab]')) {
    const on = b.dataset.tab === tab;
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', String(on));
  }
  $('drill').hidden = tab !== 'treino';
  $('paper').hidden = tab !== 'papel';
  $('back').hidden = !(tab === 'papel' && drill.running);
}

const next = () => nextToday(['warm']);
const paper = new Paper($('paper'), { rand, next, onGoal: reach });
const drill = new Drill($('drill'), {
  rand,
  next,
  load: loadCalc,
  onDone(results, levels) {
    const day = currentDay();
    save((calc) => {
      const before = calc.days[day] || { right: 0, total: 0 };
      calc.days[day] = { right: before.right + results.filter((r) => r.ok).length, total: before.total + results.length };
      calc.level = levels;
    });
    reach('treino');
  },
  onPaper(op, a, b) {
    paper.open(op, a, b);
    show('papel');
    paper.focusAction();
  },
});

for (const b of document.querySelectorAll('[data-tab]')) b.addEventListener('click', () => show(b.dataset.tab));
$('back').addEventListener('click', () => {
  show('treino');
  $('drill').querySelector('.btn-primary, input')?.focus();
});

initSiteNav();
renderGoals();
show(location.hash === '#papel' ? 'papel' : 'treino');
window.addEventListener('hashchange', () => show(location.hash === '#papel' ? 'papel' : 'treino'));
initShortcuts(
  [
    { title: 'Conta e lógica', items: [{ keys: ['Enter'], what: 'Confere a resposta e segue' }, { keys: ['→', '←'], what: 'No papel, em “Aprender”: passo seguinte e passo anterior' }, { keys: ['0 a 9', ',', '⌫'], what: 'Na folha em branco: escreve no quadrado marcado, põe a vírgula e apaga. As setas andam' }] },
  ],
  $('btn-shortcuts')
);
watchLab();

document.documentElement.dataset.ready = '1';
