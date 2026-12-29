// O treino de hoje: cinco perguntas, uma por vez, sem cronômetro. O que importa aparece depois da resposta:
// o caminho de cabeça e, quando é uma conta, a folha para ver por quê. Antes dela há dicas, da mais leve à mais forte;
// quem erra um número tenta mais uma vez, com a primeira dica à vista.
import { escapeHtml } from '../../util.js';
import { buildSet, focusSet, readAnswer, isRight, nextLevels } from '../drill.js';
import { skillOf } from '../skills.js';

const KIND = { conta: 'Conta', logica: 'Lógica', codigo: 'Seguir o código' };

export class Drill {
  /**
   * load() → { level, days }; due() → habilidades que voltam hoje; onAnswer(pergunta, { ok, hints }) guarda cada resposta;
   * onDone(results, levels) grava o treino; onPaper(op, a, b) abre a folha; next() → { href, label };
   * whenBack(id) → "amanhã", para dizer quando a habilidade volta.
   */
  constructor(el, { rand, load, due, onAnswer, onDone, onPaper, next, whenBack }) {
    Object.assign(this, { el, rand, load, due, onAnswer, onDone, onPaper, next, whenBack });
    this.start();
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      this.answer(readAnswer(e.target.elements.answer.value));
    });
    el.addEventListener('click', (e) => this.onClick(e));
  }

  /** Com `focus`, as cinco são de uma habilidade só: treino pedido, que não mexe no nível. */
  start(focus = null) {
    this.levels = this.load().level;
    this.focus = focus;
    this.set = focus ? focusSet(focus, this.levels, this.rand) : buildSet(this.levels, this.rand, this.due());
    this.results = [];
    Object.assign(this, { shown: 0, missed: false });
    this.verdict = null; // a resposta dada à pergunta atual, ou null enquanto ela espera
    this.note = '';
    this.render();
  }

  get question() {
    return this.set[this.results.length - (this.verdict ? 1 : 0)];
  }

  /** Há um treino pela metade: serve para oferecer a volta quando a pessoa foi olhar a folha. */
  get running() {
    return this.results.length > 0 && !this.over;
  }

  get over() {
    return this.results.length === this.set.length && !this.verdict;
  }

  render() {
    this.el.innerHTML = this.over ? this.endHtml() : this.questionHtml();
  }

  questionHtml() {
    const q = this.question;
    const n = this.set.indexOf(q) + 1;
    // A última linha é a pergunta; o que vem antes é a regra ou o programa, que não se confunde com ela.
    const cut = q.prompt.lastIndexOf('\n') + 1;
    const context = cut ? `<span class="dr-context ${q.kind === 'codigo' ? 'code' : ''}">${escapeHtml(q.prompt.slice(0, cut))}</span>` : '';
    const body = q.options
      ? `<div class="dr-options" role="group" aria-label="Respostas">${q.options.map((o, i) => `<button type="button" class="btn ${this.verdict && i === q.answer ? 'right' : ''} ${this.verdict && !this.verdict.ok && i === this.verdict.given ? 'wrong' : ''}" data-option="${i}" ${this.verdict ? 'disabled' : ''}>${escapeHtml(o)}</button>`).join('')}</div>`
      : `<form class="tool-row"><input class="field" name="answer" inputmode="numeric" autocomplete="off" maxlength="14" aria-label="Sua resposta" ${this.verdict ? `disabled value="${this.verdict.given ?? ''}"` : ''}>${this.verdict ? '' : '<button type="submit" class="btn btn-primary btn-flat">Conferir</button>'}</form>`;
    return `
      <div class="rv-top"><span class="rv-count">Pergunta ${n} de ${this.set.length}</span>
        <div class="ch-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${this.set.length}" aria-valuenow="${this.results.length}" aria-label="Andamento do treino"><div class="ch-fill" style="width:${(this.results.length / this.set.length) * 100}%"></div></div></div>
      <article class="rv-card" aria-labelledby="dr-q">
        <p class="rv-kind"><span class="kind">${KIND[q.kind]} · nível ${q.level}</span>${q.back ? ` <span class="kind back">voltou: ${escapeHtml(skillOf(q.skill).title)}</span>` : ''}</p>
        <h2 class="dr-q" id="dr-q" tabindex="-1">${context}${escapeHtml(q.prompt.slice(cut))}</h2>
        ${body}
        <div role="status">${this.note ? `<p class="dr-note">${this.note}</p>` : ''}${this.verdict ? this.verdictHtml(q) : this.hintsHtml(q)}</div>
      </article>
      ${
        this.verdict
          ? `<div class="rv-grades single"><button type="button" class="btn btn-primary btn-flat" data-next>${this.results.length === this.set.length ? 'Ver como fui' : 'Próxima'}</button>${q.paper ? '<button type="button" class="btn" data-paper>Ver no papel</button>' : ''}</div>`
          : `<div class="rv-grades single">${this.shown < q.hints.length ? `<button type="button" class="btn" data-hint>${this.shown ? 'Mais uma dica' : 'Uma dica'}</button>` : ''}<button type="button" class="btn btn-quiet" data-skip>Não sei, mostrar o caminho</button></div>`
      }`;
  }

  hintsHtml(q) {
    if (!this.shown) return '';
    return `<ol class="dr-hints">${q.hints.slice(0, this.shown).map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ol>`;
  }

  verdictHtml(q) {
    const right = q.options ? q.options[q.answer] : String(q.answer).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `<div class="rv-a ${this.verdict.ok ? 'ok' : ''}"><p class="rv-a-label">${this.verdict.ok ? (this.verdict.second ? 'Certo, na segunda' : 'Certo') : `A resposta é: ${escapeHtml(right)}`}</p><p class="rv-a-text">${escapeHtml(q.how)}</p>${this.verdict.kept ? `<p class="dr-kept">${escapeHtml(this.verdict.kept)}</p>` : ''}</div>`;
  }

  endHtml() {
    const right = this.results.filter((r) => r.ok).length;
    const helped = this.results.some((r) => r.hints);
    const lead = this.focus
      ? right === this.results.length ? 'Tudo certo. Ela ainda volta no dia marcado: lembrar depois é o que firma.' : 'É para isso que serve o treino de uma coisa só. Ela volta amanhã.'
      : right === this.results.length ? (helped ? 'Tudo certo, com ajuda das dicas. O nível fica onde está até sair sem elas.' : 'Tudo certo. Amanhã fica um pouco mais difícil.') : right * 2 >= this.results.length ? 'É neste ponto que se aprende: acertando a maior parte, errando um pouco.' : 'Hoje foi difícil, e tudo bem: amanhã o treino volta um passo.';
    const change = (key, name) => {
      const [a, b] = [this.levels[key], this.after[key]];
      return `<li>${name}: nível ${b}${b > a ? ', subiu' : b < a ? ', voltou um para firmar' : ''}</li>`;
    };
    const go = this.next();
    return `
      <h2 class="rv-done" tabindex="-1">${right} de ${this.results.length}<span class="dr-first"> de primeira</span></h2>
      <p class="rv-lead">${lead}</p>
      ${this.focus ? '' : `<ul class="rv-stats">${change('conta', 'Conta')}${change('logica', 'Lógica e código')}</ul>`}
      <div class="rv-grades single"><a class="btn btn-primary btn-flat" href="${escapeHtml(go.href)}" data-onward>${escapeHtml(go.label)}</a><button type="button" class="btn btn-quiet" data-again>Mais cinco</button></div>`;
  }

  answer(given) {
    if (this.verdict || this.over) return;
    if (given === null) {
      this.note = 'Digite só o número.';
      this.render();
      return this.el.querySelector('input')?.focus();
    }
    const ok = isRight(this.question, given);
    // Número errado ganha uma segunda chance com a primeira dica. Escolha errada, não: com três opções, seria adivinhar.
    if (!ok && !this.question.options && !this.missed && this.question.hints.length) {
      this.missed = true;
      this.shown = Math.max(1, this.shown);
      this.note = 'Ainda não. Veja a dica e tente mais uma vez.';
      this.kept = this.keep(false);
      this.render();
      return this.el.querySelector('input').focus();
    }
    this.close(given, ok);
  }

  /** Guarda o que a resposta diz sobre a habilidade, na hora: fechar a página no meio não pode perder isso. */
  keep(ok) {
    const { skill } = this.question;
    if (!skill) return '';
    const was = this.onAnswer(skill, { ok, hints: this.shown });
    return was ? `${skillOf(skill).title}: volta ${this.whenBack(skill)}.` : '';
  }

  close(given, right) {
    const q = this.question;
    this.note = '';
    const ok = right && !this.missed;
    const kept = this.missed ? this.kept : this.keep(ok);
    this.results.push({ kind: q.kind, ok, hints: this.shown });
    this.verdict = { given, ok: right, second: right && this.missed, kept };
    Object.assign(this, { missed: false, shown: 0 });
    if (this.results.length === this.set.length) {
      // Grava ao responder a última, não ao ver o resultado: fechar a página aqui não pode perder o treino.
      this.after = this.focus ? this.levels : nextLevels(this.levels, this.results);
      this.onDone(this.results, this.after);
    }
    this.render();
    this.el.querySelector('[data-next]').focus({ preventScroll: true });
  }

  /** Treinar uma habilidade agora, a pedido. */
  train(id) {
    this.start(id);
    (this.el.querySelector('input') || this.el.querySelector('h2')).focus({ preventScroll: true });
  }

  onClick(e) {
    const option = e.target.closest('[data-option]');
    if (option) return this.answer(Number(option.dataset.option));
    if (e.target.closest('[data-hint]')) {
      this.shown++;
      this.note = '';
      this.render();
      return (this.el.querySelector('[data-hint]') || this.el.querySelector('input') || this.el.querySelector('[data-option]')).focus({ preventScroll: true });
    }
    if (e.target.closest('[data-skip]')) return this.close(null, false);
    if (e.target.closest('[data-paper]')) return this.onPaper(...this.question.paper);
    if (e.target.closest('[data-next]')) {
      this.verdict = null;
      this.render();
      (this.el.querySelector('input') || this.el.querySelector('h2')).focus({ preventScroll: true });
    }
    if (e.target.closest('[data-again]')) {
      this.start();
      (this.el.querySelector('input') || this.el.querySelector('h2')).focus({ preventScroll: true });
    }
  }
}
