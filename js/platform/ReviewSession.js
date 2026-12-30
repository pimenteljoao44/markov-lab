// Uma sessão de revisão: mostra a pergunta, deixa a pessoa lembrar sozinha, mostra a resposta e registra
// o quanto ela lembrou. Quem agenda o próximo vencimento é review.js; aqui só há tela e teclado.
import { escapeHtml } from '../util.js';
import { toast } from '../components/Toast.js';
import { loadTrail, syncReview, isProgressKey } from './progress.js';
import { currentDay, studiedToday, onNewDay } from './studyDay.js';
import { onward, studyLink } from './session.js';
import { RUBRICS } from './rubrics.js';
import { dueCards, answer, undoAnswer, reviewedOn, saveReview, schedule, freshState, isDue, daysBetween, nextDueDay, whenText, NEW_PER_DAY } from './review.js';

/** Uma rodada tem no máximo isto: depois de uns vinte cartões a atenção cai e revisar vira marcar sem ler. */
export const SESSION_MAX = 20;
/** Quantas vezes um cartão errado volta na mesma rodada. Mais que isso vira teimosia: ele já está marcado para amanhã. */
export const RETRY_MAX = 2;

const GRADES = [
  { id: 'again', label: 'Errei', key: '1' },
  { id: 'hard', label: 'Difícil', key: '2' },
  { id: 'good', label: 'Lembrei', key: '3' },
  { id: 'easy', label: 'Fácil', key: '4' },
];
/** Na segunda tentativa só interessa se a resposta já veio. As teclas são as mesmas de "Errei" e "Lembrei". */
const RETRY_GRADES = [
  { id: 'again', label: 'Ainda não', key: '1' },
  { id: 'good', label: 'Agora sim', key: '3' },
];
const KIND = { termo: 'Termo', explica: 'Explique de novo' };

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export class ReviewSession {
  constructor(el) {
    this.el = el;
    this.offline = false;
    this.sync();
    this.startRound();
    el.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('storage', (e) => isProgressKey(e.key) && this.onOtherTab());
    // Voltar pelo histórico devolve a página congelada, com o que ela sabia antes.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) this.onOtherTab();
    });
    onNewDay(() => {
      this.sync();
      // Com a resposta à vista, a pessoa termina este cartão; a data gravada já é a de hoje.
      if (!this.revealed) this.startRound();
    });
  }

  /**
   * O que está gravado é a verdade, não o que esta aba lembra: outra aba pode ter respondido cartões desde então,
   * e gravar a memória daqui por cima apagaria tudo aquilo. Sem armazenamento, só resta a memória.
   */
  sync() {
    if (this.offline) return;
    ({ deck: this.deck, review: this.review } = syncReview(loadTrail(), currentDay()));
  }

  /** Monta a fila: os vencidos, os mais atrasados primeiro, e os novos até a cota do dia. */
  startRound() {
    this.queue = this.pending().slice(0, SESSION_MAX);
    this.retry = []; // os errados desta rodada, para tentar de novo no fim dela
    this.tries = {};
    this.history = [];
    this.stats = { again: 0, hard: 0, good: 0, easy: 0 };
    this.answered = 0;
    this.revealed = false;
    this.render();
  }

  /** O que ainda pede resposta hoje. */
  pending() {
    const { due, fresh } = dueCards(this.deck, this.review, currentDay());
    return [...due, ...fresh];
  }

  triesOf(card) {
    return this.tries[card.id] || 0;
  }

  get card() {
    return this.queue[0] || this.retry[0];
  }

  /** Verdadeiro quando a fila acabou e o que resta são os cartões errados nesta rodada. */
  get retrying() {
    return !this.queue.length && this.retry.length > 0;
  }

  /** Outra aba respondeu, abriu uma cópia ou mudou a trilha: tira da fila o que já não precisa de resposta. */
  onOtherTab() {
    if (this.offline) return;
    const before = this.card;
    const size = this.queue.length + this.retry.length;
    this.sync();
    if (!before && !this.answered) return this.startRound();
    const open = new Set(this.pending().map((card) => card.id));
    const known = new Set(this.deck.map((card) => card.id));
    this.queue = this.queue.filter((card) => open.has(card.id));
    this.retry = this.retry.filter((card) => known.has(card.id));
    // Um laboratório aberto ao lado grava a toda hora: sem mudança na fila, a tela e o foco ficam quietos.
    if (this.card && this.queue.length + this.retry.length === size) return;
    if (this.card !== before) this.revealed = false;
    this.render();
  }

  /** Em quantos dias o cartão volta para cada resposta, para a pessoa saber o que o botão faz. */
  preview(card, grade) {
    const today = currentDay();
    const state = this.review.cards[card.id] || freshState(today);
    return daysBetween(today, schedule(state, grade, today).due);
  }

  render() {
    if (!this.card) {
      this.el.innerHTML = this.answered ? this.summaryHtml() : this.emptyHtml();
      this.el.querySelector('h2')?.focus();
      return;
    }
    const card = this.card;
    const retrying = this.retrying;
    const total = this.answered + this.queue.length;
    const percent = Math.round((this.answered / total) * 100);
    const explains = card.kind === 'explica';
    const back = this.revealed
      ? `<div class="rv-a" id="rv-answer"><p class="rv-a-label">${explains ? 'O que você escreveu' : 'Resposta'}</p><p class="rv-a-text">${escapeHtml(card.a)}</p>
          ${card.en ? `<p class="rv-en">Em inglês: <i lang="en">${escapeHtml(card.en)}</i></p>` : ''}
          ${explains ? this.rubricHtml(card) : ''}
          ${this.studyHtml(card)}
          ${explains && !retrying ? '<p class="rv-hint">Compare com a sua explicação de agora: faltou alguma coisa? Se faltou, marque “Difícil” ou “Errei”.</p>' : ''}</div>`
      : `<p class="rv-hint">${
          retrying
            ? 'Você errou este há pouco. Tente de novo antes de olhar: ele volta amanhã de qualquer jeito.'
            : explains
              ? 'Explique em voz alta ou num papel, sem consultar. Depois veja o que você tinha escrito.'
              : 'Responda de cabeça, em voz alta ou no papel, antes de mostrar.'
        }</p>`;
    this.el.innerHTML = `
      <div class="rv-top">
        <span class="rv-count">${retrying ? `De novo: ${plural(this.retry.length, 'cartão', 'cartões')}` : `Cartão ${this.answered + 1} de ${total}`}</span>
        <div class="ch-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}" aria-label="Andamento da rodada"><div class="ch-fill" style="width:${percent}%"></div></div>
      </div>
      <article class="rv-card" tabindex="-1" aria-labelledby="rv-question"${this.revealed ? ' aria-describedby="rv-answer"' : ''}>
        <p class="rv-kind"><span class="kind" data-kind="${explains ? 'explica' : 'aula'}">${KIND[card.kind]}</span></p>
        <h2 class="rv-q" id="rv-question">${escapeHtml(card.q)}</h2>
        ${back}
      </article>
      ${this.revealed ? this.gradesHtml(card, retrying) : '<div class="rv-grades single"><button type="button" class="btn btn-primary btn-flat" data-reveal aria-describedby="rv-question">Mostrar resposta</button></div>'}
      ${this.undoHtml()}`;
    // Mostrar a resposta leva o foco para o cartão: o leitor de tela lê pergunta e resposta, e as teclas 1 a 4 seguem valendo.
    // Num cartão novo o foco fica no botão, que descreve a pergunta: sem isso, quem não vê a tela ouviria só "Mostrar resposta".
    this.el.querySelector(this.revealed ? '.rv-card' : '[data-reveal]').focus({ preventScroll: true });
  }

  /** Os mesmos pontos da trilha, para comparar com a explicação de agora sem depender da memória do que faltou. */
  rubricHtml(card) {
    const points = RUBRICS[card.id.replace(/^ex:/, '')];
    return points ? `<p class="rv-a-label">Uma boa resposta traz</p><ul class="rv-points">${points.map((p) => `<li>${escapeHtml(p.text)}</li>`).join('')}</ul>` : '';
  }

  studyHtml(card) {
    const study = studyLink(card);
    return study ? `<p class="rv-study"><a href="${escapeHtml(study.href)}" data-study>Estudar isto: ${escapeHtml(study.label)}</a></p>` : '';
  }

  gradesHtml(card, retrying) {
    const lastTry = this.triesOf(card) + 1 >= RETRY_MAX;
    const buttons = (retrying ? RETRY_GRADES : GRADES).map((g) => {
      const when = retrying ? (g.id === 'again' && !lastTry ? 'tentar mais uma vez' : 'volta amanhã') : whenText(this.preview(card, g.id));
      // O nome acessível é escrito à mão: os três textos do botão são blocos e, lidos em sequência, grudariam ("Erreiamanhã").
      const name = retrying ? `${g.label}: ${when} (tecla ${g.key})` : `${g.label}: volta ${when} (tecla ${g.key})`;
      return `<button type="button" class="btn rv-grade" data-grade="${g.id}" aria-label="${name}"><span class="rv-key" aria-hidden="true">${g.key}</span><b aria-hidden="true">${g.label}</b><small aria-hidden="true">${when}</small></button>`;
    });
    return `<div class="rv-grades ${retrying ? 'two' : ''}" role="group" aria-label="O quanto você lembrou">${buttons.join('')}</div>`;
  }

  /** Uma tecla errada num cartão de 80 dias jogaria fora meses de acerto: por isso a última resposta sempre pode voltar. */
  undoHtml() {
    return this.history.length ? '<p class="rv-undo"><button type="button" class="text-btn" data-undo title="Desfazer a última resposta (tecla Z)">Desfazer a última resposta</button></p>' : '';
  }

  summaryHtml() {
    const { again, hard, good, easy } = this.stats;
    const today = currentDay();
    const next = nextDueDay(this.deck, this.review, today);
    const inDay = reviewedOn(this.review, today);
    const more = this.pending().length;
    const rows = [
      ['Lembrei ou foi fácil', good + easy],
      ['Difícil', hard],
      ['Errei', again],
    ]
      .filter(([, n]) => n > 0)
      .map(([label, n]) => `<li><b>${n}</b> ${label}</li>`)
      .join('');
    return `
      <h2 class="rv-done" tabindex="-1">Rodada concluída</h2>
      <p class="rv-lead">${plural(this.answered, 'cartão revisado', 'cartões revisados')} nesta rodada${inDay > this.answered ? `, ${inDay} hoje` : ''}.</p>
      <ul class="rv-stats">${rows}</ul>
      ${more ? `<p class="rv-lead">Ainda há ${plural(more, 'cartão', 'cartões')} para hoje. Quando quiser, faça mais uma rodada.</p>` : next ? `<p class="rv-lead">Próxima revisão ${whenText(daysBetween(today, next))}.</p>` : ''}
      <div class="rv-grades single">
        ${more ? '<button type="button" class="btn btn-primary btn-flat" data-more>Mais uma rodada</button>' : this.onwardHtml()}
        <a class="btn btn-quiet" href="index.html">Parar por hoje</a>
      </div>
      ${this.undoHtml()}`;
  }

  emptyHtml() {
    const today = currentDay();
    const next = nextDueDay(this.deck, this.review, today);
    const why = this.deck.length
      ? next
        ? `Nada vence hoje. A próxima revisão é ${whenText(daysBetween(today, next))}.`
        : 'Nada vence hoje.'
      : 'Os cartões aparecem quando você marca um item, escreve a explicação ou faz um desafio de um módulo: um termo por conceito, e uma revisão das explicações que você escreveu.';
    return `
      <h2 class="rv-done" tabindex="-1">Nada para revisar agora</h2>
      <p class="rv-lead">${why}</p>
      <p class="rv-hint">Revisar pouco e sempre vale mais que revisar muito de uma vez. Até ${NEW_PER_DAY} cartões novos entram por dia.</p>
      <div class="rv-grades single">${this.onwardHtml()}</div>`;
  }

  /** Terminar a revisão é o meio da sessão, não o fim: o próximo passo já vem na mão. */
  onwardHtml() {
    const { href, label } = onward();
    return `<a class="btn btn-primary btn-flat" href="${escapeHtml(href)}" data-onward>${escapeHtml(label)}</a>`;
  }

  // ── ações
  onClick(e) {
    if (e.target.closest('[data-reveal]')) return this.reveal();
    if (e.target.closest('[data-undo]')) return this.undo();
    const grade = e.target.closest('[data-grade]');
    if (grade) return this.grade(grade.dataset.grade);
    if (e.target.closest('[data-more]')) {
      this.sync();
      this.startRound();
    }
  }

  /** Espaço e Enter já funcionam no botão que está em foco; as outras teclas respondem de qualquer lugar da página. */
  onKey(e) {
    if (e.altKey || document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    // Z ou Ctrl+Z: quem erra a tecla procura o desfazer de sempre.
    if (e.key.toLowerCase() === 'z' && !e.shiftKey && this.history.length) {
      e.preventDefault();
      this.undo();
      return;
    }
    if (e.ctrlKey || e.metaKey || !this.card) return;
    const grade = (this.retrying ? RETRY_GRADES : GRADES).find((g) => g.key === e.key);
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
    if (this.retrying) return this.gradeRetry(id);
    this.sync();
    const today = currentDay();
    const card = this.card;
    const state = this.review.cards[card.id];
    // O aviso de outra aba pode não ter chegado ainda: responder duas vezes no mesmo dia estragaria o prazo.
    if (state && !isDue(state, today)) return this.onOtherTab();

    this.remember({ id: card.id, state, today, grade: id });
    this.queue.shift();
    this.review = answer(this.review, card, id, today);
    this.stats[id]++;
    this.answered++;
    if (id === 'again') this.retry.push(card);
    this.revealed = false;
    this.persist();
    studiedToday();
    this.render();
  }

  /** Segunda tentativa: é treino, não muda o prazo. O cartão errado já está marcado para amanhã. */
  gradeRetry(id) {
    const card = this.card;
    this.remember(null);
    this.retry.shift();
    this.tries[card.id] = this.triesOf(card) + 1;
    if (id === 'again' && this.tries[card.id] < RETRY_MAX) this.retry.push(card);
    this.revealed = false;
    this.render();
  }

  /** Guarda como estava antes da resposta. `saved` é o que foi gravado do cartão, ou null quando nada muda no cronograma. */
  remember(saved) {
    this.history.push({ saved, queue: [...this.queue], retry: [...this.retry], tries: { ...this.tries }, stats: { ...this.stats }, answered: this.answered });
  }

  /** Volta à última resposta, com ela à vista, para a pessoa escolher de novo. */
  undo() {
    const last = this.history.pop();
    if (!last) return;
    if (last.saved) {
      this.sync();
      this.review = undoAnswer(this.review, last.saved.id, last.saved.state, last.saved.today, last.saved.grade);
      this.persist();
    }
    Object.assign(this, { queue: last.queue, retry: last.retry, tries: last.tries, stats: last.stats, answered: last.answered, revealed: true });
    this.render();
  }

  /** Grava a cada resposta: fechar a página no meio da rodada não pode jogar fora o que já foi revisto. */
  persist() {
    if (saveReview(this.review) || this.offline) return;
    this.offline = true;
    toast('Não consegui guardar a revisão', { type: 'warn', sub: 'O navegador bloqueou o armazenamento. Guarde uma cópia na trilha antes de fechar.', timeout: 10000 });
  }
}
