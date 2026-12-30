// A folha dos envelopes. Cada envelope é uma conversa que cresce para baixo: a aposta continua à vista quando o resultado
// chega, porque a lição é a distância entre os dois.
import { MONTHS, RULE } from '../engine.js';
import * as T from '../story.js';
import { ENVELOPES, LAST_STEP, SKIPPED, advance, answer, canOpen, restart } from '../state.js';
import { calm, drawCrowd, rulerAxis, rulerRow } from './charts.js';

/** Depois de um passo, quanto tempo um clique ainda pode ser o resto do anterior. */
const SETTLE = 600;
const PACE = 750; // um mês por vez: ver o número crescer é o conteúdo
const block = (id, html, cls = '') => `<section class="ev-step ${cls}" data-block="${id}" tabindex="-1">${html}</section>`;
const go = (label, main = true) => `<button type="button" class="btn ${main ? 'btn-primary' : ''}" data-advance>${label}</button>`;

/** Uma pergunta de um toque. Depois de respondida, mostra a escolha e o retorno, sem deixar trocar. */
function ask(s, id, question, options, { skip = false } = {}) {
  const chosen = s.bets[id];
  const open = chosen === undefined;
  const list = options
    .map((o, k) => {
      const state = open ? '' : k === chosen ? 'chosen' : o.right ? 'right' : 'other';
      const tag = open ? '' : k === chosen ? '<span class="sr"> (sua resposta)</span>' : o.right ? '<span class="sr"> (a resposta)</span>' : '';
      return `<button type="button" class="${state}" data-answer="${id}" data-choice="${k}" ${open ? '' : 'disabled'}>${o.label}${tag}</button>`;
    })
    .join('');
  return `<fieldset class="ev-ask"><legend>${question}</legend><div class="quiz-opts">${list}</div>
    ${open && skip ? `<button type="button" class="text-btn" data-answer="${id}" data-choice="${SKIPPED}">Só me mostre</button>` : ''}</fieldset>`;
}
const reply = (options, k) => (k === SKIPPED || k === undefined ? '' : `<p class="ev-reply">${options[k].reply}</p>`);

const rule = () => {
  const [late, talking] = [RULE[1], RULE[2]].map((r) => r.map((p) => Math.round(p * 100)));
  const ok = RULE[0].map((p) => Math.round(p * 100));
  return `<div class="ev-rule"><p><b>A regra, todo mês</b></p>
    <p>De cada 100 <b>atrasados</b>: ${late[0]} voltam a pagar, ${late[1]} continuam atrasados, ${late[2]} entram em negociação e <b>${late[3]} viram inadimplentes</b>.</p>
    <p>De cada 100 <b>em negociação</b>, <b>${talking[3]} viram inadimplentes</b>.</p>
    <p class="ev-note"><b>Em negociação</b> é quem está combinando outro jeito de pagar. <b>Inadimplente</b>, aqui, é dívida dada como perdida: dali ninguém volta.</p>
    <details><summary>O resto da regra</summary><p>De cada 100 em negociação, ${talking[0]} voltam a pagar, ${talking[1]} voltam a atrasar e ${talking[2]} continuam negociando. De cada 100 em dia, ${ok[1]} atrasam e ${ok[4]} quitam.</p></details></div>`;
};

const crowd = (name, results) => `<div class="ev-crowd"><canvas data-crowd="${name}" aria-hidden="true"></canvas></div>
  <ol class="ev-months" data-months="${name}">${results.map((n, k) => `<li>Até o mês ${k + 1}: <b>${T.big(n)}</b></li>`).join('')}</ol>`;
const sameForAll = '<p class="ev-note">Este envelope é o mesmo para todo mundo que abre esta página.</p>';

/** Os blocos do primeiro envelope, até o passo em que a pessoa está. */
function first(s, step) {
  const out = [block('bet', `<h2>Cem clientes atrasaram este mês. Quantos estarão inadimplentes daqui a três?</h2>${rule()}
    ${ask(s, 'n1', 'Seu palpite: perto de', T.N1.map((o) => ({ label: String(o.value) })), { skip: true })}`)];
  if (step >= 1) {
    const n = s.bets.n1;
    out.push(block('model', `<p class="ev-big">${n === SKIPPED ? '' : `Você disse perto de ${T.N1[n].value}. `}O modelo diz <mark>${T.CENTER}</mark>.</p>
      ${reply(T.N1, n)}<p>${T.whereFrom()}</p>${step === 1 ? go('Abrir o envelope') : ''}`));
  }
  if (step >= 2) out.push(block('open', `<h3>Dentro do envelope</h3>${crowd('small', T.OPENED.small)}${sameForAll}
      <div class="ev-after">${ask(s, 'why1', `Vieram ${T.OPENED.small[MONTHS - 1]}, e o modelo dizia ${T.CENTER}. Por quê?`, T.WHY1)}</div>`));
  if (step >= 3) out.push(block('why', `${reply(T.WHY1, s.bets.why1)}${step === 3 ? go(`Abrir outros ${T.TIMES} envelopes iguais`) : ''}`));
  if (step >= 4) {
    const many = T.MANY.small(s.seed);
    out.push(block('many', `<h3>Outros ${T.TIMES} envelopes, sorteados agora</h3><p>${T.fiftySmall(many)}</p>
      <div class="ev-ruler">${rulerRow({ label: `100 clientes · faixa ${T.fromTo(T.BANDS.small)}`, clients: T.SMALL, band: T.BANDS.small, results: many, center: T.CENTER })}${rulerAxis()}<p class="ev-note">Cada ponto é um envelope. Embaixo, inadimplentes de cada 100.</p></div>
      <p>${T.bandSays}</p><p class="ev-lesson"><mark>${T.lessonOne}</mark></p>`));
  }
  return out;
}

function second(s, step) {
  const out = [block('bet', `<h2>Agora são ${T.big(T.BIG)} clientes. Para onde vai a faixa?</h2>
    <p>A regra é a mesma, e o centro também: ${T.CENTER} de cada 100. Com 100 clientes, a faixa ia ${T.fromTo(T.BANDS.small)} de cada 100.</p>
    ${ask(s, 'w2', `E com ${T.big(T.BIG)}? Em cada 100, a faixa`, T.W2, { skip: true })}`)];
  if (step >= 1) out.push(block('model', `${reply(T.W2, s.bets.w2)}<p class="ev-big">${T.modelTwo}</p>${step === 1 ? go('Abrir o envelope') : ''}`));
  if (step >= 2) out.push(block('open', `<h3>Dentro do envelope</h3>${crowd('big', T.OPENED.big)}
      <div class="ev-after"><p>São ${T.per100(T.OPENED.big[MONTHS - 1], T.BIG)} de cada 100. Dentro da faixa.</p>${sameForAll}
      ${ask(s, 'why2', `São ${T.BIG / T.SMALL} vezes mais clientes. Em cada 100, quanto a faixa encolheu?`, T.WHY2)}</div>`));
  if (step >= 3) {
    const [small, large] = [T.MANY.small(s.seed), T.MANY.big(s.seed)];
    out.push(block('compare', `${reply(T.WHY2, s.bets.why2)}<h3>Os dois tamanhos na mesma régua</h3>
      <div class="ev-ruler">${rulerRow({ label: `100 clientes · faixa ${T.range(T.BANDS.small, T.SMALL)}`, clients: T.SMALL, band: T.BANDS.small, results: small })}
      ${rulerRow({ label: `${T.big(T.BIG)} clientes · faixa ${T.range(T.BANDS.big, T.BIG)}`, clients: T.BIG, band: T.BANDS.big, results: large })}${rulerAxis()}</div>
      <p>${T.spread(small, T.SMALL)} ${T.spread(large, T.BIG)}</p><p class="ev-lesson"><mark>${T.lessonTwo}</mark></p>${step === 3 ? go('E se fossem só 20 clientes?') : ''}`));
  }
  if (step >= 4) out.push(block('tiny', `<div class="ev-ruler">${rulerRow({ label: `${T.TINY} clientes · faixa ${T.range(T.BANDS.tiny, T.TINY)}`, clients: T.TINY, band: T.BANDS.tiny, results: T.MANY.tiny(s.seed) })}${rulerAxis()}</div><p>${T.tinySays}</p>`));
  return out;
}

function third(s, step) {
  const out = [block('bet', `<h2>Trimestre seguinte. Outros ${T.big(T.BIG)} clientes atrasados, o mesmo modelo.</h2>
    <p>Você vai para a reunião antes de o trimestre acabar.</p>${ask(s, 'w3', 'O que você leva?', T.W3, { skip: true })}`)];
  for (let k = 0; k < MONTHS && step >= k + 1; k++) {
    const last = k === MONTHS - 1;
    out.push(block(`month${k + 1}`, `${k ? '' : reply(T.W3, s.bets.w3)}<h3>Mês ${k + 1}</h3><div class="ev-ruler">${rulerRow({ label: 'inadimplentes até aqui, de cada 100: a faixa do modelo e o que veio', clients: T.BIG, band: T.BANDS.months[k], mark: T.OPENED.shifted[k] })}${rulerAxis()}</div>
      <p>${T.monthSays(k)}</p>${step === k + 1 && !last ? go(`Abrir o mês ${k + 2}`) : ''}${last ? ask(s, 'why3', 'O que aconteceu?', T.WHY3) : ''}`));
  }
  if (step >= 4) out.push(block('why', `${reply(T.WHY3, s.bets.why3)}<p class="ev-lesson"><mark>${T.lessonThree}</mark></p>
      <p>Olhe o mês 2 de novo: já dava para saber, um mês antes do fim.</p>
      ${ask(s, 'hidden3', `E com só ${T.SMALL} clientes, em quantos de ${T.TIMES} envelopes a mudança passaria sem ninguém notar?`, T.HIDDEN)}`));
  if (step >= 5) out.push(block('hidden', `<p>${T.hiddenSays(T.MANY.hidden(s.seed))}</p>`), closing(s));
  return out;
}

/** O quadro inteiro e o que se leva para o trabalho. */
function closing(s) {
  const b = s.bets;
  const came = (n) => `${T.big(n)}, ou ${T.per100(n, T.BIG)} de cada 100`;
  const said = (k, text) => (k === SKIPPED || k === undefined ? 'não apostou' : text(k));
  const rows = [
    ['100 clientes', said(b.n1, (k) => `perto de ${T.N1[k].value}`), `${T.CENTER}, ${T.fromTo(T.BANDS.small)}`, T.OPENED.small[MONTHS - 1]],
    [`${T.big(T.BIG)} clientes`, said(b.w2, (k) => T.W2[k].short), T.fromTo(T.BANDS.big), came(T.OPENED.big[MONTHS - 1])],
    ['O trimestre seguinte', said(b.w3, (k) => T.W3[k].short), T.fromTo(T.BANDS.big), came(T.OPENED.shifted[MONTHS - 1])],
  ];
  return block('closing', `<h2>O que os três disseram</h2>
    <div class="ev-table" tabindex="0" role="region" aria-label="Os três envelopes"><table><thead><tr><th scope="col">Envelope</th><th scope="col">Você</th><th scope="col">O modelo</th><th scope="col">Veio</th></tr></thead>
    <tbody>${rows.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <ul class="ev-points">${T.CLOSING.map((x) => `<li>${x}</li>`).join('')}</ul>
    <div class="ev-work"><h3>No trabalho</h3>
      <p>Leve três coisas: <b>o número, a faixa e de quantos clientes ele saiu</b>. Todo mês, compare o que veio com a faixa do que se esperava. Um pouco fora, espere. Muito fora, procure o que mudou, não o culpado.</p>
      <p>Uma régua de bolso, que dá quase a mesma faixa: a raiz dos casos esperados (aqui, os inadimplentes), vezes 1,5, para mais e para menos.</p>
      <p class="ev-pocket"><label for="ev-cases">Se o esperado são</label> <input id="ev-cases" class="field" type="number" inputmode="decimal" step="any" min="1" max="100000" value="${T.CENTER}"> casos, <output for="ev-cases" data-pocket></output></p>
      <p data-between></p>
      <p class="ev-note">Vale quando os casos são poucos perto do total, até uns 20 em cada 100. ${T.LIMITS}</p></div>`, 'ev-closing');
}

const DRAW = [first, second, third];
const crowdOf = { small: [T.SMALL, T.OPENED.small], big: [T.BIG, T.OPENED.big] };

export class Sheet {
  /** exit() → { href, label }: para onde a pessoa vai quando termina. onDone é chamado ao fim de cada envelope. */
  constructor(el, store, { exit, onDone, newSeed }) {
    Object.assign(this, { el, store, exit, onDone, newSeed });
    el.addEventListener('click', (e) => this.onClick(e));
    el.addEventListener('input', (e) => e.target.id === 'ev-cases' && this.pocket());
    window.addEventListener('resize', () => this.crowds());
    store.subscribe((s, t) => this.render(s, t));
  }

  onClick(e) {
    // A folha rola a cada passo, e o segundo clique de um clique duplo cairia numa resposta que a pessoa nem leu.
    // Teclado (detail 0) não tem esse problema: o foco só muda quando ela quer. As abas do topo não respondem a nada.
    if (e.detail && performance.now() - this.steppedAt < SETTLE && !e.target.closest('.ev-tabs')) return;
    const s = this.store.get();
    const before = s.done.length;
    const step = (fn) => {
      this.store.update(fn, 'step');
      if (this.store.get().done.length > before) this.onDone();
    };
    const bet = e.target.closest('[data-answer]');
    if (bet) return step((st) => answer(st, bet.dataset.answer, Number(bet.dataset.choice)));
    if (e.target.closest('[data-advance]')) return step(advance);
    const tab = e.target.closest('[data-envelope]');
    if (tab && canOpen(s, Number(tab.dataset.envelope))) return this.store.update((st) => (st.at = Number(tab.dataset.envelope)), 'envelope');
    if (e.target.closest('[data-restart]')) this.store.update((st) => restart(st, this.newSeed()), 'envelope');
  }

  render(s, tags) {
    const stepped = tags.has('step');
    clearTimeout(this.timer);
    const [i, step] = [s.at, s.steps[s.at]];
    const finished = step === LAST_STEP[i];
    const out = this.exit();
    const tabs = ENVELOPES.map((_, k) => `<button type="button" data-envelope="${k}" ${k === i ? 'aria-current="step"' : ''} ${canOpen(s, k) ? '' : 'disabled'} aria-label="Envelope ${k + 1} de 3${s.steps[k] === LAST_STEP[k] ? ', aberto' : ''}">${s.steps[k] === LAST_STEP[k] ? '✓' : k + 1}</button>`).join('');
    const end = !finished
      ? ''
      : i < 2
        ? `<p class="ev-next"><button type="button" class="btn btn-primary" data-envelope="${i + 1}">${i ? 'Seguir: o trimestre seguinte' : `Seguir: ${T.big(T.BIG)} clientes`}</button> <a class="text-btn" href="index.html">Parar aqui</a><small>O próximo fica guardado.</small></p>`
        : `<p class="ev-next"><a class="btn btn-primary" href="${out.href}" data-exit>${out.label}</a> <button type="button" class="text-btn" data-restart>Começar de novo</button><small>Os três envelopes são sempre os mesmos. Os 50 de cada vez, não.</small></p>`;
    this.el.innerHTML = `<div class="rv-top"><span class="rv-count">Envelope ${i + 1} de 3</span><div class="ev-tabs" role="group" aria-label="Envelopes">${tabs}</div></div>${DRAW[i](s, step).join('')}${end}`;
    this.pocket();
    const blocks = [...this.el.querySelectorAll('[data-block]')];
    // O bloco novo recebe o foco: quem usa teclado ou leitor de tela segue de onde a história continua.
    // Quem volta a um envelope pela metade cai onde parou; num envelope terminado ou novo, no começo.
    const fresh = stepped ? blocks.find((b) => !this.seen?.has(b.dataset.block)) : step && !finished ? blocks.at(-1) : blocks[0];
    this.seen = new Set(blocks.map((b) => b.dataset.block));
    this.crowds();
    // Toda folha que muda por um clique arma a espera, não só os passos: seguir e recomeçar também trocam o que está
    // embaixo do ponteiro.
    this.steppedAt = this.started ? performance.now() : -SETTLE;
    if (this.started && !tags.has('other-tab')) {
      fresh?.focus({ preventScroll: true });
      fresh?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
    }
    // Recarregar também volta para onde a pessoa parou.
    else if (step) blocks.at(-1).scrollIntoView({ block: 'start' });
    this.started = true;
    if (stepped && fresh?.dataset.block === 'open') this.play(fresh);
  }

  crowds() {
    if (this.el.querySelector('.playing')) return; // abrindo mês a mês: redesenhar agora mostraria o fim
    for (const canvas of this.el.querySelectorAll('[data-crowd]')) {
      const [total, results] = crowdOf[canvas.dataset.crowd];
      drawCrowd(canvas, total, 0, results.at(-1));
    }
  }

  /** Abre mês a mês. A pergunta só aparece no fim: antes, ela entregaria o número. */
  play(box) {
    if (calm()) return;
    const canvas = box.querySelector('canvas');
    const [total, results] = crowdOf[canvas.dataset.crowd];
    const months = [...box.querySelectorAll('.ev-months li')];
    box.classList.add('playing');
    const show = (k) => {
      months.forEach((li, q) => (li.hidden = q > k));
      drawCrowd(canvas, total, k > 0 ? results[k - 1] : 0, k < 0 ? 0 : results[k]);
      if (k < MONTHS - 1) this.timer = setTimeout(() => show(k + 1), PACE);
      else this.timer = setTimeout(() => {
        box.classList.remove('playing');
        drawCrowd(canvas, total, 0, results.at(-1));
      }, PACE);
    };
    show(-1);
  }

  pocket() {
    const out = this.el.querySelector('[data-pocket]');
    if (!out) return;
    const n = Number(this.el.querySelector('#ev-cases').value); // o esperado pode ter vírgula: 12,1
    const between = this.el.querySelector('[data-between]');
    if (!(n >= 1 && n <= 100000)) {
      out.textContent = 'escreva um número de 1 a 100.000.';
      between.textContent = '';
      return;
    }
    const says = T.pocketSays(n);
    out.textContent = says.expected;
    between.textContent = says.between;
  }
}
