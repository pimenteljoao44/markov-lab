// O que há num caderno, em poucas palavras: para a pessoa reconhecer o dela antes de juntar dois.
import { LABS } from '../labs.js';
import { LOG_KEY, REVIEW_KEY } from '../review.js';
import { TRAIL_KEY, OTHERS_KEY } from '../progress.js';
import { WORK_KEY } from '../work.js';

const list = new Intl.ListFormat('pt-BR');
const size = (v) => (Array.isArray(v) ? v.length : 0); // o que vem de fora pode ter qualquer coisa no lugar da lista
const count = (n, one, many) => (n ? [`${n} ${n === 1 ? one : many}`] : []);
const filled = (map) => Object.values(map ?? {}).filter((v) => typeof v === 'string' && v.trim()).length;

/** `textOf(chave)` devolve o texto gravado, ou null. "4 marcas, 2 explicações e 1 dia de estudo"; '' quando não há nada. */
export function describe(textOf) {
  const read = (key) => {
    try {
      return JSON.parse(textOf(key)) || {};
    } catch {
      return {};
    }
  };
  const trail = read(TRAIL_KEY);
  const started = Object.values(LABS).filter((lab) => lab.progress?.some((p) => size(read(p.key)[p.field]))).length;
  return list.format([
    ...count(size(trail.checks), 'marca na trilha', 'marcas na trilha'),
    ...count(filled(trail.notes), 'explicação escrita', 'explicações escritas'),
    ...count(Object.values(read(WORK_KEY).docs ?? {}).filter(filled).length, 'entrega começada', 'entregas começadas'),
    ...count(started, 'laboratório começado', 'laboratórios começados'),
    ...count(size(read(LOG_KEY).days), 'dia de estudo', 'dias de estudo'),
  ]);
}

const NAMES = { [TRAIL_KEY]: 'marcas e explicações', [WORK_KEY]: 'entregas', [REVIEW_KEY]: 'revisão', [LOG_KEY]: 'dias de estudo', [OTHERS_KEY]: 'versões guardadas' };
/** As partes do caderno a que estas chaves pertencem, sem repetir: "marcas e explicações, Mesa de decisão". */
export const partsOf = (keys) => [...new Set(keys.map((key) => NAMES[key] ?? Object.values(LABS).find((lab) => lab.storage?.includes(key))?.title ?? 'outras partes'))].join(', ');
