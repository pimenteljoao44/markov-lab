// "Há outra versão": o mesmo texto mudou em dois lugares, e a pessoa é quem escolhe. Vale para dois aparelhos, para duas abas
// e para um dia recuperado. Escolher uma nunca apaga a outra: as duas trocam de lugar.
import { announce } from './account.js';
import { canon, loadOthers, setAside } from './others.js';
import { OTHERS_KEY, TRAIL_KEY } from '../progress.js';
import { WORK_KEY } from '../work.js';
import { SHEET_KEY } from '../../desk/progress.js';
import { TEMPLATES } from '../templates.js';
import { allItems } from '../syllabus.js';
import { escapeHtml } from '../../util.js';

const MARKOV_KEY = 'markovlab:v3';
const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** De um caminho para onde ele mora: a chave e os degraus dentro dela. "trilha:work/docs/ficha/uso" → docs, ficha, uso. */
function split(path) {
  const [key, ...steps] = path.split('/');
  return { key, steps: key === SHEET_KEY ? [] : steps };
}

/** O nome do lugar e o link que leva até ele. null: um caminho que este caderno não conhece, de um site mais novo. */
export function placeOf(path) {
  const { key, steps } = split(path);
  const item = allItems().find((x) => x.item.id === steps[1])?.item;
  if (key === TRAIL_KEY && steps[0] === 'notes' && item) return { title: item.title, kind: 'Explicação', href: `index.html#item=${item.id}` };
  if (key === WORK_KEY && steps[0] === 'docs' && item) {
    const field = TEMPLATES[steps[1]]?.fields.find((f) => f.id === steps[2]);
    if (field) return { title: `${item.title}: ${field.title}`, kind: 'Entrega', href: `entrega.html#${item.id}` };
  }
  if (key === SHEET_KEY) return { title: 'A folha do seu processo', kind: 'Mesa de decisão', href: 'mesa.html' };
  if (key === MARKOV_KEY && steps[0] === 'chains' && /^\d+$/.test(steps[1])) return { title: `O modelo do nível ${steps[1]}`, kind: 'Laboratório de Markov', href: 'markov.html' };
  return null;
}

/** As versões que esperam uma escolha: [{ id, path, text, whole }]. Com `path`, só as daquele campo. */
export function waiting(path, storage = localStorage) {
  return Object.entries(loadOthers(storage))
    .map(([id, v]) => ({ id, ...v }))
    .filter((v) => (path ? v.path === path : placeOf(v.path)));
}

function drop(id, storage) {
  const all = loadOthers(storage);
  delete all[id];
  storage.setItem(OTHERS_KEY, JSON.stringify(all));
}

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Põe a versão guardada no lugar da que está valendo, e guarda esta. Nada se perde se a página fechar no meio. */
export function swap(id, storage = localStorage) {
  const chosen = loadOthers(storage)[id];
  // Só lugares que este caderno conhece: o caminho vem de fora, e seguir qualquer um gravaria onde não deve.
  if (!chosen || !placeOf(chosen.path)) return false;
  const next = chosen.whole ? parse(chosen.text) : chosen.text;
  if (chosen.whole && !isMap(next)) return false;
  const { key, steps } = split(chosen.path);
  const saved = parse(storage.getItem(key));
  const top = { all: isMap(saved) ? saved : {} };
  let box = top;
  let name = 'all';
  for (const step of steps) {
    if (!isMap(box[name])) box[name] = {};
    [box, name] = [box[name], step];
  }
  const before = box[name];
  const text = chosen.whole ? canon(before) : before;
  const empty = !before || (isMap(before) && !Object.keys(before).length);
  if (!empty && text !== chosen.text) setAside([{ path: chosen.path, text, ...(chosen.whole && { whole: true }) }], storage);
  box[name] = next;
  storage.setItem(key, JSON.stringify(top.all));
  drop(id, storage);
  announce([key, OTHERS_KEY]);
  return true;
}

export function discard(id, storage = localStorage) {
  drop(id, storage);
  announce([OTHERS_KEY]);
}

/** O que mostrar de uma versão inteira, que não é texto: os nomes que a pessoa deu, que é por onde ela reconhece. */
function wholeText({ path, text }) {
  try {
    const value = parse(text);
    const names = path.startsWith(SHEET_KEY) ? value.steps.map((s) => s.name) : value.states.map((s) => s.label);
    return names.filter((x) => typeof x === 'string' && x).join(' → ') || 'Sem nomes';
  } catch {
    return 'Não dá para mostrar esta versão';
  }
}

/** Uma versão com as três escolhas. `named`: diz também de que lugar ela é, para a lista que junta todas. */
export function versionHtml(v, { named = false } = {}) {
  const place = placeOf(v.path);
  const what = named ? `<b>${escapeHtml(place.kind)}</b> ${escapeHtml(place.title)}` : 'Há outra versão deste texto, escrita em outro lugar ou em outro dia.';
  const about = escapeHtml(place?.title ?? 'este texto');
  return `<div class="other" data-version="${escapeHtml(v.id)}">
    <p class="other-what">${what}</p>
    <details><summary>Ver a outra versão</summary><p class="other-text">${escapeHtml(v.whole ? wholeText(v) : v.text)}</p></details>
    <div class="tool-row">
      <button type="button" class="btn btn-sm" data-version-use aria-label="Usar esta versão: ${about}">Usar esta</button>
      <button type="button" class="btn btn-sm btn-quiet" data-version-drop aria-label="Descartar a outra versão: ${about}">Descartar</button>
      ${named ? `<a class="text-btn" href="${place.href}">Ver a que está valendo</a>` : ''}
    </div></div>`;
}
export const versionsHtml = (path, storage = localStorage) => waiting(path, storage).map((v) => versionHtml(v)).join('');

/**
 * Atende os botões de versões dentro de `root`. `before` roda antes de trocar, para a página gravar o que ainda está na tela;
 * `after(o que se fez, caminho)`, depois, para ela devolver o foco ao campo. Descartar pede dois toques: o texto só existe ali.
 */
export function onVersions(root, { before = () => {}, after = () => {} } = {}) {
  root.addEventListener('click', (e) => {
    const id = e.target.closest('[data-version]')?.dataset.version;
    if (!id) return;
    const { path } = loadOthers()[id] ?? {};
    if (e.target.closest('[data-version-use]')) {
      before();
      swap(id);
      after('used', path);
    }
    const button = e.target.closest('[data-version-drop]');
    if (!button) return;
    if (!button.dataset.sure) {
      button.dataset.sure = '1';
      button.textContent = 'Descartar mesmo';
      return;
    }
    discard(id);
    after('dropped', path);
  });
}
