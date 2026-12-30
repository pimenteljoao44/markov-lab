// Quando o mesmo texto muda em dois lugares, um fica no campo e o outro espera aqui, inteiro, até a pessoa decidir.
// Vale para dois aparelhos e para duas abas. `path` diz de que campo ele é: "trilha:v1/notes/explica-rag".
import { OTHERS_KEY } from '../progress.js';

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** O mesmo conteúdo dá sempre o mesmo texto, em qualquer ordem de campos: comparar vira comparar duas palavras. */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canon(x === undefined ? null : x)).join()}]`;
  if (isMap(v)) return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join()}}`;
  return JSON.stringify(v) ?? 'null';
}

/** Só o que tem forma de versão guardada. `whole`: não é texto, é um modelo ou uma folha inteira, em JSON. */
export const readOthers = (raw) =>
  Object.fromEntries(Object.entries(isMap(raw) ? raw : {}).filter(([, x]) => isMap(x) && typeof x.path === 'string' && typeof x.text === 'string').map(([id, x]) => [id, { path: x.path, text: x.text, ...(x.whole === true && { whole: true }), ...(Number.isInteger(x.again) && { again: x.again }) }]));

export function loadOthers(storage = localStorage) {
  try {
    return readOthers(JSON.parse(storage.getItem(OTHERS_KEY)));
  } catch {
    return {}; // salvamento corrompido: não pode travar quem precisa guardar mais um
  }
}

/** Um nome que é sempre o mesmo para o mesmo texto no mesmo campo: guardar duas vezes não cria duas versões. */
export function otherId({ path, text }) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0;
  return `${path}#${h.toString(36)}${text.length.toString(36)}`;
}

/**
 * Guarda as versões. Deixa a falha de gravação subir: quem chama não pode gravar por cima do que não conseguiu guardar.
 *
 * A que já esperava e perdeu a vez de novo ganha uma marca (`again`). Sem ela, pareceria igual à de antes, e o aparelho que a
 * tirou da lista, por tê-la posto no campo, a tiraria daqui também: do único lugar em que ainda está. Recuperar um dia não é
 * perder a vez (`lost` falso): repetir não pode mudar nada.
 */
export function setAside(others, storage = localStorage, lost = true) {
  if (!others.length) return;
  const kept = loadOthers(storage);
  for (const other of others) {
    const id = otherId(other);
    if (!kept[id]) kept[id] = other;
    else if (lost) kept[id] = { ...other, again: (kept[id].again ?? 0) + 1 };
  }
  storage.setItem(OTHERS_KEY, JSON.stringify(kept));
}

/**
 * O que está gravado num campo e seria apagado pelo que se escreveu aqui. `edits`: { campo: como ele estava quando se
 * começou a escrever }. Se está gravada outra coisa, foi outra aba ou outro aparelho; quem continuou o texto de lá não o apaga.
 */
export function overwritten(edits, stored, mine, prefix) {
  return [...edits].filter(([id, before]) => stored[id] && stored[id] !== before && !(mine[id] || '').includes(stored[id])).map(([id]) => ({ path: `${prefix}/${id}`, text: stored[id] }));
}
