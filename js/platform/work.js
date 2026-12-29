// O trabalho escrito da pessoa além das explicações: o que ela conferiu na própria resposta e as entregas preenchidas.
// Fica numa chave só dele, para o progresso já publicado (trilha:v1) não mudar de formato.
export const WORK_KEY = 'trilha:work';

const MAX_TEXT = 6000;
const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);

/** { rubric: { item: [ids dos pontos marcados] }, docs: { item: { campo: texto } } }, sempre válido. */
export function loadWork(storage = localStorage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(WORK_KEY)) || {};
  } catch {
    /* salvamento corrompido: começa vazio */
  }
  const work = { rubric: {}, docs: {} };
  if (isMap(saved.rubric)) for (const [id, points] of Object.entries(saved.rubric)) if (Array.isArray(points)) work.rubric[id] = points.filter((p) => typeof p === 'string').slice(0, 20);
  if (isMap(saved.docs)) {
    for (const [id, fields] of Object.entries(saved.docs)) {
      if (!isMap(fields)) continue;
      work.docs[id] = Object.fromEntries(Object.entries(fields).filter(([, text]) => typeof text === 'string').map(([k, text]) => [k, text.slice(0, MAX_TEXT)]));
    }
  }
  return work;
}

/** Muda uma parte e grava por cima do que está salvo agora, não do que a página lembra: outra aba pode ter mudado o resto. */
export function updateWork(change, storage = localStorage) {
  const work = loadWork(storage);
  change(work);
  try {
    storage.setItem(WORK_KEY, JSON.stringify(work));
    return true;
  } catch {
    return false;
  }
}

/** Uma explicação está conferida quando a pessoa passou pela lista, mesmo que tenha marcado poucos pontos. */
export const isChecked = (work, itemId) => Array.isArray(work.rubric[itemId]);
