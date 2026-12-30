// A folha do agente: o que cada parte diz e a lista de passos em que se mexe. Abas, foco e clique são de platform/StorySheet.js.
import { MAX_OUT, MIN_RIGHT, STEPS, moveCheck, of100, runPlan, solves } from '../engine.js';
import * as T from '../story.js';
import { EVEN, SKIPPED, story } from '../state.js';
import { StorySheet, ask, block, go, reply } from '../../platform/StorySheet.js';
import { paintSteps, stepsHtml } from './Steps.js';

const near = (options) => options.map((o) => ({ label: String(o.value) }));
const youSaid = (options, k) => (k === SKIPPED ? '' : `Você disse perto de ${options[k].value}. `);

function first(s, step) {
  const out = [block('bet', `<h2>Um agente altera pedidos sozinho. Quantos saem certos?</h2>
    <p>O cliente escreve, e o agente faz ${STEPS} passos: acha o pedido, lê a quantidade nova, vê o estoque, grava, prepara a nota e monta a carga. Ninguém escreveu esse roteiro para ele: a cada passo ele olha o que tem, decide o próximo e age.</p>
    <p>Em cada passo ele acerta <b>95 de cada 100 vezes</b>. Pedido certo é o que passou pelos ${STEPS} sem nenhum erro.</p>
    ${ask(s, 'alone', 'De cada 100 pedidos, saem certos perto de', near(T.ALONE), { skip: true })}`)];
  if (step >= 1) out.push(block('fall', `<p class="ev-big">${youSaid(T.ALONE, s.bets.alone)}Saem <mark>${of100(T.alone.right)}</mark>.</p>${reply(T.ALONE, s.bets.alone)}
    <h3>De cada 100 pedidos, quantos ainda estão certos depois de cada passo</h3>${stepsHtml()}
    <p class="ev-lesson"><mark>${T.lessonAlone}</mark></p>`));
  return out;
}

function second(s, step) {
  const out = [block('bet', `<h2>Agora alguém confere. Só que o caminhão não espera.</h2>
    <p>Conferir, aqui, é uma pessoa olhar no sistema tudo o que o agente fez desde a conferência anterior. Se há erro ali, ela percebe em 9 de cada 10 vezes. O agente refaz essa parte, e ela confere de novo.</p>
    <p>Um colega pôs três conferências, bem divididas: depois do passo ${T.list(EVEN)}. No fim, <b>${of100(T.even.right)} de cada 100 pedidos ficam certos no sistema</b>. Sem ninguém, eram ${of100(T.alone.right)}.</p>
    <p>Mas depois do passo 12, montar a carga, <b>a nota é emitida e o caminhão sai</b>. É uma vez só: refazer mais tarde corrige o sistema, não o que já saiu. Caminhão errado é o que saiu com qualquer erro dos passos 1 a 12: item, quantidade, preço ou nota.</p>
    ${ask(s, 'truck', 'De cada 100 caminhões, saem errados perto de', near(T.TRUCK), { skip: true })}`)];
  if (step >= 1) out.push(block('truck', `<p class="ev-big">${youSaid(T.TRUCK, s.bets.truck)}Saem errados <mark>${of100(T.even.out)}</mark>.</p>${reply(T.TRUCK, s.bets.truck)}
    <p>${T.truckWhy}</p><p>${T.truckLate}</p>${step === 1 ? go('Mudar as conferências de lugar') : ''}`));
  if (step >= 2) out.push(block('move', `<h3>As mesmas três conferências, em outro lugar</h3>
    <p>Toque num passo: a conferência mais próxima vai para depois dele. <small>✓ mostra quantos ficam certos.</small></p>
    <div class="ag-score"><p><b data-out></b><span>Caminhões errados <small>meta: até ${MAX_OUT}</small></span></p><p><b data-right></b><span>Certos no sistema <small>meta: ${MIN_RIGHT} ou mais</small></span></p></div>
    ${stepsHtml({
      movable: true,
      truck: true,
      foot: `<div class="ag-foot"><p class="ag-says" role="status" data-says></p>${step === 2 ? `<p class="ag-go">${go('Ver o que mudou')}<button type="button" class="text-btn" data-show>Me mostre um jeito</button></p>` : ''}</div>`,
    })}`));
  if (step >= 3) out.push(block('lesson', `<p data-after>${T.truckAfter(s.plan)}</p><p class="ev-lesson"><mark>${T.lessonTruck}</mark></p><p>${T.stopRule}</p>`));
  return out;
}

function third(s, step) {
  const out = [block('bet', `<h2>Chega uma proposta: um agente que acerta 99.</h2>
    <p>São 99 de cada 100 <b>em cada passo</b>. Você testou com pedidos seus, e é verdade. O fornecedor diz que não precisa mais de ninguém conferindo.</p>
    ${ask(s, 'offer', 'Qual dos dois manda mais caminhão errado?', T.OFFER, { skip: true })}`)];
  if (step >= 1) out.push(block('compare', `<p class="ev-big">${T.offerSays}</p>${reply(T.OFFER, s.bets.offer)}
    <div class="ev-table" tabindex="0" role="region" aria-label="Os agentes lado a lado, de cada 100 pedidos"><table><thead><tr><th scope="col">De cada 100 pedidos</th><th scope="col">Certos no sistema</th><th scope="col">Caminhões errados</th><th scope="col">Passos que a pessoa lê, por pedido</th></tr></thead>
    <tbody>${T.OFFER_ROWS.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <p>${T.offerRead}</p>${step === 1 ? go('E se quem confere cansar?') : ''}`));
  if (step >= 2) out.push(block('tired', `<h3>Agente bom cansa quem confere</h3><p>${T.tiredSays}</p><p class="ev-lesson"><mark>${T.lessonTired}</mark></p><p>${T.tiredTip}</p>`), closing());
  return out;
}

const closing = () => block('closing', `<div class="ev-work"><h3>No trabalho</h3>
    <p>Antes de ligar um agente, pergunte:</p><ol class="ev-points">${T.ASK_FIRST.map((x) => `<li>${x}</li>`).join('')}</ol>
    <p class="ev-pocket"><label for="ag-steps">Conta de bolso: numa tarefa de</label> <input id="ag-steps" class="field" type="number" inputmode="numeric" min="1" max="1000" value="${STEPS}"> passos, <label for="ag-hits">acertando</label> <input id="ag-hits" class="field" type="number" inputmode="decimal" step="any" min="0" max="100" value="95"> de cada 100 em cada passo, <output for="ag-steps ag-hits" data-pocket></output></p>
    <p class="ev-note">${T.LIMITS}</p>
    <details class="ag-src"><summary>Os estudos discordam</summary><ul class="ev-points">${T.SOURCES.map((x) => `<li><a href="${x.href}" target="_blank" rel="noopener">${x.name}</a>: ${x.says}</li>`).join('')}</ul></details></div>
    <p>${T.permission}</p>`, 'ev-closing');

const DRAW = [first, second, third];
const NEXT = ['Seguir: agora alguém confere', 'Seguir: um agente melhor'];

export class Sheet extends StorySheet {
  /** exit() → { href, label }: para onde a pessoa vai quando termina. */
  constructor(el, store, { exit, onDone }) {
    super(el, store, { story, noun: 'Parte', done: 'feita', onDone });
    this.exit = exit;
    el.addEventListener('input', (e) => e.target.closest('.ev-pocket') && this.pocket());
  }

  fresh() {
    return { plan: [...EVEN] };
  }

  draw(i, s, step) {
    return DRAW[i](s, step);
  }

  end(i) {
    if (i < 2) return `<p class="ev-next"><button type="button" class="btn btn-primary" data-part="${i + 1}">${NEXT[i]}</button> <a class="text-btn" href="index.html">Parar aqui</a><small>A próxima parte fica guardada.</small></p>`;
    const out = this.exit();
    return `<p class="ev-next"><a class="btn btn-primary" href="${out.href}" data-exit>${out.label}</a> <button type="button" class="text-btn" data-restart>Começar de novo</button></p>`;
  }

  /** Mexer no plano não passa pela folha: ela rolaria, trocaria o foco e engoliria o toque seguinte. */
  render(s, tags) {
    if (tags.has('plan')) this.paint(s.plan);
    else super.render(s, tags);
  }

  drawn({ block: fresh, stepped }) {
    const { plan } = this.store.get();
    const fall = this.el.querySelector('[data-block="fall"] [data-steps]');
    if (fall) {
      paintSteps(fall, []);
      fall.classList.toggle('falling', stepped && fresh?.dataset.block === 'fall');
    }
    this.paint(plan);
    this.pocket();
  }

  onClick(e) {
    if (this.tooSoon(e)) return;
    const step = e.target.closest('[data-step]');
    if (step) return this.move(moveCheck(this.store.get().plan, Number(step.dataset.step)));
    if (e.target.closest('[data-show]')) {
      this.move([...T.FIXED]);
      this.el.querySelector('[data-advance]').focus(); // o botão que estava com o foco acabou de sair da tela
      this.settle(); // e o que entrou no lugar dele não pode receber o resto de um clique duplo
      return;
    }
    super.onClick(e);
  }

  move(plan) {
    this.store.update((s) => (s.plan = plan), 'plan');
  }

  paint(plan) {
    const box = this.el.querySelector('[data-block="move"]');
    if (!box) return;
    const { right, out } = runPlan(plan);
    const done = solves(plan);
    paintSteps(box.querySelector('[data-steps]'), plan);
    const put = (sel, value, ok) => {
      const el = box.querySelector(sel);
      el.textContent = value;
      el.parentElement.classList.toggle('ok', ok);
    };
    put('[data-out]', of100(out), of100(out) <= MAX_OUT);
    put('[data-right]', of100(right), of100(right) >= MIN_RIGHT);
    box.querySelector('[data-says]').textContent = T.planSays(plan);
    const after = this.el.querySelector('[data-after]');
    if (after && done) after.innerHTML = T.truckAfter(plan); // um plano pior não reescreve o que a lição mostrou
    const next = box.querySelector('[data-advance]');
    if (next) [next.hidden, box.querySelector('[data-show]').hidden] = [!done, done];
  }

  pocket() {
    const out = this.el.querySelector('[data-pocket]');
    if (!out) return;
    const [steps, hits] = ['#ag-steps', '#ag-hits'].map((id) => this.el.querySelector(id));
    const ok = steps.value !== '' && hits.value !== '' && Number.isInteger(Number(steps.value)) && steps.value >= 1 && steps.value <= 1000 && hits.value >= 0 && hits.value <= 100;
    out.textContent = ok ? T.pocketSays(Number(steps.value), Number(hits.value)) : 'escreva de 1 a 1.000 passos e de 0 a 100 acertos.';
  }
}
