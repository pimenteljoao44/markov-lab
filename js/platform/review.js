// Revisão espaçada e registro de dias de estudo: o que leva o conteúdo de "vi uma vez" a "sei explicar".
// Tudo aqui é função pura: a data de hoje entra sempre como argumento, nunca é lida do relógio,
// para o teste poder conferir cada vencimento à mão. Leitura e gravação ficam em loadReview/saveReview.

export const REVIEW_KEY = 'trilha:review';
export const LOG_KEY = 'trilha:log';

/** Dias até a próxima revisão em cada caixa. Quem acerta sobe de caixa; quem erra volta para a primeira. */
export const INTERVALS = [1, 3, 7, 16, 35, 80];
/** Cartões novos por dia: mais que isso vira pilha, e pilha faz a pessoa desistir. */
export const NEW_PER_DAY = 5;
/** Dias de estudo por semana que contam como semana cumprida. */
export const WEEK_GOAL = 4;
export const GRADES = ['again', 'hard', 'good', 'easy'];

const MAX_BOX = INTERVALS.length - 1;
const MAX_CARDS = 3000;
const MAX_LOG_DAYS = 400;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;

// ── datas: sempre como texto 'AAAA-MM-DD' no calendário local, somadas em UTC para o horário de verão não atrapalhar

const pad = (n) => String(n).padStart(2, '0');

/** O dia de uma Date, no calendário local da pessoa. */
export const dayKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

function toUtc(key) {
  if (typeof key !== 'string' || !DAY.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const back = new Date(ms);
  // Recusa 2026-02-31: a data precisa voltar igual.
  return back.getUTCFullYear() === y && back.getUTCMonth() === m - 1 && back.getUTCDate() === d ? ms : null;
}

export const isDay = (key) => toUtc(key) !== null;

export function addDays(key, n) {
  const ms = toUtc(key);
  if (ms === null) throw new Error(`dia inválido: ${key}`);
  return new Date(ms + n * DAY_MS).toISOString().slice(0, 10);
}

/** Quantos dias de `a` até `b` (negativo se b vier antes). */
export function daysBetween(a, b) {
  const x = toUtc(a);
  const y = toUtc(b);
  if (x === null || y === null) throw new Error('dia inválido');
  return Math.round((y - x) / DAY_MS);
}

// ── agendamento

/** Estado de um cartão que a pessoa ainda não respondeu, marcado para vencer em `due`. */
export const freshState = (due) => ({ box: 0, due, last: null, reps: 0, lapses: 0 });

/**
 * Próximo estado depois de uma resposta.
 * Errou: volta à primeira caixa e vence amanhã. Difícil: fica na caixa e volta em metade do prazo.
 * Lembrou: sobe uma caixa. Fácil: sobe duas.
 */
export function schedule(state, grade, today) {
  if (!GRADES.includes(grade)) throw new Error(`nota desconhecida: ${grade}`);
  let { box } = state;
  let days;
  if (grade === 'again') {
    box = 0;
    days = 1;
  } else if (grade === 'hard') {
    days = Math.max(1, Math.ceil(INTERVALS[box] / 2));
  } else {
    box = Math.min(MAX_BOX, box + (grade === 'easy' ? 2 : 1));
    days = INTERVALS[box];
  }
  return { box, due: addDays(today, days), last: today, reps: state.reps + 1, lapses: state.lapses + (grade === 'again' ? 1 : 0) };
}

export const isDue = (state, today) => daysBetween(state.due, today) >= 0;

// ── o baralho: de onde vêm os cartões

/**
 * Cartões das explicações escritas: "explique de novo, sem consultar", e depois a pessoa compara com o que escreveu.
 * Só existe cartão para explicação que já conta como feita.
 */
export function explainCards(phases, notes, minLength) {
  const cards = [];
  for (const phase of phases) {
    for (const module of phase.modules) {
      for (const item of module.items) {
        const note = (notes[item.id] || '').trim();
        if (item.kind === 'explica' && note.length >= minLength) {
          cards.push({ id: `ex:${item.id}`, kind: 'explica', module: module.id, q: item.title, a: note, delay: 2 });
        }
      }
    }
  }
  return cards;
}

/** Dias até um cartão de reencontro aparecer. Antes disso a pessoa ainda lembra do que acabou de ver. */
export const REUNION = 3;

/**
 * O baralho de hoje: termos dos módulos já começados, mais as explicações escritas. `opened`: as experiências já feitas,
 * que trazem os cartões de reencontro delas (`after`).
 */
export function buildDeck({ terms, phases, notes, started, minLength, opened = new Set() }) {
  const own = terms.filter((card) => (card.after ? opened.has(card.after) : started.has(card.module))).map((card) => ({ ...card, kind: 'termo', delay: card.after ? REUNION : 0 }));
  return [...own, ...explainCards(phases, notes, minLength)];
}

/** Cartões com atraso de partida (as explicações e os reencontros) ganham um estado assim que aparecem, para não nascerem vencidos. */
export function ensureStates(deck, review, today) {
  const cards = { ...review.cards };
  let changed = false;
  for (const card of deck) {
    if (!cards[card.id] && card.delay > 0) {
      cards[card.id] = freshState(addDays(today, card.delay));
      changed = true;
    }
  }
  return changed ? { ...review, cards } : review;
}

/** Quantos cartões novos ainda podem aparecer hoje. */
export const newLeft = (review, today) => Math.max(0, NEW_PER_DAY - (review.intro.day === today ? review.intro.n : 0));

/**
 * O que revisar hoje: os vencidos (os mais atrasados primeiro) e, se ainda houver cota do dia, cartões novos.
 * Um cartão de explicação nunca entra como novo: ele só vence depois do atraso.
 */
export function dueCards(deck, review, today) {
  const due = [];
  const fresh = [];
  for (const card of deck) {
    const state = review.cards[card.id];
    if (state) {
      if (isDue(state, today)) due.push({ card, state });
    } else if (card.delay === 0) {
      fresh.push(card);
    }
  }
  due.sort((a, b) => a.state.due.localeCompare(b.state.due) || a.state.box - b.state.box || a.card.id.localeCompare(b.card.id));
  const room = newLeft(review, today);
  return { due: due.map((x) => x.card), fresh: fresh.slice(0, room), waiting: Math.max(0, fresh.length - room) };
}

/** "hoje", "amanhã", "em 3 dias": a data de uma revisão como a pessoa fala. */
export function whenText(days) {
  if (days <= 0) return 'hoje';
  return days === 1 ? 'amanhã' : `em ${days} dias`;
}

/** Na página de uma experiência, quando as perguntas dela voltam. Diz o que está no cronograma, e não um prazo de cabeça. */
export function reunionText(cards, review, today) {
  const dues = cards.flatMap((card) => (review.cards[card.id] ? [daysBetween(today, review.cards[card.id].due)] : []));
  const days = dues.length ? Math.min(...dues) : REUNION;
  return days <= 0 ? 'Já há pergunta sobre isto na sua revisão, com outro caso.' : `Perguntas sobre isto voltam na sua revisão ${whenText(days)}, com outro caso.`;
}

/**
 * O primeiro dia futuro em que haverá o que revisar, ou null quando não há nada pela frente.
 * Cartão novo que sobrou da cota de hoje entra amanhã: sem contar com ele, a tela mandaria a pessoa
 * voltar em três dias com cartões esperando por ela no dia seguinte.
 */
export function nextDueDay(deck, review, today) {
  let best = null;
  for (const card of deck) {
    const state = review.cards[card.id];
    const day = state ? state.due : card.delay === 0 ? addDays(today, 1) : null;
    if (day && day > today && (best === null || day < best)) best = day;
  }
  return best;
}

/**
 * Quantas vezes cada nota foi dada em cada caixa ('n' é a primeira resposta): { caixa: [errei, difícil, lembrei, fácil] }.
 * É o que permite, mais tarde, estimar a chance de lembrar em cada caixa. Só contagens: nenhum cartão, nenhuma data.
 */
function countMove(moves, box, grade, step) {
  const row = [...(moves?.[box] || [0, 0, 0, 0])];
  const k = GRADES.indexOf(grade);
  row[k] = Math.max(0, row[k] + step);
  const { [box]: _, ...others } = moves || {};
  return row.some(Boolean) ? { ...others, [box]: row } : others;
}
const boxOf = (state) => (state?.last ? state.box : 'n');

/** Registra a resposta a um cartão e devolve o novo conjunto, sem alterar o anterior. */
export function answer(review, card, grade, today) {
  const prev = review.cards[card.id];
  const state = schedule(prev || freshState(today), grade, today);
  const intro = prev ? review.intro : { day: today, n: (review.intro.day === today ? review.intro.n : 0) + 1 };
  return { cards: { ...review.cards, [card.id]: state }, intro, moves: countMove(review.moves, boxOf(prev), grade, 1) };
}

/**
 * Desfaz uma resposta: o cartão volta ao estado `before`, ou some do cronograma se era novo, e a cota de novos é devolvida.
 * Mexe só nesse cartão, porque os outros podem ter sido respondidos em outra aba nesse meio-tempo.
 * `grade` é a nota desfeita, para sair também da contagem.
 */
export function undoAnswer(review, id, before, today, grade) {
  const cards = { ...review.cards };
  const moves = grade ? countMove(review.moves, boxOf(before), grade, -1) : review.moves;
  if (before) {
    cards[id] = before;
    return { ...review, cards, moves };
  }
  delete cards[id];
  const intro = review.intro.day === today ? { day: today, n: Math.max(0, review.intro.n - 1) } : review.intro;
  return { cards, intro, moves };
}

/** Quantos cartões tiveram a última resposta neste dia. */
export const reviewedOn = (review, day) => Object.values(review.cards).filter((state) => state.last === day).length;

// ── registro de dias de estudo

/** Acrescenta o dia, sem repetir e sem deixar a lista crescer sem fim. */
export function logDay(days, today) {
  if (days.includes(today)) return days;
  return [...days, today].sort().slice(-MAX_LOG_DAYS);
}

/** Dias seguidos até hoje. Se hoje ainda não estudou, a sequência de ontem continua valendo até o fim do dia. */
export function streak(days, today) {
  const set = new Set(days);
  let day = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

/** Segunda-feira da semana que contém o dia. */
export function weekStart(key) {
  const weekday = new Date(toUtc(key)).getUTCDay(); // 0 = domingo
  return addDays(key, -((weekday + 6) % 7));
}

/** Dias de estudo na semana de `today` (de segunda a domingo). */
export function weekDays(days, today) {
  const start = weekStart(today);
  const end = addDays(start, 6);
  return days.filter((d) => d >= start && d <= end).length;
}

// ── leitura e gravação: tudo que vem do armazenamento é validado

function readJson(storage, key) {
  try {
    const value = JSON.parse(storage.getItem(key));
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch {
    return {};
  }
}

const int = (v, min, max) => (Number.isInteger(v) && v >= min && v <= max ? v : null);

/** Estado de um cartão ou de uma habilidade do treino, ou null se o que veio não faz sentido. */
export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const box = int(raw.box, 0, MAX_BOX);
  if (box === null || !isDay(raw.due)) return null;
  return { box, due: raw.due, last: isDay(raw.last) ? raw.last : null, reps: int(raw.reps, 0, 100000) ?? 0, lapses: int(raw.lapses, 0, 100000) ?? 0 };
}

/** { cards: { id: estado }, intro: { day, n }, moves: { caixa: contagens } } */
export function loadReview(storage = localStorage) {
  const saved = readJson(storage, REVIEW_KEY);
  const cards = {};
  if (saved.cards && typeof saved.cards === 'object') {
    for (const [id, raw] of Object.entries(saved.cards).slice(0, MAX_CARDS)) {
      const state = sanitizeState(raw);
      if (state && typeof id === 'string') cards[id] = state;
    }
  }
  const intro = isDay(saved.intro?.day) && int(saved.intro?.n, 0, 1000) !== null ? { day: saved.intro.day, n: saved.intro.n } : { day: null, n: 0 };
  const moves = {};
  for (const box of ['n', ...INTERVALS.keys()]) {
    const row = saved.moves?.[box];
    if (Array.isArray(row) && row.length === GRADES.length && row.every((v) => int(v, 0, 1e6) !== null)) moves[box] = [...row];
  }
  return { cards, intro, moves };
}

export function saveReview(review, storage = localStorage) {
  try {
    storage.setItem(REVIEW_KEY, JSON.stringify(review));
    return true;
  } catch {
    return false;
  }
}

/** Lista de dias em que houve estudo. */
export function loadLog(storage = localStorage) {
  const saved = readJson(storage, LOG_KEY);
  const days = Array.isArray(saved.days) ? saved.days.filter(isDay) : [];
  return [...new Set(days)].sort().slice(-MAX_LOG_DAYS);
}

export function saveLog(days, storage = localStorage) {
  try {
    storage.setItem(LOG_KEY, JSON.stringify({ days }));
    return true;
  } catch {
    return false;
  }
}

/** Marca o dia como dia de estudo no armazenamento. Quem decide o que conta como estudo é studyDay.js. */
export function touchToday(today, storage = localStorage) {
  const days = loadLog(storage);
  const next = logDay(days, today);
  if (next !== days) saveLog(next, storage);
}
