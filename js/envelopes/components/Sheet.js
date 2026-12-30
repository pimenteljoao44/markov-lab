// A folha dos envelopes: o que cada um diz e desenha. As abas, o foco e o clique são de platform/StorySheet.js.
import { MONTHS, RULE } from '../engine.js';
import * as T from '../story.js';
import { SKIPPED, story } from '../state.js';
import { StorySheet, ask, block, calm, go, reply } from '../../platform/StorySheet.js';
import { drawCrowd, rulerAxis, rulerRow } from './charts.js';

const PACE = 750; // um mês por vez: ver o número crescer é o conteúdo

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

export class Sheet extends StorySheet {
  /** exit() → { href, label }: para onde a pessoa vai quando termina. reunion() → quando as perguntas disto voltam na revisão. */
  constructor(el, store, { exit, onDone, reunion, newSeed }) {
    super(el, store, { story, noun: 'Envelope', done: 'aberto', onDone });
    Object.assign(this, { exit, reunion, newSeed });
    el.addEventListener('input', (e) => e.target.id === 'ev-cases' && this.pocket());
    window.addEventListener('resize', () => this.crowds());
  }

  fresh() {
    return { seed: this.newSeed() };
  }

  draw(i, s, step) {
    clearTimeout(this.timer);
    return DRAW[i](s, step);
  }

  end(i) {
    if (i < 2) return `<p class="ev-next"><button type="button" class="btn btn-primary" data-part="${i + 1}">${i ? 'Seguir: o trimestre seguinte' : `Seguir: ${T.big(T.BIG)} clientes`}</button> <a class="text-btn" href="index.html">Parar aqui</a><small>O próximo fica guardado.</small></p>`;
    const out = this.exit();
    return `<p class="ev-next"><a class="btn btn-primary" href="${out.href}" data-exit>${out.label}</a> <button type="button" class="text-btn" data-restart>Começar de novo</button><small>${this.reunion()} Os três envelopes são sempre os mesmos; os 50 de cada vez, não.</small></p>`;
  }

  drawn({ block: fresh, stepped }) {
    this.pocket();
    this.crowds();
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
