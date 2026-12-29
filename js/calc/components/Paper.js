// A conta no papel, em três posturas: aprender (ver cada passo), praticar (prever o próximo) e sozinho (papel escondido).
// As três usam a mesma folha (paper.js) e a mesma conta: trocar de postura não troca os números. O que muda é quanto
// a pessoa enxerga, até a conta caber na cabeça. Ao lado, a mesma conta como figura (figure.js).
import { escapeHtml } from '../../util.js';
import { OPS, build, visibleCells } from '../paper.js';
import { readAnswer } from '../drill.js';
import { drawFigure } from './Figure.js';

export const MODES = [
  { id: 'ver', label: 'Aprender', tip: 'Um passo de cada vez: o algarismo entra na folha e a figura mostra quanto ele vale.' },
  { id: 'prever', label: 'Praticar', tip: 'Antes de cada passo, diga o que vai aparecer.' },
  { id: 'esconder', label: 'Sozinho', tip: 'O papel some. Imagine onde cada algarismo está: no fim, a folha e a figura aparecem para você comparar.' },
];
const NAMES = { add: 'Somar', sub: 'Subtrair', mul: 'Multiplicar', div: 'Dividir' };
/** Exemplos para "outra conta": tamanho que cabe na cabeça depois de alguma prática. */
const RANGES = { add: [[120, 980], [35, 690]], sub: [[320, 980], [45, 310]], mul: [[12, 98], [3, 29]], div: [[120, 980], [3, 12]] };

export class Paper {
  /** onGoal(modo) quando uma conta chega ao fim; next() diz para onde ir depois: { href, label }. */
  constructor(el, { rand, onGoal, next }) {
    Object.assign(this, { el, rand, onGoal, next, op: 'div', a: '816', b: '8', decimals: true, mode: 'ver', error: '' });
    this.load();
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      if (e.target.matches('[data-setup]')) this.setup(new FormData(e.target));
      else this.check(e.target.elements.answer.value);
    });
    el.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('keydown', (e) => this.onKey(e));
    // A figura tem posições em pixels: refaz quando a largura muda, inclusive quando a aba deixa de estar escondida.
    let width = 0;
    new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      this.figure();
    }).observe(el);
  }

  /** Abre uma conta pronta (vinda do treino). */
  open(op, a, b, mode = 'ver') {
    Object.assign(this, { op, a: String(a), b: String(b), mode });
    this.load();
  }

  setup(form) {
    this.a = String(form.get('a'));
    this.b = String(form.get('b'));
    this.decimals = this.op !== 'div' || form.has('decimals');
    this.load();
    if (!this.error) this.focusAction();
  }

  load() {
    const sheet = build(this.op, this.a, this.b, { decimals: this.decimals });
    this.error = sheet.error || '';
    // Conta que não dá para montar não apaga a folha que estava aberta.
    if (!this.error || !this.sheet) this.sheet = sheet.error ? build('div', '816', '8') : sheet;
    this.restart();
  }

  restart() {
    Object.assign(this, { step: 0, tries: 0, asked: 0, alone: 0, message: '' });
    this.render();
  }

  random() {
    const [ra, rb] = RANGES[this.op];
    const n = ([lo, hi]) => lo + Math.floor(this.rand() * (hi - lo + 1));
    this.a = String(n(ra));
    this.b = String(n(rb));
    this.load();
  }

  get finished() {
    return this.step === this.sheet.steps.length - 1;
  }

  get hidden() {
    return this.mode === 'esconder' && !this.finished;
  }

  // ── desenho
  render() {
    const { sheet, step, mode } = this;
    const say = this.finished || mode !== 'esconder' || step === 0 ? sheet.steps[step].say : '';
    this.el.innerHTML = `
      <form class="pp-setup" data-setup>
        <div class="seg" role="group" aria-label="Conta">${Object.keys(OPS).map((op) => `<button type="button" data-op="${op}" class="${op === this.op ? 'active' : ''}" aria-pressed="${op === this.op}" aria-label="${NAMES[op]}">${OPS[op]}</button>`).join('')}</div>
        <input class="field" name="a" inputmode="decimal" autocomplete="off" maxlength="12" aria-label="Primeiro número" value="${escapeHtml(this.a)}">
        <span aria-hidden="true">${OPS[this.op]}</span>
        <input class="field" name="b" inputmode="decimal" autocomplete="off" maxlength="12" aria-label="Segundo número" value="${escapeHtml(this.b)}">
        <button type="submit" class="btn">Montar</button>
        <button type="button" class="btn btn-quiet" data-random>Sortear outra</button>
        ${this.op === 'div' ? `<label class="pp-dec"><input type="checkbox" name="decimals" ${this.decimals ? 'checked' : ''}> continuar depois da vírgula</label>` : ''}
        ${this.error ? `<p class="pp-error" role="alert">${escapeHtml(this.error)}</p>` : ''}
      </form>
      <div class="pp-modes"><div class="seg" role="group" aria-label="Quanto apoio você quer">${MODES.map((m) => `<button type="button" data-mode="${m.id}" class="${m.id === mode ? 'active' : ''}" aria-pressed="${m.id === mode}">${m.label}</button>`).join('')}</div>
        <p>${MODES.find((m) => m.id === mode).tip}</p></div>
      <div class="pp-desk">
        <div class="pp-side"><div class="pp-talk">
          <p class="pp-count">${this.finished ? 'Conta pronta' : `Passo ${step + 1} de ${sheet.steps.length}`}</p>
          <p class="pp-say" role="status">${this.message ? `<b>${escapeHtml(this.message)}</b> ` : ''}${escapeHtml(say)}</p>
          ${this.actionHtml()}
        </div>${this.hidden ? '' : '<div class="pp-figure"></div>'}</div>
        <div class="pp-scroll">${this.sheetHtml()}</div>
      </div>`;
    this.figure();
  }

  figure() {
    const box = this.el.querySelector('.pp-figure');
    if (box) drawFigure(box, this.sheet, this.step, { quiet: this.mode === 'prever' });
  }

  sheetHtml() {
    const { sheet, step } = this;
    const { focus } = sheet.steps[step];
    const lit = (x) => !this.hidden && focus && (focus.with && x.r === focus.with.r && x.c === focus.with.c || (focus.r === undefined ? x.r >= (focus.min ?? 0) : x.r === focus.r) && (focus.c !== undefined ? x.c === focus.c : x.c >= focus.from && x.c <= focus.to));
    const cells = visibleCells(sheet, step).map((x) => {
      const secret = this.hidden && x.kind !== 'given' && x.kind !== 'sign';
      if (this.hidden && x.kind === 'sign' && sheet.op === 'div') return '';
      const cls = `pp-d ${x.kind} ${x.at === step && step ? 'new' : ''} ${lit(x) ? 'lit' : ''} ${secret ? 'secret' : ''}`;
      return `<span class="${cls}" style="grid-area:${x.r + 1}/${x.c + 1}">${secret ? '' : x.ch}${!secret && x.commaAt !== undefined && x.commaAt <= step ? '<i class="pp-comma">,</i>' : ''}</span>`;
    });
    const rules = sheet.rules.filter((x) => x.at <= step && !(this.hidden && sheet.op === 'div')).map((x) => `<i class="pp-rule" style="grid-area:${x.r + 1}/${x.from + 1}/${x.r + 2}/${x.to + 2}"></i>`);
    if (sheet.op === 'div') rules.push(`<i class="pp-key" style="grid-area:1/${sheet.key + 2}/3/${sheet.cols + 1}"></i>`);
    const label = `Folha da conta ${sheet.a} ${OPS[sheet.op]} ${sheet.b}${this.finished ? `, resultado ${sheet.result}` : this.hidden ? ', escondida' : ''}`;
    return `<div class="pp-sheet" role="img" aria-label="${escapeHtml(label)}" style="--cols:${sheet.cols};--rows:${sheet.rows}">${rules.join('')}${cells.join('')}</div>`;
  }

  actionHtml() {
    if (this.finished) return this.endHtml();
    const ask = this.mode === 'ver' ? null : this.sheet.steps[this.step + 1].ask;
    if (!ask) {
      const back = this.mode === 'ver' ? `<button type="button" class="btn" data-back ${this.step ? '' : 'disabled'}>Voltar</button>` : '';
      return `<div class="tool-row">${back}<button type="button" class="btn btn-primary btn-flat" data-next>${this.step ? 'Próximo passo' : 'Começar'}</button></div>`;
    }
    return `<form class="pp-ask"><label for="pp-answer">${escapeHtml(this.mode === 'esconder' ? ask.blind : ask.q)}</label>
      <div class="tool-row"><input class="field" id="pp-answer" name="answer" inputmode="numeric" autocomplete="off" maxlength="9"><button type="submit" class="btn btn-primary btn-flat">Conferir</button><button type="button" class="btn btn-quiet" data-tell>Não sei</button></div></form>`;
  }

  endHtml() {
    const after = { ver: ['prever', 'Praticar com outros números'], prever: ['esconder', 'Tentar sozinho, de cabeça'] }[this.mode];
    const score = this.asked ? `<p class="pp-score">Você acertou de primeira ${this.alone} de ${this.asked} passos.${this.mode === 'esconder' ? ' Compare a folha com a que você imaginou.' : ''}</p>` : '';
    const go = this.next();
    return `${score}<div class="tool-row">${
      after
        ? `<button type="button" class="btn btn-primary btn-flat" data-step-up="${after[0]}">${after[1]}</button>`
        : '<button type="button" class="btn btn-primary btn-flat" data-random>Outra de cabeça</button>'
    }<a class="btn btn-quiet" href="${escapeHtml(go.href)}">${escapeHtml(go.label)}</a></div>`;
  }

  // ── ações
  onClick(e) {
    const op = e.target.closest('[data-op]');
    if (op) {
      this.op = op.dataset.op;
      return this.random();
    }
    const mode = e.target.closest('[data-mode]');
    if (mode) {
      this.mode = mode.dataset.mode;
      this.restart();
      return this.el.querySelector(`[data-mode="${this.mode}"]`).focus({ preventScroll: true });
    }
    const up = e.target.closest('[data-step-up]');
    if (up) {
      // Outros números: prever a conta que se acabou de ver seria só lembrar dela.
      this.mode = up.dataset.stepUp;
      this.random();
      return this.focusAction();
    }
    if (e.target.closest('[data-random]')) {
      this.random();
      return this.focusAction();
    }
    if (e.target.closest('[data-back]')) return this.go(this.step - 1);
    if (e.target.closest('[data-next]')) return this.go(this.step + 1);
    if (e.target.closest('[data-tell]')) this.tell('');
  }

  /** Setas andam pela folha quando a pessoa está só vendo; nos outros jeitos elas entregariam a resposta. */
  onKey(e) {
    if (this.mode !== 'ver' || !this.el.offsetParent || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'ArrowRight' && !this.finished) this.go(this.step + 1);
    else if (e.key === 'ArrowLeft' && this.step) this.go(this.step - 1);
    else return;
    e.preventDefault();
  }

  go(step, message = '') {
    this.step = step;
    this.tries = 0;
    this.message = message;
    this.render();
    if (this.finished) this.onGoal(this.mode);
    this.focusAction();
    // Fala, folha e figura só se explicam juntas: no começo da conta, a mesa inteira entra na tela.
    if (step === 1) this.el.querySelector('.pp-desk').scrollIntoView({ block: 'nearest' });
    // Folha mais alta que a tela: ao lado da fala, que fica parada, a folha acompanha o algarismo novo.
    else if (matchMedia('(min-width: 721px)').matches) this.el.querySelector('.pp-d.new')?.scrollIntoView({ block: 'nearest' });
  }

  check(text) {
    const { ask } = this.sheet.steps[this.step + 1];
    const given = readAnswer(text);
    if (given === null) {
      this.message = 'Digite só o número.';
      this.render();
      return this.focusAction();
    }
    if (given === ask.answer) {
      this.asked++;
      if (!this.tries) this.alone++;
      return this.go(this.step + 1, 'Certo.');
    }
    this.tries++;
    if (this.tries >= 2) return this.tell('Ainda não.');
    this.message = 'Ainda não. Tente mais uma vez.';
    this.render();
    this.focusAction();
  }

  /** Diz a resposta e segue: ficar preso num passo não ensina o passo. */
  tell(prefix) {
    this.asked++;
    this.go(this.step + 1, `${prefix} Era ${this.sheet.steps[this.step + 1].ask.answer}.`.trim());
  }

  focusAction() {
    (this.el.querySelector('.pp-ask input') || this.el.querySelector('.pp-talk .btn-primary'))?.focus({ preventScroll: true });
  }
}
