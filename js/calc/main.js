// Ponto de entrada de "Conta e lógica": o treino de hoje e a conta no papel, na mesma página.
import { mulberry32, randomSeed } from '../math/rng.js';
import { Drill } from './components/Drill.js';
import { Paper } from './components/Paper.js';
import { GOALS, loadCalc, updateCalc } from './state.js';
import { SKILLS, noteSkill, dueSkills, skillOf } from './skills.js';
import { guessStory } from './guess.js';
import { daysBetween, whenText } from '../platform/review.js';
import { initSiteNav } from '../platform/SiteNav.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { nextToday } from '../platform/session.js';
import { currentDay, onNewDay, studiedToday, watchLab } from '../platform/studyDay.js';
import { toast } from '../components/Toast.js';
import { escapeHtml } from '../util.js';

const $ = (id) => document.getElementById(id);
const rand = mulberry32(randomSeed());

function save(change) {
  if (updateCalc(change)) return true;
  toast('Não consegui guardar o treino', { type: 'warn', sub: 'O navegador bloqueou o armazenamento. Você pode continuar, mas o que fizer agora não fica salvo.' });
  return false;
}

// ── metas: contam na trilha
function renderGoals() {
  const { completed } = loadCalc();
  $('goals').innerHTML = `<h2>Do papel até a cabeça</h2><ul>${GOALS.map((g) => `<li class="${completed.includes(g.id) ? 'done' : ''}"><span aria-hidden="true">${completed.includes(g.id) ? '✓' : ''}</span>${escapeHtml(g.title)}${completed.includes(g.id) ? '<span class="sr"> (feito)</span>' : ''}</li>`).join('')}</ul>`;
}

// ── o que o treino lembra: habilidades que escaparam e a distância dos palpites
const whenBack = (id) => {
  const state = loadCalc().skills[id];
  return state ? whenText(daysBetween(currentDay(), state.due)) : '';
};
/** Guarda uma resposta. Devolve true quando há o que contar à pessoa: gravou, e a habilidade tem prazo novo ou firmou. */
function note(id, result) {
  let changed = false;
  const kept = save((calc) => {
    const skills = noteSkill(calc.skills, id, result, currentDay());
    changed = skills !== calc.skills;
    calc.skills = skills;
  });
  if (!kept) return false;
  if (changed) renderMemory();
  return changed || !result.ok;
}
/** Mais que isso à vista e a lista vira cobrança: o resto fica recolhido. */
const SHOWN = 4;
function renderMemory() {
  const { skills, guesses } = loadCalc();
  const rows = SKILLS.filter((s) => skills[s.id])
    .sort((a, b) => skills[a.id].due.localeCompare(skills[b.id].due))
    .map((s) => {
      const { lapses } = skills[s.id];
      return `<li><span class="mm-name">${escapeHtml(s.title)}<small>escapou ${lapses} ${lapses === 1 ? 'vez' : 'vezes'} · volta ${whenBack(s.id)}</small></span><button type="button" class="btn" data-train="${s.id}" aria-label="Treinar agora: ${escapeHtml(s.title)}">Treinar agora</button><button type="button" class="btn btn-quiet" data-forget="${s.id}" aria-label="Tirar da lista: ${escapeHtml(s.title)}">Tirar</button></li>`;
    });
  const tall = (off) => Math.max(3, Math.round(Math.min(1, off) * 40));
  const bars = guesses.slice(-30).map((off, i) => `<rect x="${i * 9}" y="${42 - tall(off)}" width="7" height="${tall(off)}" rx="1.5"/>`).join('');
  $('memory').innerHTML = `<h2>O que o treino lembra</h2>
    ${rows.length ? `<ul class="mm-list">${rows.slice(0, SHOWN).join('')}</ul>${rows.length > SHOWN ? `<details><summary>Mais ${rows.length - SHOWN}</summary><ul class="mm-list">${rows.slice(SHOWN).join('')}</ul></details>` : ''}` : '<p>Nada escapou ainda. Quando uma conta ou uma regra escapar, ela aparece aqui e volta no treino, em dias cada vez mais espaçados.</p>'}
    ${guesses.length ? `<h3>Seus palpites</h3><p>${escapeHtml(guessStory(guesses))}</p>${guesses.length >= 5 ? `<svg class="mm-bars" width="270" height="44" viewBox="0 0 270 44" aria-hidden="true">${bars}</svg><p class="fg-note">Cada barra é um palpite; quanto mais baixa, mais perto do resultado. Somas e divisões entram juntas.</p>` : ''}` : ''}`;
}
$('memory').addEventListener('click', (e) => {
  const train = e.target.closest('[data-train]');
  if (train) {
    show('treino');
    drill.train(train.dataset.train);
    return $('drill').scrollIntoView({ block: 'nearest' });
  }
  const forget = e.target.closest('[data-forget]');
  if (!forget) return;
  const id = forget.dataset.forget;
  const before = loadCalc().skills[id];
  save((calc) => delete calc.skills[id]);
  renderMemory();
  toast(`“${skillOf(id).title}” saiu da lista`, {
    action: {
      label: 'Desfazer',
      run: () => {
        save((calc) => (calc.skills[id] ??= before));
        renderMemory();
      },
    },
  });
  ($('memory').querySelector('[data-train]') || document.querySelector('[data-tab].active')).focus({ preventScroll: true });
});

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
const paper = new Paper($('paper'), {
  rand,
  next,
  onGoal: reach,
  onSlip: (id) => (note(id, { ok: false }) ? `Guardei para o treino: volta ${whenBack(id)}.` : ''),
  guess: {
    on: () => loadCalc().guess,
    set: (on) => save((calc) => (calc.guess = on)),
    add(off) {
      if (off === null) return;
      save((calc) => calc.guesses.push(Math.round(off * 1000) / 1000));
      renderMemory();
    },
  },
});
const drill = new Drill($('drill'), {
  rand,
  next,
  load: loadCalc,
  due: () => dueSkills(loadCalc().skills, currentDay()),
  onAnswer: note,
  onFocus: studiedToday,
  doneToday: () => Boolean(loadCalc().days[currentDay()]),
  whenBack,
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
renderMemory();
show(location.hash === '#papel' ? 'papel' : 'treino');
window.addEventListener('hashchange', () => show(location.hash === '#papel' ? 'papel' : 'treino'));
initShortcuts(
  [
    { title: 'Conta e lógica', items: [{ keys: ['Enter'], what: 'Confere a resposta e segue' }, { keys: ['→', '←'], what: 'No papel, em “Aprender”: passo seguinte e passo anterior' }, { keys: ['0 a 9', ',', '⌫'], what: 'Na folha em branco: escreve no quadrado marcado, põe a vírgula e apaga. As setas andam' }] },
  ],
  $('btn-shortcuts')
);
watchLab();
// Página aberta de ontem: "volta amanhã" virou hoje, e o treino ainda não começado é refeito com o que venceu.
onNewDay(() => {
  renderMemory();
  if (!drill.running && !drill.over && !drill.shown && !drill.missed) drill.start();
});

document.documentElement.dataset.ready = '1';
