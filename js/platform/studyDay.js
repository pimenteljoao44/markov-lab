// O que conta como dia de estudo, e o que fazer quando o dia vira com a página aberta.
// O registro em si é de review.js; aqui fica a parte que olha o relógio e escuta a página.
import { dayKey, touchToday } from './review.js';

/** Hoje, no calendário da pessoa. Sempre perguntado de novo: uma aba aberta de um dia para o outro não pode ficar em ontem. */
export const currentDay = () => dayKey(new Date());

/** Marca hoje como dia de estudo. */
export const studiedToday = () => touchToday(currentDay());

/** Ações num laboratório até ele contar como estudo do dia: abrir a página e sair não conta, mexer nele conta. */
export const LAB_ACTIONS = 10;

/** Teclas que só passeiam pela página, sem mexer em nada. */
const PASSIVE_KEYS = new Set(['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape', 'CapsLock']);

/**
 * Laboratório é metade do método ("mexa até conseguir prever"), então usá-lo tem de contar mesmo sem fechar um desafio.
 * Conta cliques, ajustes e teclas; na décima ação do dia, marca o dia. Concluir um desafio marca na hora (veja LabDock.js).
 */
export function watchLab() {
  let day = currentDay();
  let actions = 0;
  const count = (e) => {
    if (e.type === 'keydown' && PASSIVE_KEYS.has(e.key)) return;
    const now = currentDay();
    if (now !== day) {
      day = now;
      actions = 0;
    }
    actions++;
    if (actions === LAB_ACTIONS) studiedToday();
  };
  for (const type of ['click', 'change', 'keydown']) document.addEventListener(type, count, { capture: true, passive: true });
}

/** Chama `fn` quando o dia muda com a página aberta: ao voltar para a aba, ou em até um minuto se ela estiver à vista. */
export function onNewDay(fn) {
  let day = currentDay();
  const check = () => {
    const now = currentDay();
    if (now === day) return;
    day = now;
    fn();
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('focus', check);
  window.addEventListener('pageshow', check);
  setInterval(check, 60000);
}

/** Quanto é preciso escrever para o dia contar como estudo: uma frase, não uma letra. */
const STUDY_CHARS = 30;

/** Devolve uma função (antes, depois) que soma o que foi escrito hoje e marca o dia quando dá uma frase. */
export function watchTyping() {
  let typed = 0;
  onNewDay(() => {
    typed = 0;
  });
  return (before, after) => {
    typed += Math.max(0, after.trim().length - before.trim().length);
    if (typed >= STUDY_CHARS) studiedToday();
  };
}
