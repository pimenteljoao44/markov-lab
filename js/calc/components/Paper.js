// A conta no papel, em três posturas: aprender (ver cada passo), praticar (prever o próximo) e sozinho (papel escondido).
// "Sozinho", no papel, tem dois degraus: escrever tudo numa folha em branco (Scratch.js) e fazer de cabeça.
// As três usam a mesma folha (paper.js) e a mesma conta: trocar de postura não troca os números. O que muda é quanto
// a pessoa enxerga, até a conta caber na cabeça. Ao lado, a mesma conta como figura (figure.js).
// A conta também pode ser feita por outros caminhos (strategies.js): eles têm a mesma forma de passos, então as posturas
// valem para todos. No papel se vê a folha; nos outros, as linhas já feitas e os números que é preciso guardar.
import { escapeHtml } from '../../util.js';
import { OPS, build, visibleCells } from '../paper.js';
import { readAnswer } from '../drill.js';
import { titleOf, waysOf } from '../strategies.js';
import { diagnose } from '../diagnose.js';
import { describeGuess, offBy } from '../guess.js';
import { drawFigure } from './Figure.js';
import { Scratch } from './Scratch.js';

export const MODES = [
  { id: 'ver', label: 'Aprender' },
  { id: 'prever', label: 'Praticar' },
  { id: 'sozinho', label: 'Sozinho' },
];
const TIPS = {
  ver: 'Um passo de cada vez: o algarismo entra na folha e a figura mostra quanto ele vale.',
  prever: 'Antes de cada passo, diga o que vai aparecer.',
  folha: 'A folha está em branco. Escreva como no caderno e peça para conferir quando quiser.',
  esconder: 'O papel some. Imagine onde cada algarismo está: no fim, a folha e a figura aparecem para você comparar.',
};
/** Nos caminhos de cabeça não há folha: o que some, ou aparece, são as linhas e os números guardados. */
const MIND_TIPS = {
  ver: 'Um passo de cada vez. Embaixo ficam os números que você precisa guardar até usar.',
  prever: 'Antes de cada passo, faça a conta. As anteriores continuam à vista.',
  esconder: 'As linhas somem. Guarde os números na cabeça: no fim, elas aparecem para você comparar.',
};
const NAMES = { add: 'Somar', sub: 'Subtrair', mul: 'Multiplicar', div: 'Dividir' };
/** Exemplos para "outra conta": tamanho que cabe na cabeça depois de alguma prática. */
const RANGES = { add: [[120, 980], [35, 690]], sub: [[320, 980], [45, 310]], mul: [[12, 98], [3, 29]], div: [[120, 980], [3, 12]], menores: [[120, 980], [12, 36]] };
const br = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 6 });

export class Paper {
  /**
   * onGoal(modo) quando uma conta chega ao fim; next() diz para onde ir depois: { href, label };
   * onSlip(habilidade) → frase de quando ela volta no treino; guess: { on(), set(ligado), add(distância) }, o diário de palpites.
   */
  constructor(el, { rand, onGoal, next, onSlip, guess }) {
    Object.assign(this, { el, rand, onGoal, next, onSlip, guess, bets: new Map(), seen: new Set(), slip: { key: '' }, op: 'div', a: '816', b: '8', decimals: true, mode: 'ver', way: 'papel', error: '', walked: { key: '', ways: new Set() } });
    this.scratch = new Scratch(el);
    // Fora da parte que é refeita a cada passo: uma região de aviso recriada junto com o texto não é lida em voz alta.
    this.live = Object.assign(document.createElement('div'), { className: 'sr' });
    this.live.setAttribute('role', 'status');
    el.after(this.live);
    this.load();
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      if (e.target.matches('[data-setup]')) this.setup(new FormData(e.target));
      else if (e.target.matches('[data-bet]')) this.takeBet(e.target.elements.bet.value);
      else this.check(e.target.elements.answer.value);
    });
    el.addEventListener('click', (e) => this.onClick(e));
    el.addEventListener('change', (e) => {
      if (e.target.matches('[data-ways]')) this.follow(e.target.value, '[data-ways]');
      if (e.target.name === 'guess') {
        this.guess.set(e.target.checked);
        this.render();
        this.el.querySelector('[name=guess]').focus({ preventScroll: true });
      }
    });
    document.addEventListener('keydown', (e) => this.onKey(e));
    el.addEventListener('keydown', (e) => {
      if (this.mode !== 'folha' || this.betting || !e.target.closest?.('[data-cell]')) return;
      if (e.key === 'Enter') this.correct();
      else if (!this.scratch.onKey(e)) return;
      e.preventDefault();
    });
    // A figura tem posições em pixels: refaz quando a largura muda, inclusive quando a aba deixa de estar escondida.
    let width = 0;
    new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      this.figure();
    }).observe(el);
  }

  /** Abre uma conta pronta (vinda do treino, que já mostrou o resultado). */
  open(op, a, b, mode = 'ver') {
    Object.assign(this, { op, a: String(a), b: String(b), mode, way: 'papel' });
    this.load();
    this.seen.add(titleOf(this.sheet));
    this.render();
  }

  setup(form) {
    this.a = String(form.get('a'));
    this.b = String(form.get('b'));
    this.decimals = this.op !== 'div' || form.has('decimals');
    this.load();
    // O caminho não serve para estes números: a escolha passa a ser o papel, e "Sortear outra" não volta ao antigo sozinha.
    this.way = this.route.id;
    if (!this.error) this.focusAction();
  }

  load() {
    const sheet = build(this.op, this.a, this.b, { decimals: this.decimals });
    this.error = sheet.error || '';
    // Conta que não dá para montar não apaga a folha que estava aberta.
    if (!this.error || !this.sheet) this.sheet = sheet.error ? build('div', '816', '8') : sheet;
    this.ways = waysOf(this.sheet);
    this.restart();
  }

  restart() {
    // Nos caminhos de cabeça não há folha para escrever: sozinho é de cabeça.
    if (this.mode === 'folha' && !this.onPaper) Object.assign(this, { mode: 'esconder', fromPage: true });
    else if (this.mode === 'esconder' && this.onPaper && this.fromPage) this.mode = 'folha'; // voltou ao papel: volta à folha
    if (this.onPaper) this.fromPage = false;
    Object.assign(this, { step: 0, tries: 0, asked: 0, alone: 0, message: '', verdict: null, visit: false });
    if (this.mode === 'folha') this.scratch.open(this.sheet);
    this.render();
  }

  random() {
    const [ra, rb] = RANGES[this.way] || RANGES[this.op];
    const n = ([lo, hi]) => lo + Math.floor(this.rand() * (hi - lo + 1));
    // Quem está num caminho recebe números em que ele serve, e a mesma técnica: em "vezes 100, dividido por 4" o 25 fica.
    const { keep, name } = this.way === 'papel' ? {} : this.route;
    for (let i = 0; i < 500; i++) {
      if (keep !== 'a') this.a = String(n(ra));
      if (keep !== 'b') this.b = String(n(rb));
      if (this.way === 'papel') break;
      const sheet = build(this.op, this.a, this.b, { decimals: this.decimals });
      if (!sheet.error && waysOf(sheet).some((w) => w.id === this.way && w.name === name)) break;
    }
    this.load();
  }

  /** O caminho escolhido, ou o do papel quando ele não serve para esta conta. */
  get route() {
    return this.ways.find((w) => w.id === this.way) || this.ways[0];
  }

  get onPaper() {
    return this.route.id === 'papel';
  }

  /** Mesma conta e mesma postura, por outro caminho. */
  follow(way, focus) {
    this.way = way;
    this.restart();
    const target = focus && this.el.querySelector(focus);
    if (target) target.focus({ preventScroll: true });
    else this.focusAction();
    this.el.querySelector('.pp-modes').scrollIntoView({ block: 'nearest' });
  }

  get steps() {
    return this.route.steps;
  }

  get finished() {
    return this.mode === 'folha' ? this.scratch.done : this.step === this.steps.length - 1;
  }

  get hidden() {
    return this.mode === 'esconder' && !this.finished;
  }

  // ── desenho
  render() {
    const { step, steps, mode } = this;
    const alone = mode === 'folha' || mode === 'esconder';
    const say = this.finished || mode !== 'esconder' || step === 0 ? steps[step].say : '';
    const tip = mode === 'folha' && this.op === 'div' ? 'Escreva o quociente embaixo do divisor: é ele que eu confiro. Embaixo do dividendo é rascunho, do seu jeito.' : (this.onPaper ? TIPS : MIND_TIPS)[mode];
    const active = alone ? 'sozinho' : mode;
    const degree = alone && this.onPaper ? `<div class="seg" role="group" aria-label="Sozinho, como">${[['folha', 'Escrevendo'], ['esconder', 'De cabeça']].map(([id, name]) => `<button type="button" data-alone="${id}" class="${id === mode ? 'active' : ''}" aria-pressed="${id === mode}">${name}</button>`).join('')}</div>` : '';
    const ways = this.ways.length > 1 ? `<label class="pp-way">Caminho <select class="field" data-ways>${this.ways.map((w) => `<option value="${w.id}" ${w === this.route ? 'selected' : ''}>${escapeHtml(w.name)}</option>`).join('')}</select></label>` : '';
    this.el.innerHTML = `
      <form class="pp-setup" data-setup>
        <div class="seg" role="group" aria-label="Conta">${Object.keys(OPS).map((op) => `<button type="button" data-op="${op}" class="${op === this.op ? 'active' : ''}" aria-pressed="${op === this.op}" aria-label="${NAMES[op]}">${OPS[op]}</button>`).join('')}</div>
        <input class="field" name="a" inputmode="decimal" autocomplete="off" maxlength="12" aria-label="Primeiro número" value="${escapeHtml(this.a)}">
        <span aria-hidden="true">${OPS[this.op]}</span>
        <input class="field" name="b" inputmode="decimal" autocomplete="off" maxlength="12" aria-label="Segundo número" value="${escapeHtml(this.b)}">
        <button type="submit" class="btn">Montar</button>
        <button type="button" class="btn btn-quiet" data-random>Sortear outra</button>
        ${this.op === 'div' ? `<label class="pp-dec"><input type="checkbox" name="decimals" ${this.decimals ? 'checked' : ''}> continuar depois da vírgula</label>` : ''}
        <label class="pp-dec"><input type="checkbox" name="guess" ${this.guess.on() ? 'checked' : ''}> estimar antes</label>
        ${this.error ? `<p class="pp-error" role="alert">${escapeHtml(this.error)}</p>` : ''}
      </form>
      <div class="pp-modes"><div class="seg" role="group" aria-label="Quanto apoio você quer">${MODES.map((m) => `<button type="button" data-mode="${m.id}" class="${m.id === active ? 'active' : ''}" aria-pressed="${m.id === active}">${m.label}</button>`).join('')}</div>
        ${ways}${degree}<p>${tip}</p></div>
      <div class="pp-desk">
        <div class="pp-side"><div class="pp-talk">
          <p class="pp-count">${this.finished ? 'Conta pronta' : mode === 'folha' ? 'Sua vez' : `Passo ${step + 1} de ${steps.length}`}</p>
          <div class="pp-say">${mode === 'folha' ? this.verdictHtml() : `${this.message ? `<b>${escapeHtml(this.message)}</b> ` : ''}${escapeHtml(say)}`}</div>
          ${this.actionHtml()}
        </div>${this.hidden || !this.route.picture || (mode === 'folha' && !this.finished) ? '' : '<div class="pp-figure"></div>'}</div>
        <div class="pp-left"><div class="pp-scroll">${mode === 'folha' ? this.scratch.html() : this.onPaper ? this.sheetHtml() : this.trackHtml()}</div>${mode === 'folha' && !this.betting ? this.scratch.padHtml() : ''}</div>
      </div>${this.finished && !this.visit ? this.waysHtml() : ''}`;
    const spoken = this.el.querySelector('.pp-say').innerText.trim();
    if (this.live.textContent !== spoken) this.live.textContent = spoken;
    this.figure();
  }

  figure() {
    const box = this.el.querySelector('.pp-figure');
    if (box) drawFigure(box, this.route.picture, this.mode === 'folha' ? this.steps.length - 1 : this.step, { quiet: this.mode === 'prever' });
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

  /** As linhas de um caminho de cabeça e, embaixo, o que é preciso guardar agora. */
  trackHtml() {
    const { steps, step } = this;
    const lines = steps.slice(0, step + 1).map((s, k) => (s.eq ? `<li class="${k === step ? 'new' : ''}">${this.hidden ? '<i>conta feita</i>' : escapeHtml(s.eq)}</li>` : '')).join('');
    const { hold } = steps[step];
    const mind = hold.length ? `<ul>${hold.map((h) => `<li>${this.hidden ? '<span aria-hidden="true">?</span><span class="sr">um número</span>' : escapeHtml(h)}</li>`).join('')}</ul>` : `<p>${this.finished ? 'Nada. A resposta está pronta.' : lines ? 'Só a resposta.' : 'Nada ainda.'}</p>`;
    return `<div class="pp-track" style="--lines:${steps.filter((s) => s.eq).length}"><h3>${escapeHtml(titleOf(this.sheet))}</h3><ol>${lines}</ol></div>
      <div class="pp-mind"><h3>Para guardar na cabeça agora</h3>${mind}</div>`;
  }

  /** Com a conta pronta, os caminhos lado a lado. Antes disso seria pedir para escolher sem ter feito nenhum. */
  waysHtml() {
    if (this.ways.length < 2) return '';
    const rows = this.ways.map((w) => `<tr class="${w === this.route ? 'here' : ''}"><th scope="row">${escapeHtml(w.name)}${this.walked.ways.has(w.id) ? ' <span class="kind">feito</span>' : ''}${w.stops ? '<small>para no resto</small>' : ''}</th><td>${w.asks}</td><td>${w.load}</td><td>${w === this.route ? '' : `<button type="button" class="btn" data-follow="${w.id}" aria-label="Fazer: ${escapeHtml(w.name)}">Fazer assim</button>`}</td></tr>`).join('');
    return `<section class="pp-ways"><h3 tabindex="-1">Os caminhos de ${escapeHtml(titleOf(this.sheet))}</h3>
      <table><thead><tr><th scope="col">Caminho</th><th scope="col">Contas</th><th scope="col">Para guardar</th><td></td></tr></thead><tbody>${rows}</tbody></table>
      <p>“Contas” são as operações feitas; elas têm tamanhos diferentes, então menos contas nem sempre é mais fácil. “Para guardar” é quantos números ficam na cabeça ao mesmo tempo, no pior momento, se você não escrever nada. O melhor caminho é o que funciona para você: faça por dois e compare.</p></section>`;
  }

  // ── estimar antes: o palpite é da conta, não do caminho nem da postura
  get real() {
    return Number(this.sheet.result.replace('−', '-').replace(',', '.'));
  }

  /** A aposta desta conta, se houve: { value } ou { skip }. */
  get myBet() {
    return this.bets.get(titleOf(this.sheet)) ?? null;
  }

  /** Só pergunta por uma conta de que a pessoa ainda não viu nada: palpite dado depois de saber não mede intuição. */
  get betting() {
    return this.guess.on() && this.real !== 0 && !this.myBet && !this.seen.has(titleOf(this.sheet)) && !this.finished && (this.mode === 'folha' ? this.scratch.empty : this.step === 0);
  }

  takeBet(text) {
    const value = text === null ? null : readAnswer(text, { decimals: true });
    if (text !== null && value === null) {
      this.betNote = 'Digite só um número, mesmo que seja no chute.';
      this.render();
      return this.el.querySelector('[data-bet] input').focus();
    }
    this.betNote = '';
    this.bets.set(titleOf(this.sheet), value === null ? { skip: true } : { value });
    this.render();
    this.focusAction();
  }

  /** Conta pronta: o palpite vai para o diário, uma vez. */
  settleBet() {
    this.seen.add(titleOf(this.sheet));
    const bet = this.myBet;
    if (bet?.value === undefined || bet.done) return;
    bet.done = true;
    this.guess.add(offBy(bet.value, this.real));
  }

  betHtml() {
    return `<form class="pp-ask" data-bet><label for="pp-bet">Antes de começar: quanto você acha que dá, mais ou menos?</label>${this.betNote ? `<p class="dr-note">${this.betNote}</p>` : ''}
      <div class="tool-row"><input class="field" id="pp-bet" name="bet" inputmode="decimal" autocomplete="off" maxlength="14"><button type="submit" class="btn btn-primary btn-flat">Guardar palpite</button><button type="button" class="btn btn-quiet" data-nobet>Pular</button></div></form>`;
  }

  /** O que a conferência achou: o lugar é certo; a causa vem como hipótese. */
  verdictHtml() {
    const v = this.verdict;
    if (!v) {
      // A folha armou a conta de outro jeito? Diz por quê, como em Aprender.
      const { op, nums, steps } = this.sheet;
      const turned = (op === 'sub' && nums.A < nums.B) || (op === 'div' && nums.pa > 0);
      return `<p>${turned ? `${escapeHtml(steps[0].say)} ` : ''}${this.betting ? '' : 'Comece pelo quadrado marcado.'}</p>`;
    }
    if (v.state === 'right') return `<p><b>Certo.</b> ${escapeHtml(`${titleOf(this.sheet)} = ${this.scratchResult}.`)} ${escapeHtml(v.note || '')}</p>`;
    const why = v.why?.length ? `<p class="pp-why">${escapeHtml(v.why.length > 1 ? `Pode ser que ${v.why.join('; ou que ')}.` : `Parece que ${v.why[0]}.`)}</p>` : '';
    return `<p class="${v.state === 'wrong' && !v.partial ? 'pp-off' : ''}">${escapeHtml(v.where)}</p>${why}${v.kept ? `<p class="dr-kept">${escapeHtml(v.kept)}</p>` : ''}`;
  }

  /** O resultado como a pessoa o escreveu, para uma divisão que ela parou antes ou arredondou. */
  get scratchResult() {
    if (this.sheet.op !== 'div') return this.sheet.result;
    const { page, cells } = this.scratch;
    let text = '';
    for (let c = page.first; c < page.cols; c++) {
      const x = cells.get(`${page.answer},${c}`);
      if (x) text += x.ch + (x.comma ? ',' : '');
    }
    return text.replace(/^0+(?=\d)/, '');
  }

  actionHtml() {
    if (this.finished) return this.endHtml();
    if (this.betting) return this.betHtml();
    if (this.mode === 'folha') {
      const see = this.verdict?.state === 'wrong' ? '<button type="button" class="btn" data-see>Ver este passo</button>' : '';
      return `<div class="tool-row"><button type="button" class="btn btn-primary btn-flat" data-correct>Conferir</button>${see}<button type="button" class="btn btn-quiet" data-clear>Limpar</button>${this.scratch.old && this.scratch.empty ? '<button type="button" class="btn" data-restore>Desfazer</button>' : ''}</div>`;
    }
    const home = this.visit ? '<button type="button" class="btn" data-home>Voltar à minha folha</button>' : '';
    const ask = this.mode === 'ver' ? null : this.steps[this.step + 1].ask;
    if (!ask) {
      const back = this.mode === 'ver' ? `<button type="button" class="btn" data-back ${this.step ? '' : 'disabled'}>Voltar</button>` : '';
      return `<div class="tool-row">${back}<button type="button" class="btn btn-primary btn-flat" data-next>${this.step ? 'Próximo passo' : 'Começar'}</button>${home}</div>`;
    }
    return `<form class="pp-ask"><label for="pp-answer">${escapeHtml(this.mode === 'esconder' ? ask.blind : ask.q)}</label>
      <div class="tool-row"><input class="field" id="pp-answer" name="answer" inputmode="${this.onPaper ? 'numeric' : 'decimal'}" autocomplete="off" maxlength="12"><button type="submit" class="btn btn-primary btn-flat">Conferir</button><button type="button" class="btn btn-quiet" data-tell>Não sei</button></div></form>`;
  }

  endHtml() {
    // Veio da folha ver um passo e andou até o fim: a folha dela continua esperando.
    if (this.visit) return '<div class="tool-row"><button type="button" class="btn" data-back>Voltar</button><button type="button" class="btn btn-primary btn-flat" data-home>Voltar à minha folha</button></div>';
    const after = { ver: ['prever', 'Praticar com outros números'], prever: this.onPaper ? ['folha', 'Tentar sozinho, na folha'] : ['esconder', 'Tentar sozinho, de cabeça'], folha: ['esconder', 'Agora de cabeça'] }[this.mode];
    const score = this.asked ? `<p class="pp-score">Você acertou de primeira ${this.alone} de ${this.asked} passos.${this.mode === 'esconder' ? ` Compare ${this.onPaper ? 'a folha com a que você imaginou' : 'as linhas com as que você guardou'}.` : ''}</p>` : '';
    const bet = this.myBet?.value === undefined ? '' : `<p class="pp-bet">Você disse ${br(this.myBet.value)} e deu ${escapeHtml(this.sheet.result)}. ${describeGuess(this.myBet.value, this.real)}</p>`;
    const go = this.next();
    const again = this.mode === 'folha' ? '<button type="button" class="btn" data-random>Outra na folha</button>' : '';
    return `${bet}${score}<div class="tool-row">${
      after
        ? `<button type="button" class="btn btn-primary btn-flat" data-step-up="${after[0]}">${after[1]}</button>`
        : '<button type="button" class="btn btn-primary btn-flat" data-random>Outra de cabeça</button>'
    }${again}${this.ways.length > 1 ? '<button type="button" class="btn" data-compare>Comparar caminhos</button>' : ''}<a class="btn btn-quiet" href="${escapeHtml(go.href)}">${escapeHtml(go.label)}</a></div>`;
  }

  // ── ações
  onClick(e) {
    const op = e.target.closest('[data-op]');
    if (op) {
      // A operação que já está escolhida não faz nada: trocar os números é "Sortear outra".
      if (op.dataset.op === this.op) return;
      this.op = op.dataset.op;
      this.way = 'papel';
      return this.random();
    }
    const way = e.target.closest('[data-follow]');
    if (way) return this.follow(way.dataset.follow);
    const mode = e.target.closest('[data-mode]');
    if (mode) {
      const { mode: id } = mode.dataset;
      this.mode = id !== 'sozinho' ? id : this.onPaper ? 'folha' : 'esconder';
      this.restart();
      if (this.mode === 'folha') return this.toPage();
      return this.el.querySelector(`[data-mode="${id}"]`).focus({ preventScroll: true });
    }
    const alone = e.target.closest('[data-alone]');
    if (alone) {
      this.mode = alone.dataset.alone;
      this.fromPage = false;
      this.restart();
      if (this.mode === 'folha') return this.toPage();
      return this.el.querySelector(`[data-alone="${this.mode}"]`).focus({ preventScroll: true });
    }
    const cell = e.target.closest('[data-cell]');
    if (this.betting && (cell || e.target.closest('[data-pad]'))) return; // primeiro o palpite, depois a folha
    if (cell) return this.scratch.select(...cell.dataset.cell.split(',').map(Number));
    const pad = e.target.closest('[data-pad]');
    if (pad) return this.scratch.onPad(pad.dataset.pad);
    if (e.target.closest('[data-correct]')) return this.correct();
    if (e.target.closest('[data-clear]')) {
      this.scratch.clear();
      this.verdict = null;
      this.render();
      return this.focusAction();
    }
    if (e.target.closest('[data-restore]')) {
      this.scratch.restore();
      this.render();
      return this.focusAction();
    }
    if (e.target.closest('[data-see]')) {
      const { step } = this.verdict;
      this.mode = 'ver';
      this.restart();
      this.visit = true;
      return this.go(step);
    }
    if (e.target.closest('[data-home]')) {
      this.mode = 'folha';
      this.restart();
      return this.toPage();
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
    if (e.target.closest('[data-compare]')) {
      const title = this.el.querySelector('.pp-ways h3');
      title.focus({ preventScroll: true });
      return title.closest('.pp-ways').scrollIntoView({ block: 'nearest' });
    }
    if (e.target.closest('[data-nobet]')) return this.takeBet(null);
    if (e.target.closest('[data-back]')) return this.go(this.step - 1);
    if (e.target.closest('[data-next]')) return this.go(this.step + 1);
    if (e.target.closest('[data-tell]')) this.tell('');
  }

  /** Setas andam pela folha quando a pessoa está só vendo; nos outros jeitos elas entregariam a resposta. */
  onKey(e) {
    if (this.mode !== 'ver' || this.betting || !this.el.offsetParent || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (e.key === 'ArrowRight' && !this.finished) this.go(this.step + 1);
    else if (e.key === 'ArrowLeft' && this.step) this.go(this.step - 1);
    else return;
    e.preventDefault();
  }

  go(step, message = '') {
    if (step) this.seen.add(titleOf(this.sheet));
    this.step = step;
    this.tries = 0;
    this.message = message;
    if (this.finished && !this.visit) this.walk();
    this.render();
    if (this.finished && !this.visit) this.arrive();
    this.focusAction();
    // Fala, folha e figura só se explicam juntas: no começo da conta, a mesa inteira entra na tela.
    if (step === 1) this.el.querySelector('.pp-desk').scrollIntoView({ block: 'nearest' });
    // Folha mais alta que a tela: ao lado da fala, que fica parada, a folha acompanha o algarismo novo.
    else if (matchMedia('(min-width: 721px)').matches) this.el.querySelector('.pp-d.new')?.scrollIntoView({ block: 'nearest' });
  }

  /** Entrar na folha já deixa escrever: cursor no lugar e a mesa inteira à vista. */
  toPage() {
    this.focusAction();
    this.el.querySelector('.pp-desk').scrollIntoView({ block: 'nearest' });
  }

  /** Confere a folha escrita à mão. Certa, a conta acabou; errada, o cursor já fica no lugar do desvio. */
  correct() {
    this.seen.add(titleOf(this.sheet));
    const v = diagnose(this.sheet, this.scratch.page, this.scratch.cells);
    this.verdict = v;
    this.scratch.mark = null;
    if (v.state === 'right') {
      this.scratch.done = true;
      this.walk();
    } else if (v.at) this.scratch.point(v.at);
    // Erro reconhecido sem dúvida vai para o treino, uma vez por conta: conferir de novo não é errar de novo.
    const key = titleOf(this.sheet);
    if (v.skill && this.slip.key !== key) this.slip = { key, skill: v.skill, text: this.onSlip(v.skill) };
    if (v.skill && this.slip.skill === v.skill) v.kept = this.slip.text;
    this.render();
    if (this.finished) this.arrive();
    // No celular o Conferir fica embaixo e o parecer em cima; por último, o quadrado do desvio, que não pode ficar escondido.
    this.el.querySelector('.pp-talk').scrollIntoView({ block: 'nearest' });
    this.focusAction();
  }

  /** Marca que esta conta já foi feita por este caminho. */
  walk() {
    const key = titleOf(this.sheet);
    if (this.walked.key !== key) this.walked = { key, ways: new Set() };
    this.walked.ways.add(this.route.id);
  }

  arrive() {
    this.settleBet();
    this.render();
    this.onGoal(this.mode);
    if (this.walked.ways.size > 1) this.onGoal('caminhos');
  }

  check(text) {
    const { ask } = this.steps[this.step + 1];
    const given = readAnswer(text, { decimals: !this.onPaper });
    if (given === null) {
      this.message = 'Digite só o número.';
      this.render();
      return this.focusAction();
    }
    if (given === ask.answer) {
      this.asked++;
      if (!this.tries) this.alone++;
      // Acertou a última conta: o fecho vem junto, sem pedir mais um toque só para dizer "pronto".
      const last = this.steps.length - 1;
      return this.go(this.step + 2 === last && !this.steps[last].ask ? last : this.step + 1, 'Certo.');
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
    this.go(this.step + 1, `${prefix} Era ${br(this.steps[this.step + 1].ask.answer)}.`.trim());
  }

  focusAction() {
    if (this.betting) return this.el.querySelector('#pp-bet').focus({ preventScroll: true });
    if (this.mode === 'folha' && !this.finished) return this.scratch.focus();
    (this.el.querySelector('.pp-ask input') || this.el.querySelector('.pp-talk .btn-primary'))?.focus({ preventScroll: true });
  }
}
