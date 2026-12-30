// A sessão de estudo: o que fazer agora e o que vem depois, em qualquer página do caderno.
// Nada aqui é guardado: tudo sai do que já está salvo (trilha, laboratórios e revisão), para nunca haver dois planos diferentes.
import { allPhases } from './syllabus.js';
import { LABS } from './labs.js';
import { TEMPLATES } from './templates.js';
import { loadTrail, itemProgress, nextStep, syncReview } from './progress.js';
import { dueCards, reviewedOn } from './review.js';
import { currentDay } from './studyDay.js';
import { loadCalc } from '../calc/state.js';
import { dueSkills } from '../calc/skills.js';

/** Um cartão leva cerca de meio minuto entre ler, lembrar e conferir. */
const SECONDS_PER_CARD = 30;

export const titleOf = (item) => (item.kind === 'lab' ? LABS[item.lab].title : item.title);

/** O lugar de um item na trilha. */
const placeOf = (item) => `index.html#item=${item.id}`;

/** Onde um item é feito: laboratório e entrega com modelo têm página própria; o resto é na trilha, já no lugar certo. */
export function linkTo(item) {
  if (item.kind === 'lab' && LABS[item.lab].href) return LABS[item.lab].href;
  return TEMPLATES[item.id] ? `entrega.html#${item.id}` : placeOf(item);
}

const modules = () => allPhases().flatMap((phase) => phase.modules);

/**
 * Onde estudar o assunto de um cartão: no conceito do laboratório, quando o cartão diz qual é, ou no começo do módulo.
 * Errar um cartão e não ter para onde ir transforma a revisão em cobrança.
 */
export function studyLink(card) {
  if (card.after === 'envelopes') return { href: 'envelopes.html', label: 'Três envelopes' };
  const module = modules().find((m) => m.id === card.module);
  if (!module) return null;
  const lab = module.items.find((item) => item.kind === 'lab' && LABS[item.lab].href);
  return { href: card.tip && lab ? `${LABS[lab.lab].href}#conceito=${card.tip}` : placeOf(module.items[0]), label: module.title };
}

/** A explicação do mesmo módulo, se ainda não foi escrita: é o que fecha o que a pessoa acabou de ver. */
function openExplain(module, trail, storage) {
  return module.items.find((item) => item.kind === 'explica' && itemProgress(item, trail, storage) < 1) || null;
}

/** Mais que isso à vista e a sessão vira lista de tarefas: o que passa daqui aparece quando chegar a vez. */
const MAX_OPEN = 3;

/**
 * A sessão de hoje, na ordem em que faz sentido: aquecer a cabeça com algo curto, revisar o que está vencendo,
 * dar o próximo passo e explicar o que viu. Cada passo diz se já foi feito, se é o de agora ou se vem depois.
 *
 * warm: { right, total } do treino de hoje, ou null; back: quantas habilidades que escaparam voltam hoje; cards: quantos cartões pedem resposta; reviewed: quantos já foram.
 */
export function sessionPlan({ warm = null, back = 0, cards, reviewed, trail, storage = localStorage }) {
  const steps = [];
  if (warm) steps.push({ id: 'warm', done: true, title: 'Cabeça aquecida', detail: `${warm.right} de ${warm.total} no treino de hoje.` });
  else steps.push({ id: 'warm', title: 'Aquecer a cabeça', detail: `Cinco perguntas de conta e lógica${back ? `, com o que escapou antes` : ''}. Uns 2 minutos, sem cronômetro.`, href: 'raciocinio.html' });
  if (cards) steps.push({ id: 'review', title: `Revisar ${cards} ${cards === 1 ? 'cartão' : 'cartões'}`, detail: `Cerca de ${minutes(cards)}, para lembrar do que já viu.`, href: 'revisar.html' });
  else if (reviewed) steps.push({ id: 'review', done: true, title: `${reviewed} ${reviewed === 1 ? 'cartão revisado' : 'cartões revisados'}`, detail: 'A revisão de hoje está feita.' });

  const next = nextStep(trail, storage);
  if (next) {
    steps.push({ id: 'next', item: next.item, title: titleOf(next.item), detail: `${next.deepen ? 'Para aprofundar · ' : ''}Fase ${next.phase.num} · ${next.module.title}`, href: linkTo(next.item) });
    const explain = next.item.kind === 'explica' ? null : openExplain(next.module, trail, storage);
    if (explain) steps.push({ id: 'explain', item: explain, title: 'Explicar com as suas palavras', detail: explain.title, href: linkTo(explain) });
  }
  const open = steps.filter((step) => !step.done).slice(0, MAX_OPEN);
  return steps.filter((step) => step.done || open.includes(step)).map((step) => ({ ...step, done: !!step.done, now: step === open[0] }));
}

/** A sessão de hoje calculada do que está salvo agora. */
export function todaySteps(storage = localStorage, trail = loadTrail(storage)) {
  const today = currentDay();
  const { deck, review } = syncReview(trail, today, storage);
  const { due, fresh } = dueCards(deck, review, today);
  const calc = loadCalc(storage);
  return sessionPlan({ warm: calc.days[today] || null, back: dueSkills(calc.skills, today).length, cards: due.length + fresh.length, reviewed: reviewedOn(review, today), trail, storage });
}

/** O próximo passo da sessão, para quem terminou o de agora: { href, label }. `skip` tira os passos que não interessam ali. */
export function nextToday(skip = [], storage = localStorage) {
  const step = todaySteps(storage).find((s) => !s.done && !skip.includes(s.id));
  if (!step) return { href: 'index.html', label: 'Ver a trilha' };
  return { href: step.href, label: step.id === 'explain' || step.item?.kind === 'explica' ? 'Explicar o que você viu' : `Seguir: ${step.title}` };
}

function minutes(cards) {
  const n = Math.max(1, Math.round((cards * SECONDS_PER_CARD) / 60));
  return `${n} ${n === 1 ? 'minuto' : 'minutos'}`;
}

/** Para onde ir quando a pessoa terminou algo e a trilha é quem sabe o que vem depois: { href, label }. */
export function onward(storage = localStorage, except = null) {
  const next = nextStep(loadTrail(storage), storage);
  if (!next || next.item.id === except) return { href: 'index.html', label: 'Ver a trilha' };
  return { href: linkTo(next.item), label: next.item.kind === 'explica' ? 'Explicar o que você viu' : `Seguir: ${titleOf(next.item)}` };
}

/** Saída de um laboratório ou de uma entrega: explicar o que acabou de ver, enquanto está fresco. Se já explicou, o próximo passo. */
export function afterItem(itemId, storage = localStorage) {
  const module = modules().find((m) => m.items.some((item) => item.id === itemId));
  const explain = module && openExplain(module, loadTrail(storage), storage);
  return explain ? { href: linkTo(explain), label: 'Explicar o que você viu' } : onward(storage, itemId);
}

export const afterLab = (labId, storage = localStorage) => afterItem(`lab-${labId}`, storage);
