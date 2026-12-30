// "Há outra versão": o mesmo texto mudou em dois lugares, e a pessoa é quem escolhe. Vale para dois aparelhos, para duas abas
// e para um dia recuperado. Escolher uma nunca apaga a outra: as duas trocam de lugar.
import { announce } from './account.js';
import { canon, loadOthers, readOthers, setAside, split, valueAt } from './others.js';
import { OTHERS_KEY, TRAIL_KEY } from '../progress.js';
import { WORK_KEY } from '../work.js';
import { SHEET_KEY } from '../../desk/progress.js';
import { TEMPLATES } from '../templates.js';
import { allItems } from '../syllabus.js';
import { escapeHtml } from '../../util.js';
import { toast } from '../../components/Toast.js';

const MARKOV_KEY = 'markovlab:v3';
const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** O nome do lugar e o link que leva até ele. null: um caminho que este caderno não conhece, de um site mais novo. */
export function placeOf(path) {
  const { key, steps } = split(path);
  const depth = { [TRAIL_KEY]: 2, [WORK_KEY]: 3, [SHEET_KEY]: 0, [MARKOV_KEY]: 2 }[key];
  if (steps.length !== depth) return null; // um degrau a mais gravaria dentro do texto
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

function parse(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** O que está valendo num lugar, na mesma forma em que uma versão é guardada. */
const current = (version, storage) => valueAt(version, storage.getItem(split(version.path).key));

/**
 * As versões que esperam uma escolha: [{ id, path, text, whole }]. Com `path`, só as daquele campo. A que é igual à que está
 * valendo não espera nada: acontece quando a outra ponta da conversa ainda não chegou.
 */
export function waiting(path, storage = localStorage) {
  return Object.entries(loadOthers(storage))
    .map(([id, v]) => ({ id, ...v }))
    .filter((v) => (!path || v.path === path) && placeOf(v.path) && current(v, storage) !== v.text);
}

/**
 * Abrir uma cópia, para quem tem conta, troca o caderno em todos os aparelhos. O texto e o modelo que a cópia tirou ou trocou
 * ficam esperando ao lado, em vez de sumir de um aparelho em que ninguém abriu nada. Devolve quantos foram. `except`: outro
 * caderno, cujo conteúdo não é novidade para ninguém e não precisa ser guardado.
 */
export function keepReplaced(before, storage = localStorage, except = {}) {
  const lost = [];
  const known = { getItem: (key) => except[key] ?? null };
  const compare = (path, was, whole = false) => {
    const text = whole ? canon(was) : was;
    const now = current({ path, whole }, storage);
    if (typeof text === 'string' && text.trim() && (whole ? now !== text : !(now ?? '').includes(text)) && current({ path, whole }, known) !== text) lost.push({ path, text, ...(whole && { whole }) });
  };
  const was = (key) => parse(before[key] ?? null) ?? {};
  for (const [id, text] of Object.entries(was(TRAIL_KEY).notes ?? {})) compare(`${TRAIL_KEY}/notes/${id}`, text);
  for (const [id, doc] of Object.entries(was(WORK_KEY).docs ?? {})) for (const [field, text] of Object.entries(doc ?? {})) compare(`${WORK_KEY}/docs/${id}/${field}`, text);
  if (was(SHEET_KEY).touched) compare(`${SHEET_KEY}/folha`, was(SHEET_KEY), true);
  for (const [n, chain] of Object.entries(was(MARKOV_KEY).chains ?? {})) if (isMap(chain)) compare(`${MARKOV_KEY}/chains/${n}`, chain, true);
  const ours = lost.filter((v) => placeOf(v.path));
  setAside(ours, storage);
  return ours.length;
}

function drop(id, storage) {
  const all = loadOthers(storage);
  delete all[id];
  storage.setItem(OTHERS_KEY, JSON.stringify(all));
}

/**
 * Desfazer a abertura de uma cópia (`copy`) põe de volta o caderno de antes (`before`), e o que chegou de outro aparelho nesse
 * meio-tempo (`now`) não estava em nenhum dos dois: fica ao lado, seja texto de um campo ou versão que já esperava.
 */
export function keepArrived(now, before, copy, storage = localStorage) {
  keepReplaced(now, storage, copy);
  const listed = (data) => readOthers(parse(data[OTHERS_KEY] ?? null) ?? {});
  const known = { ...listed(before), ...listed(copy) };
  setAside(Object.entries(listed(now)).filter(([id, v]) => !(id in known) && placeOf(v.path) && current(v, storage) !== v.text).map(([, v]) => v), storage, false);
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

const DROP = 'Descartar';
const DROP_SURE = 'Descartar mesmo';
const SETTLE = 700; // o segundo toque de um toque duplo não é uma resposta
const FORGET = 8000; // e um toque esquecido não deixa o botão armado
/** Versão → quando recebeu o primeiro toque. É da versão, e não do botão: a lista pode ser refeita entre um toque e outro. */
const armed = new Map();

/** Uma versão com as três escolhas. `named`: diz também de que lugar ela é, para a lista que junta todas. */
export function versionHtml(v, { named = false } = {}) {
  const place = placeOf(v.path);
  const what = named ? `<b>${escapeHtml(place.kind)}</b> ${escapeHtml(place.title)}` : 'Há outra versão deste texto, escrita em outro lugar ou em outro dia.';
  const about = escapeHtml(place.title);
  const sure = armed.has(v.id);
  return `<div class="other" data-version="${escapeHtml(v.id)}">
    <p class="other-what">${what}</p>
    <details><summary>Ver a outra versão</summary><p class="other-text">${escapeHtml(v.whole ? wholeText(v) : v.text)}</p></details>
    <div class="tool-row">
      <button type="button" class="btn btn-sm" data-version-use aria-label="Usar esta versão: ${about}">Usar esta</button>
      <button type="button" class="btn btn-sm btn-quiet" data-version-drop aria-label="${sure ? 'Confirmar: ' : ''}Descartar a outra versão: ${about}">${sure ? DROP_SURE : DROP}</button>
      ${named ? `<a class="text-btn" href="${place.href}">Ver a que está valendo</a>` : ''}
    </div><p class="sr" role="status" data-version-said></p></div>`;
}
export const versionsHtml = (path, storage = localStorage) => waiting(path, storage).map((v) => versionHtml(v)).join('');

/** Primeiro toque: pergunta, para quem vê e para quem ouve. Devolve se já dá para descartar. */
function confirmDrop(id) {
  const since = armed.get(id);
  if (since !== undefined) return performance.now() - since > SETTLE;
  const label = (sure) => {
    for (const box of document.querySelectorAll('[data-version]')) {
      if (box.dataset.version !== id) continue;
      const button = box.querySelector('[data-version-drop]');
      button.textContent = sure ? DROP_SURE : DROP;
      button.setAttribute('aria-label', `${sure ? 'Confirmar: ' : ''}${button.getAttribute('aria-label').replace('Confirmar: ', '')}`);
      box.querySelector('[data-version-said]').textContent = sure ? 'Toque de novo para descartar.' : '';
    }
  };
  armed.set(id, performance.now());
  label(true);
  setTimeout(() => armed.delete(id) && label(false), FORGET);
  return false;
}

/**
 * Atende os botões de versões dentro de `root`. `before` roda antes de trocar, para a página gravar o que ainda está na tela;
 * `after(o que se fez, caminho)`, depois, para ela devolver o foco ao campo.
 */
export function onVersions(root, { before = () => {}, after = () => {} } = {}) {
  root.addEventListener('keydown', (e) => e.repeat && e.key === 'Enter' && e.target.closest('[data-version-drop]') && e.preventDefault());
  root.addEventListener('click', (e) => {
    const id = e.target.closest('[data-version]')?.dataset.version;
    const version = id && loadOthers()[id];
    if (!version) return;
    const drop = e.target.closest('[data-version-drop]');
    try {
      if (e.target.closest('[data-version-use]')) {
        before();
        if (swap(id)) after('used', version.path);
      } else if (drop && confirmDrop(id)) {
        armed.delete(id);
        discard(id);
        after('dropped', version.path);
        toast('Versão descartada', {
          sub: 'Ela só existia aqui.',
          timeout: 12000,
          action: { label: 'Desfazer', run: () => { setAside([version]); announce([OTHERS_KEY]); } },
        });
      }
    } catch {
      toast('Não deu para trocar', { type: 'warn', sub: 'O navegador está sem espaço. As duas versões continuam guardadas.', timeout: 8000 });
    }
  });
}
