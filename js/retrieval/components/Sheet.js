// A folha da busca em documentos: três casos, o quadro das doze perguntas e a régua das notas. Abas, foco e clique são de
// platform/StorySheet.js.
import * as T from '../story.js';
import { CHOICES, SKIPPED, fresh, story } from '../state.js';
import { StorySheet, ask, block, reply } from '../../platform/StorySheet.js';

const names = T.CULPRITS.map((label) => ({ label }));
const quote = (who, text) => `<p class="rg-line"><b>${who}</b> ${text}</p>`;
const chunk = (t) => `<div class="rg-chunk"><p class="ev-label">O trecho entregue ao modelo: ${t.name}</p><p>${t.text.join(' ')}</p></div>`;
const manual = () => `<details class="rg-manual"><summary>Procurar no manual</summary><p class="ev-note">${T.VERSION}</p>${T.TOPICS.map((t) => `<p><b>${t.name}.</b> ${t.text.join(' ')}</p>`).join('')}</details>`;

function caseHtml(s, k) {
  const c = T.CASES[k];
  return `${quote('O cliente perguntou:', c.ask)}${quote('O assistente respondeu:', c.said)}${quote('O certo era:', c.truth)}${chunk(T.topTopic(c.ask))}${manual()}
    ${ask(s, c.id, 'Quem falhou?', names.map((o, i) => ({ ...o, right: i === c.guilty })), { skip: true })}`;
}
const verdict = (s, k) => {
  const c = T.CASES[k];
  const chosen = s.bets[c.id];
  return `<p class="ev-big">Foi <mark>${T.CULPRITS[c.guilty].toLowerCase()}</mark>.</p><p class="ev-reply">${c.replies[chosen === SKIPPED ? c.guilty : chosen].replace(chosen === SKIPPED ? /^Isso\. / : /^$/, '')}</p>`;
};

function first(s, step) {
  const out = [block('case1', `<h2>De quem foi o erro?</h2>
    <p>Um assistente responde pelo manual da empresa em dois tempos. Primeiro, uma <b>busca</b> separa alguns trechos do manual. Depois, o <b>modelo</b> lê só esses trechos e escreve a resposta. O resto do manual ele não vê. Isso se chama <b>RAG</b>.</p>
    <p class="ev-note">O manual é inventado, e as três respostas foram escritas por nós. A busca é de verdade: roda aqui, no seu navegador.</p>
    <h3>Primeiro caso</h3>${caseHtml(s, 0)}`)];
  if (step >= 1) out.push(block('case2', `${verdict(s, 0)}<h3>Segundo caso</h3>${caseHtml(s, 1)}`));
  if (step >= 2) out.push(block('case3', `${verdict(s, 1)}<h3>Terceiro caso</h3>${caseHtml(s, 2)}`));
  if (step >= 3) out.push(block('order', `${verdict(s, 2)}<p class="ev-lesson"><mark>${T.ORDER}</mark></p><p>${T.countThem}</p>`));
  return out;
}

const LABELS = { cut: { title: 'Cortar', assunto: 'por assunto', frase: 'por frase' }, k: { title: 'Entregar até', 1: '1 trecho', 2: '2 trechos', 3: '3 trechos' }, who: { title: 'Quem pergunta', ask: 'quem fez o manual', client: 'o cliente' } };
const controls = () => Object.entries(CHOICES)
  .map(([name, list]) => `<fieldset class="rg-pick"><legend>${LABELS[name].title}</legend><div>${list.map((v) => `<button type="button" class="btn btn-sm" data-set="${name}" data-value="${v}" aria-pressed="false">${LABELS[name][v]}</button>`).join('')}</div></fieldset>`)
  .join('');

function second(s, step) {
  const out = [block('bet', `<h2>Como saber se a busca presta?</h2>
    <p>${T.scale}</p>
    <p>Cortamos o manual por assunto e fizemos doze perguntas de resposta conhecida. Entregando um trecho, a frase certa veio em <b>${T.mine.right} de 12</b>.</p>
    <p>Agora as mesmas doze, com as palavras de um cliente. “Quem aprova desconto de oito por cento?” vira “Quero 8% de abatimento. Quem libera?”</p>
    ${ask(s, 'client', 'De 12, quantas ainda acham a frase certa?', T.CLIENT, { skip: true })}`)];
  if (step >= 1) out.push(block('board', `<p class="ev-big">${T.clientSays}</p>${reply(T.CLIENT, s.bets.client)}<p>${T.clientWhy}</p>
    <p class="ev-lesson"><mark>${T.lessonClient}</mark></p>
    <h3>Mexa e veja</h3><div class="rg-controls">${controls()}</div>
    <p class="rg-score" role="status" data-score></p>
    <div class="rg-grid" role="group" aria-label="As doze perguntas">${Array.from({ length: 12 }, (_, i) => `<button type="button" data-q="${i}" aria-pressed="false"></button>`).join('')}</div>
    <div class="rg-detail" data-detail></div>
    <p>${T.alone}</p><p>${T.FIXES} É o assunto do laboratório de <a href="vectors.html">Vetores e similaridade</a>.</p>
    <p class="ev-note">${T.transfers} Repare: ainda não ligamos modelo nenhum. As perguntas em que a frase certa não veio já estão perdidas antes dele.</p>`));
  return out;
}

const RULER = 0.6;
const at = (v) => `${(100 * v) / RULER}%`;
/** Notas mais próximas que isto se cobririam na tela do celular. */
const APART = 0.025;
/** Uma linha da régua. Os pontos que se cobririam sobem para o primeiro degrau livre: onze têm de parecer onze. */
function track(kind) {
  const last = []; // a última nota posta em cada degrau
  const dots = T.SCORES.filter((x) => x.kind === kind).sort((a, b) => a.score - b.score).map(({ score }) => {
    const free = last.findIndex((v) => score - v >= APART);
    const step = free < 0 ? last.length : free;
    last[step] = score;
    return `<i data-dot="${score}" style="left:${at(score)};--step:${step}"></i>`;
  });
  return `<div class="rg-track ${kind}" style="--rows:${last.length}" aria-hidden="true">${dots.join('')}<b data-floor-line></b></div>`;
}
/** A régua das notas em três linhas: as que acharam certo, com cada jeito de perguntar, e as que não têm resposta. */
const ruler = () => `<div class="rg-ruler">${[['right', `Achou o trecho certo, com as perguntas de quem fez o manual (${T.TOTALS.right})`], ['client', `Achou o trecho certo, com as palavras do cliente (${T.TOTALS.client})`], ['none', `O manual não responde (${T.TOTALS.none})`]]
  .map(([kind, label]) => `<p class="ev-label">${label}</p>${track(kind)}`)
  .join('')}</div>`;

function third(s, step) {
  const topic = T.topTopic('Posso estender a garantia por mais um ano?');
  const out = [block('bet', `<h2>Veio um trecho. A resposta está nele?</h2>
    ${quote('O cliente perguntou:', 'Posso estender a garantia por mais um ano?')}${quote('O assistente respondeu:', 'Sim, por mais um ano.')}${chunk(topic)}
    <p>O manual fala de garantia, mas não de estender a garantia. Aqui não há um culpado só. No manual, alguém precisa decidir a regra e escrever. No assistente, ele precisa dizer que não encontrou.</p>
    <p>Cada trecho vem com uma nota: o quanto ele se parece com a pergunta. Juntamos quatro perguntas assim, que o manual não responde.</p>
    ${ask(s, 'floor', 'Exigindo uma nota mínima, dá para barrar as quatro?', T.FLOOR, { skip: true })}`)];
  if (step >= 1) out.push(block('floor', `<p class="ev-big">${T.strictSays}</p>${reply(T.FLOOR, s.bets.floor)}<p>${T.clientFloor}</p>${ruler()}
    <p class="rg-slide"><label for="rg-floor">Nota mínima: <b data-floor-value></b></label><input id="rg-floor" type="range" min="0" max="0.6" step="0.01"></p>
    <p class="rg-score" role="status" data-floor-says></p>
    <p class="rg-line"><b>As quatro que o manual não responde</b>, e o que a busca trouxe:</p><ul class="rg-none">${T.NONE_ROWS.map((r) => `<li>${r.ask} <small>Trouxe “${r.topic}”, com nota ${r.score}.</small></li>`).join('')}</ul>
    <p class="ev-lesson"><mark>${T.lessonScore}</mark></p><p>${T.sameWord}</p><p>${T.notFound}</p><p class="ev-note">${T.empty}</p>`),
    block('closing', `<div class="ev-work"><h3>No trabalho</h3><p>Antes de confiar num assistente que lê o seu manual, pergunte:</p>
      <ol class="ev-points"><li><b>Quais são as doze perguntas de resposta conhecida?</b> Com as palavras de quem pergunta.</li><li><b>E as quatro que o manual não responde?</b> O que ele faz com elas?</li><li><b>Alguém abre o trecho citado</b> e confere se ele diz o que a resposta diz? Em quantas respostas por semana?</li><li><b>Quando a regra muda, quem troca o manual?</b> E em quantos dias?</li></ol></div>`));
  return out;
}

const DRAW = [first, second, third];
const NEXT = ['Seguir: como saber se a busca presta', 'Seguir: quando não há resposta'];

export class Sheet extends StorySheet {
  constructor(el, store, { exit, onDone }) {
    super(el, store, { story, noun: 'Parte', done: 'feita', onDone });
    this.exit = exit;
    el.addEventListener('input', (e) => e.target.id === 'rg-floor' && this.store.update((s) => (s.floor = Number(e.target.value)), 'board'));
  }

  fresh() {
    return fresh();
  }

  draw(i, s, step) {
    this.open = null;
    return DRAW[i](s, step);
  }

  end(i) {
    if (i < 2) return `<p class="ev-next"><button type="button" class="btn btn-primary" data-part="${i + 1}">${NEXT[i]}</button> <a class="text-btn" href="index.html">Parar aqui</a><small>A próxima parte fica guardada.</small></p>`;
    const out = this.exit();
    return `<p class="ev-next"><a class="btn btn-primary" href="${out.href}" data-exit>${out.label}</a> <button type="button" class="text-btn" data-restart>Começar de novo</button></p>`;
  }

  /** Mexer nos controles não passa pela folha: ela rolaria e trocaria o foco. */
  render(s, tags) {
    if (tags.has('board')) this.paint(s);
    else super.render(s, tags);
  }

  drawn() {
    this.paint(this.store.get());
  }

  onClick(e) {
    if (this.tooSoon(e)) return;
    const set = e.target.closest('[data-set]');
    if (set) return this.store.update((s) => (s.board = { ...s.board, [set.dataset.set]: CHOICES[set.dataset.set].find((v) => String(v) === set.dataset.value) }), 'board');
    const q = e.target.closest('[data-q]');
    if (q) {
      const i = Number(q.dataset.q);
      this.open = this.open === i ? null : i;
      return this.paint(this.store.get());
    }
    super.onClick(e);
  }

  paint(s) {
    this.paintBoard(s.board);
    this.paintFloor(s.floor);
  }

  paintBoard(set) {
    const grid = this.el.querySelector('.rg-grid');
    if (!grid) return;
    for (const b of this.el.querySelectorAll('[data-set]')) b.setAttribute('aria-pressed', String(String(set[b.dataset.set]) === b.dataset.value));
    const { hits, right, read } = T.board(set);
    this.el.querySelector('[data-score]').innerHTML = `A frase certa veio em <b>${right}</b> de 12. O modelo leria ${Math.round(read)} palavras por pergunta.`;
    grid.querySelectorAll('[data-q]').forEach((b, i) => {
      b.innerHTML = `${i + 1} <span aria-hidden="true">${hits[i] ? '✓' : '✗'}</span>`;
      b.className = hits[i] ? 'hit' : 'miss';
      b.setAttribute('aria-label', `Pergunta ${i + 1}, ${hits[i] ? 'achou' : 'não achou'}`);
      b.setAttribute('aria-pressed', String(this.open === i));
    });
    const box = this.el.querySelector('[data-detail]');
    if (this.open === null) box.innerHTML = '<p class="ev-note">Toque numa pergunta para ver o que veio.</p>';
    else {
      const d = T.detail(this.open, set);
      box.innerHTML = `${quote(`Pergunta ${this.open + 1}:`, d.ask)}${quote('Veio:', d.found.length ? d.found.map((x) => `“${x}”`).join(' ') : 'nada. Nenhuma palavra importante em comum (já, de, para e outras assim não contam).')}${quote('Devia vir:', `“${d.answer}”`)}`;
    }
  }

  paintFloor(floor) {
    const input = this.el.querySelector('#rg-floor');
    if (!input) return;
    if (Number(input.value) !== floor) input.value = floor;
    const text = floor.toFixed(2).replace('.', ',');
    input.setAttribute('aria-valuetext', text);
    this.el.querySelector('[data-floor-value]').textContent = text;
    this.el.querySelector('[data-floor-says]').textContent = T.floorSays(floor);
    this.el.querySelectorAll('[data-floor-line]').forEach((line) => (line.style.left = at(floor)));
    this.el.querySelectorAll('[data-dot]').forEach((dot) => dot.classList.toggle('out', Number(dot.dataset.dot) < floor));
  }
}
