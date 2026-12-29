// O treino de hoje: cinco perguntas, uma por vez, sem cronômetro. O que importa aparece depois da resposta:
// o caminho de cabeça e, quando é uma conta, a folha para ver por quê.
import { escapeHtml } from '../../util.js';
import { buildSet, readAnswer, isRight, nextLevels } from '../drill.js';

const KIND = { conta: 'Conta', logica: 'Lógica', codigo: 'Seguir o código' };

export class Drill {
  /** load() → { level, days }; onDone(results, levels) grava; onPaper(op, a, b) abre a folha; next() → { href, label }. */
  constructor(el, { rand, load, onDone, onPaper, next }) {
    Object.assign(this, { el, rand, load, onDone, onPaper, next });
    this.start();
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      this.answer(readAnswer(e.target.elements.answer.value));
    });
    el.addEventListener('click', (e) => this.onClick(e));
  }

  start() {
    this.levels = this.load().level;
    this.set = buildSet(this.levels, this.rand);
    this.results = [];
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
        <p class="rv-kind"><span class="kind">${KIND[q.kind]} · nível ${q.level}</span></p>
        <h2 class="dr-q" id="dr-q" tabindex="-1">${context}${escapeHtml(q.prompt.slice(cut))}</h2>
        ${body}
        <div role="status">${this.note ? `<p class="dr-note">${this.note}</p>` : ''}${this.verdict ? this.verdictHtml(q) : ''}</div>
      </article>
      ${
        this.verdict
          ? `<div class="rv-grades single"><button type="button" class="btn btn-primary btn-flat" data-next>${this.results.length === this.set.length ? 'Ver como fui' : 'Próxima'}</button>${q.paper ? '<button type="button" class="btn" data-paper>Ver no papel</button>' : ''}</div>`
          : `<div class="rv-grades single"><button type="button" class="btn btn-quiet" data-skip>Não sei, mostrar o caminho</button></div>`
      }`;
  }

  verdictHtml(q) {
    const right = q.options ? q.options[q.answer] : String(q.answer).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `<div class="rv-a ${this.verdict.ok ? 'ok' : ''}"><p class="rv-a-label">${this.verdict.ok ? 'Certo' : `A resposta é: ${escapeHtml(right)}`}</p><p class="rv-a-text">${escapeHtml(q.how)}</p></div>`;
  }

  endHtml() {
    const right = this.results.filter((r) => r.ok).length;
    const change = (key, name) => {
      const [a, b] = [this.levels[key], this.after[key]];
      return `<li>${name}: nível ${b}${b > a ? ', subiu' : b < a ? ', voltou um para firmar' : ''}</li>`;
    };
    const go = this.next();
    return `
      <h2 class="rv-done" tabindex="-1">${right} de ${this.results.length}</h2>
      <p class="rv-lead">${right === this.results.length ? 'Tudo certo. Amanhã fica um pouco mais difícil.' : right * 2 >= this.results.length ? 'É neste ponto que se aprende: acertando a maior parte, errando um pouco.' : 'Hoje foi difícil, e tudo bem: amanhã o treino volta um passo.'}</p>
      <ul class="rv-stats">${change('conta', 'Conta')}${change('logica', 'Lógica e código')}</ul>
      <div class="rv-grades single"><a class="btn btn-primary btn-flat" href="${escapeHtml(go.href)}" data-onward>${escapeHtml(go.label)}</a><button type="button" class="btn btn-quiet" data-again>Mais cinco</button></div>`;
  }

  answer(given) {
    if (this.verdict || this.over) return;
    if (given === null) {
      this.note = 'Digite só o número.';
      this.render();
      return this.el.querySelector('input')?.focus();
    }
    this.close(given, isRight(this.question, given));
  }

  close(given, ok) {
    const q = this.question;
    this.note = '';
    this.results.push({ kind: q.kind, ok });
    this.verdict = { given, ok };
    if (this.results.length === this.set.length) {
      // Grava ao responder a última, não ao ver o resultado: fechar a página aqui não pode perder o treino.
      this.after = nextLevels(this.levels, this.results);
      this.onDone(this.results, this.after);
    }
    this.render();
    this.el.querySelector('[data-next]').focus({ preventScroll: true });
  }

  onClick(e) {
    const option = e.target.closest('[data-option]');
    if (option) return this.answer(Number(option.dataset.option));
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
