// Fichas laterais: a reta nos pedidos, a conta do próximo passo com os números de agora, e onde isso aparece no trabalho.
import { escapeHtml, keepFocus, num } from '../../util.js';
import { BAD_MINUTES, MEAN_ITEMS } from '../engine.js';
import { missesOf, pointsSvg, readLine } from './Points.js';

const help = (tip, label) => `<button type="button" class="q" data-tip="${tip}" aria-label="${label}">?</button>`;
/** Menos de verdade, e entre parênteses quando vem depois de outro sinal. */
const n = (v, digits = 2) => num(v, digits).replace(/^-(?=0,0*$)/, '').replace('-', '−');
const par = (v, digits = 2) => (n(v, digits).startsWith('−') ? `(${n(v, digits)})` : n(v, digits));

export class PointsPanel {
  constructor(el, store, { onBad }) {
    this.el = el;
    el.addEventListener('change', (e) => e.target.matches('[data-bad]') && onBad(e.target.checked));
    store.subscribe((s) => this.render(s));
  }

  render(s) {
    const { derived: d } = s;
    const html = d.line
      ? `<div class="card-head"><h2>A reta nos pedidos ${help('parametro', 'Explicar o que são a e b')}</h2></div>
      ${pointsSvg({ orders: d.orders, line: d.line, bad: s.bad })}
      <p class="gr-read" data-read>${readLine(d.line)}</p>
      <label class="gr-check"><input type="checkbox" data-bad ${s.bad ? 'checked' : ''}> um pedido digitado errado (${BAD_MINUTES} min no lugar de 15)</label>`
      : `<div class="card-head"><h2>Uma paisagem com duas covas ${help('covas', 'Explicar o mínimo local')}</h2></div>
      <p class="card-sub">Aqui não há reta nem pedidos: a superfície foi inventada para mostrar o que acontece quando o erro tem mais de um fundo, como nos modelos grandes.</p>
      <p class="gr-read">${d.pit ? `A bola está na cova mais ${d.pit === 'deep' ? 'funda' : 'rasa'}. Erro: ${n(d.loss)}.` : 'Solte a bola em lugares diferentes do mapa e desça.'}</p>
      <p class="card-sub">Descendo, você já chegou: ${s.pits.deep ? '✓' : '○'} na mais funda · ${s.pits.shallow ? '✓' : '○'} na mais rasa</p>`;
    keepFocus(this.el, () => (this.el.innerHTML = html));
  }
}

/** A conta que o computador faz a cada passo, com os números que estão na tela. */
export class StepPanel {
  constructor(el, store) {
    this.el = el;
    store.subscribe((s) => this.render(s));
  }

  render(s) {
    const { derived: d } = s;
    const names = d.land.names;
    const rows = names
      .map((name, i) => `<div class="gr-calc"><b>${escapeHtml(name)}</b><span>${n(d.p[i])} − ${num(s.rate, 3).replace(/0$/, '')} × ${par(d.grad[i])} = <b>${n(d.next[i])}</b></span></div>`)
      .join('');
    const open = this.el.querySelector('details')?.open ?? false;
    const html = `
      <div class="card-head"><h2>A conta do próximo passo ${help('gradiente', 'Explicar o gradiente')}</h2></div>
      <p class="card-sub">novo valor = valor − taxa × inclinação ${help('taxa', 'Explicar a taxa de aprendizado')}</p>
      ${d.blown ? '<p class="gr-read bad">Os números ficaram grandes demais: o treino explodiu. Diminua a taxa e recomece.</p>' : rows}
      ${d.blown ? '' : `<p class="card-sub">O erro vai de <b>${n(d.loss)}</b> para <b>${n(d.nextLoss)}</b>${d.nextLoss > d.loss + 1e-9 ? ': <b>sobe</b>, porque o passo pula o fundo' : d.arrived ? ': a bola já está perto do fundo, e o erro quase não muda mais' : ''}.</p>`}
      ${d.line && !d.blown ? `<details ${open ? 'open' : ''}><summary>De onde vem a inclinação</summary>${this.table(d)}</details>` : ''}`;
    keepFocus(this.el, () => (this.el.innerHTML = html));
  }

  /** Cada pedido puxa a reta: a inclinação é a média desses puxões, vezes 2. */
  table(d) {
    const two = d.land.dims === 2;
    const list = missesOf(d.orders, d.line);
    const avg = (f) => list.reduce((sum, o) => sum + f(o), 0) / list.length;
    return `<table class="gr-table"><thead><tr><th scope="col">itens</th><th scope="col">levou</th><th scope="col">a reta diz</th><th scope="col">errou</th><th scope="col">errou × (itens − ${MEAN_ITEMS})</th></tr></thead>
      <tbody>${list.map((o) => `<tr><td>${o.items}</td><td>${o.minutes}</td><td>${n(o.said, 1)}</td><td>${n(o.miss, 1)}</td><td>${n(o.miss * o.arm, 1)}</td></tr>`).join('')}
      <tr class="sum"><th scope="row" colspan="3">média</th><td>${n(avg((o) => o.miss))}</td><td>${n(avg((o) => o.miss * o.arm))}</td></tr></tbody></table>
      <p class="card-sub">Vezes 2 (vem do quadrado do erro): inclinação em a = <b>${n(d.grad[0])}</b>${two ? `, em b = <b>${n(d.grad[1])}</b>` : ''}. ${two ? 'Para b, vale a coluna “errou”; para a, a última: com o mesmo erro, um pedido mais longe do médio puxa mais.' : 'Com o mesmo erro, um pedido mais longe do médio puxa mais.'}</p>`;
  }
}

export function renderWorkPanel(el) {
  const items = [
    ['“Treinado com os seus dados”', 'deveria querer dizer: os números do modelo foram ajustados para errar menos nesses dados. Confirme, porque às vezes ele só consulta os seus documentos. Se treinou mesmo: quais dados, e quem conferiu?'],
    ['“O treino não convergiu”', 'antes de culpar os dados, pergunte pela taxa: um passo grande demais explode com qualquer dado.'],
    ['“O erro caiu 30%”', 'em qual erro, e medido onde? Cair nos dados do treino é o mínimo. O que conta é cair em dados que ele não viu.'],
  ];
  el.innerHTML = `
    <div class="card-head"><h2>No trabalho ${help('trabalho', 'Ver o que perguntar a um fornecedor')}</h2></div>
    <dl class="work-list">${items.map(([lead, text]) => `<div><dt>${escapeHtml(lead)}</dt><dd>${escapeHtml(text)}</dd></div>`).join('')}</dl>`;
}
