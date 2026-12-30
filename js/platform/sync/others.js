// Quando o mesmo texto muda em dois lugares, um fica no campo e o outro espera aqui, inteiro, até a pessoa decidir.
// Vale para dois aparelhos e para duas abas. `path` diz de que campo ele é: "trilha:v1/notes/explica-rag".
import { OTHERS_KEY } from '../progress.js';
import { SHEET_KEY } from '../../desk/progress.js';

const isMap = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** O mesmo conteúdo dá sempre o mesmo texto, em qualquer ordem de campos: comparar vira comparar duas palavras. */
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map((x) => canon(x === undefined ? null : x)).join()}]`;
  if (isMap(v)) return `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join()}}`;
  return JSON.stringify(v) ?? 'null';
}

/** De um caminho para onde ele mora: a chave e os degraus dentro dela. "trilha:work/docs/ficha/uso" → docs, ficha, uso. */
export function split(path) {
  const [key, ...steps] = path.split('/');
  return { key, steps: path === `${SHEET_KEY}/folha` ? [] : steps }; // a folha vale inteira: não há degrau dentro dela
}

/** O que há no lugar de uma versão, na mesma forma em que ela é guardada. `raw`: o que está gravado na chave dela. */
export function valueAt({ path, whole }, raw) {
  let saved = null;
  try {
    saved = JSON.parse(raw);
  } catch {
    // salvamento corrompido: não há nada no lugar
  }
  const value = split(path).steps.reduce((box, step) => (isMap(box) && Object.hasOwn(box, step) ? box[step] : undefined), saved);
  return whole ? canon(value) : value;
}

/** As versões que valem em `before` e deixam de valer em `next`: o que há numa chave antes e depois de juntar. */
const outOfField = (versions, key, before, next) =>
  Object.values(versions).filter((v) => {
    if (split(v.path).key !== key || valueAt(v, before) !== v.text) return false;
    const now = valueAt(v, next);
    return v.whole ? now !== v.text : !(now ?? '').includes(v.text);
  });

/**
 * O que saiu do campo sem que a comparação dos textos perceba. Escolher uma versão da lista pode pôr no campo o mesmo texto que
 * estava lá da última vez que o aparelho e a conta combinaram: ele foi e voltou, e parece que ninguém mexeu. Quem o escolheu
 * vai tirá-lo da lista, então, perdendo o campo, ele tem de voltar para ela. Vale para os dois lados:
 *   o que está no campo da conta (`theirs`) e ainda na lista, escolhido em outro aparelho;
 *   o que está no campo daqui (`mine`), já saiu da lista daqui e ainda está na da conta (`before`, a última que se combinou).
 */
export function displaced(key, { mine, theirs, next }, { here, there, before }) {
  const chosen = Object.fromEntries(Object.entries(before).filter(([id]) => !here[id]));
  return [...outOfField({ ...there, ...here }, key, theirs, next), ...outOfField(chosen, key, mine, next)];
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

let last = 0;
/** Um número que não se repete, nem em outro aparelho: a hora, com três casas de acaso. */
const stamp = () => (last = Math.max(last + 1, Date.now() * 1000 + Math.floor(Math.random() * 1000)));

/**
 * Guarda as versões. Deixa a falha de gravação subir: quem chama não pode gravar por cima do que não conseguiu guardar.
 *
 * Cada ida para a lista é um acontecimento novo, com etiqueta própria (`again`), mesmo que o texto já tenha esperado antes. Sem
 * ela, pareceria a de antes, e o aparelho que a tirou da lista, por tê-la posto no campo, a tiraria daqui também: do único lugar
 * em que ainda está. Recuperar um dia não é perder a vez (`lost` falso): o que já espera fica como está, e repetir não muda nada.
 */
export function setAside(others, storage = localStorage, lost = true) {
  if (!others.length) return;
  const kept = loadOthers(storage);
  for (const other of others) {
    const id = otherId(other);
    if (!kept[id] || lost) kept[id] = { ...other, again: stamp() };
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
