// A lista dos 20 passos: número, nome, uma barra com quantos pedidos ainda estão certos e, quando há, a conferência.
// Mudar uma conferência de lugar só troca números e larguras: nada muda de altura, senão o próximo toque cairia noutro passo.
import { GATE, STEPS, of100, runPlan } from '../engine.js';
import { STEP_NAMES } from '../story.js';

const row = (k, movable) => {
  const cells = `<span class="ag-n">${k}</span><span class="ag-name">${STEP_NAMES[k - 1]}</span><span class="ag-bar" aria-hidden="true"><i></i></span><span class="ag-val"></span><span class="ag-check"></span>`;
  return `<li data-row="${k}" style="--k:${k}">${movable ? `<button type="button" data-step="${k}">${cells}</button>` : `<div>${cells}</div>`}</li>`;
};
const column = (from, to, movable) => `<ol start="${from}">${Array.from({ length: to - from + 1 }, (_, i) => row(from + i, movable)).join('')}</ol>`;

/** movable: tocar num passo traz a conferência mais próxima; truck: mostra onde o caminhão sai; foot: o aviso e os botões, embaixo dos últimos passos. */
export const stepsHtml = ({ movable = false, truck = false, foot = '' } = {}) => `<div class="ag-steps ${movable ? 'movable' : ''}" data-steps>
  <div>${column(1, GATE, movable)}${truck ? '<p class="ag-gate">a nota é emitida e o caminhão sai</p>' : ''}</div>
  <div>${column(GATE + 1, STEPS, movable)}</div>${foot}</div>`;

/** Põe os números de um plano na lista que já está na tela. */
export function paintSteps(box, plan) {
  const { first, after } = runPlan(plan);
  for (const li of box.querySelectorAll('[data-row]')) {
    const k = Number(li.dataset.row);
    const checked = after[k] !== undefined;
    li.classList.toggle('checked', checked);
    li.querySelector('.ag-bar i').style.width = `${100 * first[k - 1]}%`;
    li.querySelector('.ag-val').innerHTML = `${of100(first[k - 1])}<span class="sr"> certos</span>`;
    li.querySelector('.ag-check').innerHTML = checked ? `<span class="sr">, conferido, ficam </span><span aria-hidden="true">✓ </span>${of100(after[k])}` : '';
    li.querySelector('button')?.setAttribute('aria-pressed', String(checked));
  }
}
