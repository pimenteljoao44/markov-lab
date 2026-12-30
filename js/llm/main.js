// Ponto de entrada do laboratório "Do Markov ao LLM": estado, componentes, ações e salvamento.
import { createLlmStore, corpusOf, keepRun, writtenTokens, sanitizeSettings, randomSeed, MAX_GENERATED } from './state.js';
import { step, generate, distribution } from './sampling.js';
import { nextCounts } from './ngram.js';
import { CORPORA, CUSTOM_CORPUS } from './corpus.js';
import { LLM_CHALLENGES, context } from './challenges.js';
import { LLM_TIPS, LLM_TOPICS } from './tips.js';
import { TextStage } from './components/TextStage.js';
import { SamplerBar } from './components/SamplerBar.js';
import { ContextPanel, MeasuresPanel, BridgePanel, renderWorkPanel } from './components/Panels.js';
import { CorpusDialog } from './components/CorpusDialog.js';
import { LabNotebook } from '../platform/LabNotebook.js';
import { LabDock } from '../platform/LabDock.js';
import { SideNav } from '../platform/SideNav.js';
import { initShortcuts } from '../platform/Shortcuts.js';
import { watchLab } from '../platform/studyDay.js';
import { initSiteNav, placeDock } from '../platform/SiteNav.js';
import { whenLeaving } from '../platform/sync/account.js';
import { afterLab } from '../platform/session.js';
import { toast } from '../components/Toast.js';
import { escapeHtml } from '../util.js';

const $ = (id) => document.getElementById(id);
const store = createLlmStore();
const { update } = store;

// ── caderno de teoria: todo botão "?" da página abre o conceito correspondente
const notebook = new LabNotebook({
  topics: LLM_TOPICS,
  tips: LLM_TIPS,
  context: () => context(store.get()),
  key: 'llmlab:caderno',
  onSeenChange: updateNotebookCount,
});
function updateNotebookCount() {
  const { seen, total } = notebook.seenCount();
  $('nb-count').textContent = `${seen}/${total}`;
}
updateNotebookCount();
$('btn-notebook').addEventListener('click', () => notebook.open());
document.addEventListener('click', (e) => {
  const tip = e.target.closest('[data-tip]');
  if (tip && LLM_TIPS[tip.dataset.tip]) notebook.open(tip.dataset.tip);
});

// ── ações
/** Apaga o que foi gerado e volta o sorteio ao começo da semente. */
function clearText(st) {
  st.steps = [];
  store.rewind();
}

function sortNext() {
  const s = store.get();
  if (s.derived.finished) return;
  const next = step(s.derived.model, writtenTokens(s), s.settings, store.rand);
  if (next) update((st) => st.steps.push(next), 'text');
}

/** Sempre a partir do começo da semente: mesma semente e mesmos ajustes dão a mesma frase. */
function runSentence() {
  const s = store.get();
  store.rewind();
  const steps = generate(s.derived.model, s.derived.prompt, s.settings, store.rand, MAX_GENERATED);
  update((st) => (st.steps = steps), 'text');
  update(keepRun, 'runs'); // depois da conta: a medida de cópia já é a desta frase
}

/** A pessoa faz o papel do sorteio: escolhe um token entre os que estão valendo. */
function choose(token) {
  const s = store.get();
  if (s.derived.finished) return;
  const seen = nextCounts(s.derived.model, writtenTokens(s));
  const pick = distribution(seen.counts, s.settings).find((x) => x.token === token && x.kept);
  if (!pick) return;
  update((st) => st.steps.push({ token, p: pick.p, base: pick.base, used: seen.used, backedOff: seen.backedOff, manual: true }), 'text');
}

function setSetting(key, value) {
  const s = store.get();
  const next = sanitizeSettings({ ...s.settings, [key]: value });
  if (next[key] === s.settings[key]) return;
  // Trocar a janela ou o tipo de token muda o modelo: o que foi gerado com o antigo deixa de fazer sentido.
  const structural = key === 'order' || key === 'mode';
  update((st) => {
    st.settings = next;
    if (structural) clearText(st);
  }, 'settings', ...(structural ? ['model', 'text'] : []));
}

function newSeed() {
  const had = store.get().steps.length > 0;
  update((st) => {
    st.settings.seed = randomSeed() % 100000;
    clearText(st);
  }, 'settings', 'text');
  if (had) runSentence();
}

function pickCorpus(id, text) {
  update((st) => {
    st.corpus.id = id;
    if (id === CUSTOM_CORPUS) st.corpus.custom = text;
    st.prompt = CORPORA[id]?.prompt ?? '';
    clearText(st);
  }, 'corpus', 'prompt', 'text');
  toast('Modelo treinado de novo', { type: 'ok', sub: `${store.get().derived.model.tokens} tokens lidos de “${corpusOf(store.get()).title}”.` });
}

// ── componentes
new TextStage($('gen-text'), $('gen-next'), store, {
  onPrompt: (text) => update((st) => {
    st.prompt = text.slice(0, 200);
    clearText(st);
  }, 'text'),
  onChoose: choose,
});
new SamplerBar($('simbar'), store, { onStep: sortNext, onRun: runSentence, onClear: () => update(clearText, 'text'), onSetting: setSetting, onSeed: newSeed });
new ContextPanel($('panel-context'), store);
new MeasuresPanel($('panel-measures'), store);
new BridgePanel($('panel-bridge'), store, {
  // O link segue normalmente; antes de sair, fica registrado que a ponte foi atravessada.
  onBridge() {
    update((st) => (st.flags.bridged = true), 'flags');
    store.save();
  },
});
renderWorkPanel($('panel-work'));
new SideNav(document.querySelector('.side'), [
  { id: 'panel-context', label: 'Contexto' },
  { id: 'panel-measures', label: 'Medidas' },
  { id: 'panel-bridge', label: 'Como Markov' },
  { id: 'panel-work', label: 'No trabalho' },
]);
new LabDock($('challenge-dock'), { store, challenges: LLM_CHALLENGES, context, exit: () => afterLab('llm') });
placeDock($('challenge-dock'), document.querySelector('main'));
initSiteNav();

const corpusDialog = new CorpusDialog(store, { onPick: pickCorpus });
$('btn-corpus').addEventListener('click', () => corpusDialog.open());

// ── faixa do modelo
function renderModelBar(s) {
  const d = s.derived;
  const corpus = corpusOf(s);
  $('model-title').textContent = corpus.title;
  $('model-sub').innerHTML = `${d.model.sentences} frases · ${d.model.tokens} tokens · vocabulário de ${d.model.vocab.length}
    <button type="button" class="q" data-tip="contagem" aria-label="Explicar como o modelo é treinado">?</button>
    <span class="mb-about">${escapeHtml(corpus.about)}</span>`;
}
store.subscribe((s, t) => {
  if (t.has('init') || t.has('corpus') || t.has('model')) renderModelBar(s);
});

// primeira renderização
update(null, 'init', 'challenge');

// ── salvamento
let saveTimer = null;
let kept = true; // a última gravação coube?
store.subscribe(() => {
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

// ── atalhos
initShortcuts(
  [
    {
      title: 'Gerar texto',
      items: [
        { keys: ['Espaço'], what: 'Sorteia o próximo token' },
        { keys: ['Enter'], what: 'Gera a frase inteira' },
      ],
    },
    {
      title: 'Barras do próximo token',
      items: [
        { keys: ['Tab'], what: 'Passa de barra em barra' },
        { keys: ['Enter'], what: 'Escolhe o token da barra em foco' },
      ],
    },
  ],
  $('btn-shortcuts')
);
document.addEventListener('keydown', (e) => {
  if (e.target.closest('input, select, textarea, button, summary, dialog, a, [contenteditable]')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    sortNext();
  } else if (e.code === 'Enter') {
    runSentence();
  }
});

watchLab(); // usar o laboratório conta como dia de estudo
notebook.followHash();

document.documentElement.dataset.ready = '1';
