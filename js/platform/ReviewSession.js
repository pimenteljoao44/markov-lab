// Uma sessão de revisão: mostra a pergunta, deixa a pessoa lembrar sozinha, mostra a resposta e registra
// o quanto ela lembrou. Quem agenda o próximo vencimento é review.js; aqui só há tela e teclado.
import { escapeHtml } from '../util.js';
import { toast } from '../components/Toast.js';
import { loadTrail, syncReview } from './progress.js';
import { dayKey, dueCards, answer, saveReview, touchToday, schedule, freshState, daysBetween, nextDueDay, whenText, NEW_PER_DAY } from './review.js';

/** Uma rodada tem no máximo isto: depois de uns vinte cartões a atenção cai e revisar vira marcar sem ler. */
export const SESSION_MAX = 20;

const GRADES = [
  { id: 'again', label: 'Errei', key: '1' },
  { id: 'hard', label: 'Difícil', key: '2' },
  { id: 'good', label: 'Lembrei', key: '3' },
  { id: 'easy', label: 'Fácil', key: '4' },
];
const KIND = { termo: 'Termo', explica: 'Explique de novo' };

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export class ReviewSession {
  constructor(el, today = dayKey(new Date())) {
    this.el = el;
    this.today = today;
    this.trail = loadTrail();
    ({ deck: this.deck, review: this.review } = syncReview(this.trail, today));
    this.warned = false;
    this.stats = { again: 0, hard: 0, good: 0, easy: 0 };
    this.answered = 0;
    this.startRound();
    el.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('keydown', (e) => this.onKey(e));
  }

  /** Monta a fila: os vencidos, os mais atrasados primeiro, e os novos até a cota do dia. */
  startRound() {
    const { due, fresh } = dueCards(this.deck, this.review, this.today);
    const all = [...due, ...fresh];
    this.queue = all.slice(0, SESSION_MAX);
    this.more = Math.max(0, all.length - this.queue.length);
    this.roundSize = this.queue.length;
    this.revealed = false;
    this.render();
  }

  get card() {
    return this.queue[0];
  }

  /** Em quantos dias o cartão volta para cada resposta, para a pessoa saber o que o botão faz. */
  preview(card, grade) {
    const state = this.review.cards[card.id] || freshState(this.today);
    return daysBetween(this.today, schedule(state, grade, this.today).due);
  }

  render() {
    if (!this.card) {
      this.el.innerHTML = this.answered || this.roundSize ? this.summaryHtml() : this.emptyHtml();
      this.el.querySelector('h2')?.focus();
      return;
    }
    const card = this.card;
    const position = this.roundSize - this.queue.length + 1;
    const percent = Math.round(((position - 1) / this.roundSize) * 100);
    const back = this.revealed
      ? `<div class="rv-a"><p class="rv-a-label">${card.kind === 'explica' ? 'O que você escreveu' : 'Resposta'}</p><p class="rv-a-text">${escapeHtml(card.a)}</p>
          ${card.kind === 'explica' ? '<p class="rv-hint">Compare com a sua explicação de agora: faltou alguma coisa? Se faltou, marque “Difícil” ou “Errei”.</p>' : ''}</div>`
      : `<p class="rv-hint">${card.kind === 'explica' ? 'Explique em voz alta ou num papel, sem consultar. Depois veja o que você tinha escrito.' : 'Responda de cabeça, em voz alta ou no papel, antes de mostrar.'}</p>`;
    const actions = this.revealed
      ? `<div class="rv-grades" role="group" aria-label="O quanto você lembrou">${GRADES.map(
          (g) => {
            const when = whenText(this.preview(card, g.id));
            // O nome acessível é escrito à mão: os três textos do botão são blocos e, lidos em sequência, grudariam ("Erreiamanhã").
            return `<button type="button" class="btn rv-grade" data-grade="${g.id}" aria-label="${g.label}: volta ${when} (tecla ${g.key})"><span class="rv-key" aria-hidden="true">${g.key}</span><b aria-hidden="true">${g.label}</b><small aria-hidden="true">${when}</small></button>`;
          }
        ).join('')}</div>`
      : '<div class="rv-grades single"><button type="button" class="btn btn-primary btn-flat" data-reveal>Mostrar resposta</button></div>';
    this.el.innerHTML = `
      <div class="rv-top">
        <span class="rv-count">Cartão ${position} de ${this.roundSize}</span>
        <div class="ch-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Andamento da rodada"><div class="ch-fill" style="width:${percent}%"></div></div>
      </div>
      <article class="rv-card" tabindex="-1" aria-live="polite">
        <p class="rv-kind"><span class="kind" data-kind="${card.kind === 'explica' ? 'explica' : 'aula'}">${KIND[card.kind]}</span></p>
        <h2 class="rv-q">${escapeHtml(card.q)}</h2>
        ${back}
      </article>
      ${actions}`;
    // Mostrar a resposta leva o foco para o cartão: o leitor de tela lê a resposta e o teclado ainda tem as teclas 1 a 4.
    if (this.revealed) this.el.querySelector('.rv-card').focus({ preventScroll: true });
    else this.el.querySelector('[data-reveal]').focus({ preventScroll: true });
  }

  summaryHtml() {
    const { again, hard, good, easy } = this.stats;
    const next = nextDueDay(this.deck, this.review, this.today);
    const hit = good + easy;
    const rows = [
      ['Lembrei ou foi fácil', hit],
      ['Difícil', hard],
      ['Errei', again],
    ]
      .filter(([, n]) => n > 0)
      .map(([label, n]) => `<li><b>${n}</b> ${label}</li>`)
      .join('');
    return `
      <h2 class="rv-done" tabindex="-1">Rodada concluída</h2>
      <p class="rv-lead">${plural(this.answered, 'cartão revisado', 'cartões revisados')} hoje.</p>
      <ul class="rv-stats">${rows}</ul>
      ${next ? `<p class="rv-lead">Próxima revisão ${whenText(daysBetween(this.today, next))}.</p>` : ''}
      ${this.more ? `<p class="rv-lead">Ainda há ${plural(this.more, 'cartão vencido', 'cartões vencidos')}. Quando quiser, faça mais uma rodada.</p>` : ''}
      <div class="rv-grades single">
        ${this.more ? '<button type="button" class="btn btn-primary btn-flat" data-more>Mais uma rodada</button>' : ''}
        <a class="btn ${this.more ? 'btn-quiet' : 'btn-primary btn-flat'}" href="index.html">Voltar à trilha</a>
      </div>`;
  }

  emptyHtml() {
    const next = nextDueDay(this.deck, this.review, this.today);
    const why = this.deck.length
      ? next
        ? `Nada vence hoje. A próxima revisão é ${whenText(daysBetween(this.today, next))}.`
        : 'Nada vence hoje.'
      : 'Os cartões aparecem quando você começa um módulo da trilha: um termo por conceito, e uma revisão das explicações que você escreveu.';
    return `
      <h2 class="rv-done" tabindex="-1">Nada para revisar agora</h2>
      <p class="rv-lead">${why}</p>
      <p class="rv-hint">Revisar pouco e sempre vale mais que revisar muito de uma vez. Até ${NEW_PER_DAY} cartões novos entram por dia.</p>
      <div class="rv-grades single"><a class="btn btn-primary btn-flat" href="index.html">Voltar à trilha</a></div>`;
  }

  // ── ações
  onClick(e) {
    if (e.target.closest('[data-reveal]')) return this.reveal();
    const grade = e.target.closest('[data-grade]');
    if (grade) return this.grade(grade.dataset.grade);
    if (e.target.closest('[data-more]')) this.startRound();
  }

  /** Espaço e Enter já funcionam no botão que está em foco; as teclas 1 a 4 respondem de qualquer lugar da página. */
  onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !this.card || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const grade = GRADES.find((g) => g.key === e.key);
    if (grade && this.revealed) {
      e.preventDefault();
      this.grade(grade.id);
    } else if (!this.revealed && (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button, a')) {
      e.preventDefault();
      this.reveal();
    }
  }

  reveal() {
    if (!this.card || this.revealed) return;
    this.revealed = true;
    this.render();
  }

  grade(id) {
    if (!this.card || !this.revealed) return;
    const card = this.queue.shift();
    this.review = answer(this.review, card, id, this.today);
    this.stats[id]++;
    this.answered++;
    this.revealed = false;
    // Gravar a cada resposta: fechar a página no meio da rodada não pode jogar o que já foi revisto fora.
    if (!saveReview(this.review) && !this.warned) {
      this.warned = true;
      toast('Não consegui guardar a revisão', { type: 'warn', sub: 'O navegador bloqueou o armazenamento. Guarde uma cópia na trilha antes de fechar.', timeout: 10000 });
    }
    touchToday(this.today);
    this.render();
  }
}
