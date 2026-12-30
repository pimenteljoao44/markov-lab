// Estado de uma história em partes (Três envelopes, O agente de 95%): em que parte a pessoa está, até que passo foi em
// cada uma e o que apostou. As regras são as mesmas para todas: a primeira aposta é a que vale, terminar não se desfaz, e
// duas abas se juntam em vez de uma apagar a outra. Aqui não há tela: a folha está em StorySheet.js.
import { createStore } from './tinyStore.js';

/** Quem pulou a aposta. Fica anotado, para a tela não dizer "você disse" de quem não disse. */
export const SKIPPED = -1;

export const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

/**
 * key: chave no armazenamento; parts: id de cada parte; last: último passo de cada uma, onde não há mais o que abrir.
 * bets: quantas opções tem cada pergunta (uma resposta salva fora disso não é resposta).
 * needs: por parte, de que passo em diante cada aposta já tem de existir.
 * fields: o que mais se guarda, { nome: { read(valor) → valor aceito ou undefined, shared } }. `shared` é o que tem de ser
 *   igual nas duas abas da mesma rodada, como a semente dos sorteios.
 * tools: as partes que são ferramenta, e não história. Feitas uma vez, ficam abertas mesmo num recomeço: a pessoa volta ao
 *   que escreveu ali sem responder tudo de novo.
 */
export function storyState({ key, parts, last, bets: options, needs, fields = {}, tools = [] }) {
  const names = Object.keys(fields);

  function load(storage) {
    try {
      const raw = JSON.parse(storage.getItem(key));
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  const doneIn = (raw) => (Array.isArray(raw.done) ? parts.filter((id) => raw.done.includes(id)) : []);

  /** Um salvamento com passo adiante e sem a aposta que ele pede volta para ela. */
  function reachable(step, part, bets) {
    for (let s = 1; s <= step; s++) if (needs[part][s] && bets[needs[part][s]] === undefined) return s - 1;
    return step;
  }

  /** Lê um salvamento sem confiar nele. */
  function read(raw) {
    const bets = {};
    for (const [id, n] of Object.entries(options)) if (int(raw.bets?.[id], SKIPPED, n - 1)) bets[id] = raw.bets[id];
    const steps = last.map((end, i) => reachable(int(raw.steps?.[i], 0, end) ? raw.steps[i] : 0, i, bets));
    const s = { at: raw.at, steps, bets, done: doneIn(raw), round: int(raw.round, 0, 1e6) ? raw.round : 0 };
    for (const name of names) s[name] = fields[name].read(raw[name]);
    return s;
  }

  const isTool = (s, i) => int(i, 0, parts.length - 1) && tools.includes(parts[i]) && s.done.includes(parts[i]);

  /** Só se está numa parte se as anteriores já foram até o fim, ou se ela é uma ferramenta já usada. */
  function settle(s) {
    const open = s.steps.findIndex((x, i) => x < last[i]);
    const furthest = open < 0 ? parts.length - 1 : open;
    if (!int(s.at, 0, furthest) && !isTool(s, s.at)) s.at = furthest;
  }

  /**
   * Junta o que outra aba gravou. Na mesma rodada, vale o passo mais adiantado de cada parte e a aposta que já estava
   * gravada, que foi a primeira. Se a outra aba recomeçou, a rodada dela é a que vale. Terminar não se desfaz nunca.
   * `follow`: esta aba está acompanhando a outra, e não gravando; então adota também o que não é aposta.
   */
  function mergeSaved(s, storage, { follow = false } = {}) {
    const other = read(load(storage));
    s.done = parts.filter((id) => s.done.includes(id) || other.done.includes(id));
    if (other.round < s.round) return;
    const adopt = (pick) => names.forEach((name) => pick(name) && other[name] !== undefined && (s[name] = other[name]));
    if (other.round > s.round) {
      Object.assign(s, { steps: other.steps, bets: other.bets, round: other.round });
      adopt(() => true);
    } else {
      Object.assign(s.bets, other.bets);
      adopt((name) => follow || fields[name].shared);
      s.steps = s.steps.map((x, i) => reachable(Math.max(x, other.steps[i]), i, s.bets));
    }
    settle(s);
  }

  /** fresh: o valor inicial de cada campo de `fields`, para quem chega sem salvamento. */
  function create(storage, fresh = {}) {
    const initial = read(load(storage));
    for (const name of names) initial[name] ??= fresh[name];
    settle(initial);
    const store = createStore(initial);
    store.save = () => {
      const s = store.get();
      try {
        mergeSaved(s, storage);
        const { at, steps, bets, done, round } = s;
        storage.setItem(key, JSON.stringify({ at, steps, bets, done, round, ...Object.fromEntries(names.map((name) => [name, s[name]])) }));
      } catch {
        /* armazenamento indisponível */
      }
    };
    return store;
  }

  /** Vai um passo adiante na parte aberta. */
  function advance(s) {
    s.steps[s.at] = Math.min(last[s.at], s.steps[s.at] + 1);
    if (s.steps[s.at] === last[s.at] && !s.done.includes(parts[s.at])) s.done.push(parts[s.at]);
  }

  /** Responde e segue. Só vale uma vez: a aposta não muda depois de ver o resultado. */
  function answer(s, id, choice) {
    if (s.bets[id] !== undefined || !int(choice, SKIPPED, options[id] - 1)) return;
    s.bets[id] = choice;
    advance(s);
  }

  /** A parte em que se pode entrar: as que já foram até o fim, a primeira que falta e as ferramentas já usadas. */
  const canOpen = (s, i) => i === 0 || s.steps[i - 1] === last[i - 1] || isTool(s, i);

  /** Tudo de novo. O que já foi terminado continua terminado. */
  const restart = (s, fresh = {}) => Object.assign(s, { at: 0, steps: last.map(() => 0), bets: {}, round: s.round + 1, ...fresh });

  return { parts, last, create, mergeSaved, advance, answer, canOpen, restart };
}
