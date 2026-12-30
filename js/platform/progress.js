// Progresso da trilha: o que foi marcado à mão fica aqui; o que acontece dentro de um laboratório
// é lido do salvamento do próprio laboratório, para nunca haver dois números para a mesma coisa.
import { allPhases } from './syllabus.js';
import { LABS } from './labs.js';
import { TERMS } from './cards.js';
import { WORK_KEY } from './work.js';
import { envelopesDone } from '../envelopes/progress.js';
import { markCleared } from './sync/account.js';
import { REVIEW_KEY, LOG_KEY, buildDeck, ensureStates, loadReview, saveReview } from './review.js';

export const TRAIL_KEY = 'trilha:v1';
/** Textos escritos em dois aparelhos ao mesmo tempo: um ficou no campo, e o outro espera aqui (veja sync/merge.js). */
export const OTHERS_KEY = 'trilha:outras';
/** Quais fases estão abertas na tela. É preferência de exibição, não progresso: fica fora da cópia. */
export const TRAIL_UI_KEY = 'trilha:ui';
/** Uma explicação com menos que isso ainda é um título, não um entendimento. */
export const MIN_EXPLAIN = 80;
/** Tudo que a própria trilha guarda e a cópia de segurança leva: progresso, cronograma de revisão, dias de estudo, autocorreção e entregas. */
const OWN_KEYS = [TRAIL_KEY, REVIEW_KEY, LOG_KEY, WORK_KEY, OTHERS_KEY];

function read(storage, key) {
  try {
    return JSON.parse(storage.getItem(key)) || {};
  } catch {
    return {};
  }
}

/** { checks: Set de itens marcados, notes: { item: texto } } */
export function loadTrail(storage = localStorage) {
  const saved = read(storage, TRAIL_KEY);
  const notes = {};
  if (saved.notes && typeof saved.notes === 'object') {
    for (const [id, text] of Object.entries(saved.notes)) if (typeof text === 'string') notes[id] = text.slice(0, 4000);
  }
  return { checks: new Set(Array.isArray(saved.checks) ? saved.checks.filter((x) => typeof x === 'string') : []), notes };
}

/** A trilha como ela é gravada e como vai na cópia de segurança. */
export const trailText = (trail) => JSON.stringify({ checks: [...trail.checks], notes: trail.notes });

export function saveTrail(trail, storage = localStorage) {
  try {
    storage.setItem(TRAIL_KEY, trailText(trail));
    return true;
  } catch {
    return false; // armazenamento indisponível: a página continua funcionando até ser fechada
  }
}

/** Conta, no que o laboratório salvou, quantos dos ids escolhidos já foram feitos. */
function countLab(labId, idsOf, storage) {
  const lab = LABS[labId];
  if (!lab?.progress) return { done: 0, total: 0 };
  let done = 0;
  let total = 0;
  for (const part of lab.progress) {
    const ids = idsOf(part);
    const list = read(storage, part.key)[part.field];
    const valid = new Set(ids);
    total += ids.length;
    // Só conta o que ainda existe: um desafio removido não pode inflar o progresso.
    if (Array.isArray(list)) done += new Set(list.filter((id) => valid.has(id))).size;
  }
  return { done, total };
}

/** Quanto de um laboratório já foi feito, lido do que ele mesmo salvou: { done, total }. */
export const labProgress = (labId, storage = localStorage) => countLab(labId, (part) => part.ids, storage);

/** Quanto do essencial já foi feito. Laboratório sem parte essencial marcada é essencial por inteiro. */
export const labEssential = (labId, storage = localStorage) => countLab(labId, (part) => part.essential ?? part.ids, storage);

/** Fração concluída de um item, entre 0 e 1. */
export function itemProgress(item, trail, storage = localStorage) {
  if (item.kind === 'lab') {
    const { done, total } = labProgress(item.lab, storage);
    return total ? done / total : 0;
  }
  if (item.kind === 'explica') return (trail.notes[item.id] || '').trim().length >= MIN_EXPLAIN ? 1 : 0;
  return trail.checks.has(item.id) ? 1 : 0;
}

const itemsOf = (phase) => phase.modules.flatMap((m) => m.items);

/** Módulos em que a pessoa já fez alguma coisa: só deles os cartões de revisão entram no baralho. */
export function startedModules(trail, storage = localStorage) {
  const started = new Set();
  for (const phase of allPhases()) {
    for (const module of phase.modules) {
      const touched = module.items.some((item) => (itemProgress(item, trail, storage) > 0 && !LABS[item.lab]?.daily && LABS[item.lab]?.opensCards !== false) || (item.kind === 'explica' && (trail.notes[item.id] || '').trim()));
      if (touched) started.add(module.id);
    }
  }
  return started;
}
/** Laboratório ainda não construído não entra na conta: não dá para concluir o que não existe. */
const countable = (item) => !(item.kind === 'lab' && !LABS[item.lab]?.href);

export function phaseProgress(phase, trail, storage = localStorage) {
  const items = itemsOf(phase).filter(countable);
  const done = items.reduce((sum, item) => sum + itemProgress(item, trail, storage), 0);
  return { done, total: items.length, fraction: items.length ? done / items.length : 0 };
}

export function overallProgress(trail, storage = localStorage) {
  const parts = allPhases().map((p) => phaseProgress(p, trail, storage));
  const done = parts.reduce((s, p) => s + p.done, 0);
  const total = parts.reduce((s, p) => s + p.total, 0);
  return { done, total, fraction: total ? done / total : 0 };
}

/** Já dá para seguir: o item está feito ou, num laboratório, o essencial dele está. */
export function isEnough(item, trail, storage = localStorage) {
  if (item.kind !== 'lab') return itemProgress(item, trail, storage) === 1;
  const { done, total } = labEssential(item.lab, storage);
  return total > 0 && done === total;
}

function firstOpen(isDone) {
  for (const phase of allPhases()) {
    for (const module of phase.modules) {
      for (const item of module.items) if (countable(item) && !isDone(item, module)) return { phase, module, item };
    }
  }
  return null;
}

/**
 * O primeiro item ainda aberto, na ordem da trilha: é a resposta para "o que eu faço agora?".
 * Primeiro o essencial de tudo; só depois volta para o que ficou por aprofundar (`deepen`). Sem isso, um
 * laboratório comprido prende a pessoa no mesmo lugar por semanas, mesmo com o resto da fase feito.
 * Laboratório de um módulo que a pessoa já explicou também é aprofundar: um laboratório novo não pode puxar para trás
 * quem já passou por ali.
 */
export function nextStep(trail, storage = localStorage) {
  const told = (module) => module.items.some((i) => i.kind === 'explica' && itemProgress(i, trail, storage) === 1);
  const open = firstOpen((item, module) => isEnough(item, trail, storage) || (item.kind === 'lab' && told(module)));
  if (open) return { ...open, deepen: false };
  const rest = firstOpen((item) => itemProgress(item, trail, storage) === 1);
  return rest && { ...rest, deepen: true };
}

/** As experiências que a pessoa já fez. São elas que liberam os cartões que falam delas (`after`). */
export const openedExperiences = (storage = localStorage) => new Set(envelopesDone(storage) ? ['envelopes'] : []);

/** O baralho de hoje: termos dos módulos já começados e as explicações escritas. */
export function todayDeck(trail, storage = localStorage) {
  return buildDeck({ terms: TERMS, phases: allPhases(), notes: trail.notes, started: startedModules(trail, storage), minLength: MIN_EXPLAIN, opened: openedExperiences(storage) });
}

/**
 * O baralho e o cronograma de hoje. Quando uma explicação aparece pela primeira vez ela ganha a data da
 * primeira revisão e isso é gravado na hora: sem gravar, a data escorregaria um dia a cada visita e a revisão nunca chegaria.
 */
export function syncReview(trail, today, storage = localStorage) {
  const deck = todayDeck(trail, storage);
  const loaded = loadReview(storage);
  const review = ensureStates(deck, loaded, today);
  if (review !== loaded) saveReview(review, storage);
  return { deck, review };
}

/** Todas as chaves que a plataforma usa: as da trilha e as de cada laboratório. */
const platformKeys = () => [...OWN_KEYS, ...Object.values(LABS).flatMap((lab) => lab.storage || [])];

/**
 * O aviso `storage` traz qualquer chave do domínio: de outro projeto, de um ajuste de tela. Só estas mudam o que a trilha e a
 * revisão mostram. `null` é o aviso de quem limpou tudo.
 */
export const isProgressKey = (key) => key === null || key === TRAIL_UI_KEY || platformKeys().includes(key);

/** Tira o caderno deste aparelho. Só depois de ele estar guardado em outro lugar: na conta ou num arquivo. */
export function clearDevice() {
  markCleared(); // antes: as outras abas param de gravar o que têm na memória
  for (const key of [...platformKeys(), TRAIL_UI_KEY]) localStorage.removeItem(key);
}

/** Vazio de propósito: é um recado para a conta (veja `rollback`). Num arquivo, apagaria essa parte do caderno de quem o abrisse. */
const EMPTIED = '{}';

/** Tudo que a plataforma guarda neste navegador, para levar a outro computador ou guardar cópia. */
export function exportAll(storage = localStorage) {
  const data = {};
  for (const key of platformKeys()) {
    const raw = storage.getItem(key);
    if (raw !== null && raw !== EMPTIED) data[key] = raw;
  }
  return { format: 'caderno-ia', version: 1, data };
}

/**
 * Volta exatamente ao que exportAll guardou. Serve só para desfazer. O que não existia fica vazio, em vez de sumir: para a
 * conta, chave ausente é aparelho novo, que precisa receber tudo de volta, e vazia é alguém que tirou de propósito.
 *
 * Primeiro abre espaço, depois grava: com o navegador quase cheio, o que era de antes cabia, mas não ao lado do que entrou.
 */
export function rollback(copy, storage = localStorage) {
  const changed = platformKeys().filter((key) => storage.getItem(key) !== null || key in copy.data).filter((key) => storage.getItem(key) !== copy.data[key]);
  for (const key of changed) storage.removeItem(key);
  for (const key of changed) storage.setItem(key, copy.data[key] ?? EMPTIED);
}

/**
 * Recoloca uma cópia. Só aceita as chaves que a própria plataforma usa e só JSON válido. A parte que o arquivo não
 * traz fica como está: uma cópia feita antes de existir a revisão não pode apagar o cronograma de hoje. A parte que ele traz
 * entra inteira no lugar da daqui: marcas e explicações não se somam. Menos as versões que esperam uma escolha: cada uma é o
 * único exemplar de um texto, então as do arquivo entram junto das daqui.
 */
export function importAll(file, storage = localStorage) {
  const read = (text) => {
    try {
      return JSON.parse(text) || {};
    } catch {
      return {};
    }
  };
  if (file?.format !== 'caderno-ia' || typeof file.data !== 'object' || !file.data) throw new Error('Este arquivo não é uma cópia do caderno.');
  const allowed = new Set(platformKeys());
  const before = exportAll(storage);
  let restored = 0;
  for (const [key, raw] of Object.entries(file.data)) {
    if (!allowed.has(key) || typeof raw !== 'string' || raw === EMPTIED) continue;
    try {
      JSON.parse(raw);
    } catch {
      continue;
    }
    try {
      storage.setItem(key, key === OTHERS_KEY ? JSON.stringify({ ...read(raw), ...read(storage.getItem(key)) }) : raw);
    } catch {
      rollback(before, storage); // meia cópia seria pior que nenhuma
      throw new Error('O navegador não deixou guardar a cópia inteira. Nada foi mudado.');
    }
    restored++;
  }
  if (!restored) throw new Error('A cópia não tem nada que este caderno reconheça.');
  return restored;
}

/**
 * Tudo que a pessoa escreveu nos itens "Explique", na ordem da trilha, como um documento em Markdown.
 * Devolve texto vazio quando ainda não há nada escrito.
 */
export function notesMarkdown(trail) {
  const phases = [];
  for (const phase of allPhases()) {
    const modules = [];
    for (const module of phase.modules) {
      const answers = module.items
        .filter((item) => item.kind === 'explica' && (trail.notes[item.id] || '').trim())
        .map((item) => `**${item.title}**\n\n${trail.notes[item.id].trim()}`);
      if (answers.length) modules.push(`### ${module.title}\n\n${answers.join('\n\n')}`);
    }
    if (modules.length) phases.push(`## Fase ${phase.num}: ${phase.title}\n\n${modules.join('\n\n')}`);
  }
  return phases.length ? `# Caderno de IA aplicada: minhas explicações\n\n${phases.join('\n\n')}\n` : '';
}
