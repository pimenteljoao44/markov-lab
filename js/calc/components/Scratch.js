// A folha em branco: a conta vem armada e a pessoa escreve o resto, algarismo por algarismo, no teclado ou no toque.
// O cursor anda como a mão: para a esquerda ao somar, para a direita no quociente. Quem confere é diagnose.js.
import { escapeHtml } from '../../util.js';
import { titleOf } from '../strategies.js';
import { pageOf } from '../diagnose.js';

export class Scratch {
  constructor(el) {
    Object.assign(this, { el, title: '', cells: new Map(), page: null, at: null, mark: null, done: false });
  }

  /**
   * Abre a folha de uma conta. A mesma conta volta como estava: ir ver um passo, ou mudar de ideia sobre continuar depois
   * da vírgula, não pode custar o que se escreveu. Se ela já tinha sido concluída, volta em branco, para refazer.
   */
  open(sheet) {
    const title = titleOf(sheet);
    const again = title === this.title && !this.done && this.page.key === pageOf(sheet).key;
    Object.assign(this, { title, sheet });
    if (!again) {
      this.clear();
      this.old = null;
      return;
    }
    this.page = pageOf(sheet);
    for (const k of this.cells.keys()) if (!this.page.open(...k.split(',').map(Number))) this.cells.delete(k);
    if (!this.page.open(this.at.r, this.at.c)) this.at = { ...this.page.start };
    this.mark = null;
  }

  clear() {
    this.old = this.cells.size ? this.cells : null;
    this.page = pageOf(this.sheet);
    this.cells = new Map();
    this.at = { ...this.page.start };
    Object.assign(this, { mark: null, done: false, line: null, full: false });
  }

  /** Desfaz o "Limpar", enquanto nada novo foi escrito. */
  restore() {
    if (this.old) this.cells = this.old;
    this.old = null;
  }

  get empty() {
    return !this.cells.size;
  }

  /** O nome da linha, para quem ouve a página em vez de ver. */
  rowName(r, c) {
    const { op, answer, lines, key } = this.page;
    if (op === 'div') return r === answer && c > key ? 'quociente' : `rascunho, linha ${r}`;
    if (r === 0) return op === 'sub' ? 'emprestado' : 'vai um';
    return r === answer ? 'resultado' : `linha ${r - 2} de ${lines}`;
  }

  cellHtml(r, c) {
    const { page, cells, at, mark, done } = this;
    const x = cells.get(`${r},${c}`);
    const here = r === at.r && c === at.c;
    // O verde é de resultado certo: antes de conferir, o algarismo escrito tem a cor da tinta.
    const small = r === 0 && page.op !== 'div';
    const result = r === page.answer && (page.op !== 'div' || c > page.key);
    const off = mark?.r === r && mark?.c === c;
    const cls = ['pp-d', 'sc-cell', small ? 'carry' : result && done ? 'result' : 'work', off ? 'off' : '', here && !done ? 'here' : ''].join(' ');
    const place = page.op === 'div' ? `coluna ${c + 1}` : `${page.last - c + 1}ª casa da direita`;
    return `<span role="gridcell" class="${cls}" style="grid-area:${r + 1}/${c + 1}" data-cell="${r},${c}" tabindex="${here && !done ? 0 : -1}" aria-label="${this.rowName(r, c)}, ${place}: ${x?.ch ? escapeHtml(x.ch) : 'vazio'}${x?.comma ? ' e vírgula' : ''}${off ? ', aqui está o desvio' : ''}">${x ? escapeHtml(x.ch) : ''}${x?.comma ? '<i class="pp-comma">,</i>' : ''}</span>`;
  }

  html() {
    const { page } = this;
    const given = new Map(page.given.map((x) => [`${x.r},${x.c}`, x]));
    const rows = Array.from({ length: page.rows }, (_, r) => {
      const cols = Array.from({ length: page.cols }, (_, c) => {
        const x = given.get(`${r},${c}`);
        if (x) return `<span role="gridcell" class="pp-d ${x.kind}" style="grid-area:${r + 1}/${c + 1}">${x.ch}${x.comma ? '<i class="pp-comma">,</i>' : ''}</span>`;
        return page.open(r, c) ? this.cellHtml(r, c) : '';
      }).join('');
      return cols && `<div role="row" class="sc-row">${cols}</div>`;
    });
    const rules = page.rules.map((x) => `<i class="pp-rule" aria-hidden="true" style="grid-area:${x.r + 1}/${x.from + 1}/${x.r + 2}/${x.to + 2}"></i>`);
    if (page.op === 'div') rules.push(`<i class="pp-key" aria-hidden="true" style="grid-area:1/${page.key + 2}/3/${page.cols + 1}"></i>`);
    return `<div class="pp-sheet sc-sheet" role="grid" aria-label="Folha para escrever a conta ${escapeHtml(titleOf(this.sheet))}" style="--cols:${page.cols};--rows:${page.rows}">${rules.join('')}${rows.join('')}</div>`;
  }

  /** Teclado próprio no celular: o do aparelho cobriria a folha. Traz o Conferir, que de outro modo ficaria longe do dedo. */
  padHtml() {
    if (this.done) return '';
    const key = (k, label = k, name = '') => `<button type="button" class="btn" data-pad="${k}" ${name ? `aria-label="${name}"` : ''}>${label}</button>`;
    const side = [key('erase', '⌫', 'apagar'), key(',', ',', 'vírgula'), this.page.op === 'sub' ? key('−', '−', 'sinal de menos') : '<span></span>'];
    const rows = ['789', '456', '123'].map((row, i) => [...row].map((k) => key(k)).join('') + side[i]);
    return `<div class="sc-pad" role="group" aria-label="Teclado da folha">${rows.join('')}${key('0')}<button type="button" class="btn btn-primary btn-flat" data-correct>Conferir</button></div>`;
  }

  // ── escrever
  refresh(keys) {
    for (const k of new Set(keys)) {
      const old = this.el.querySelector(`[data-cell="${k}"]`);
      if (old) old.outerHTML = this.cellHtml(...k.split(',').map(Number));
    }
  }

  select(r, c, focus = true) {
    if (this.done || !this.page.open(r, c)) return false;
    const before = `${this.at.r},${this.at.c}`;
    this.at = { r, c };
    this.full = false;
    this.refresh([before, `${r},${c}`]);
    if (focus) this.focus();
    return true;
  }

  focus() {
    const cell = this.el.querySelector(`[data-cell="${this.at.r},${this.at.c}"]`);
    cell?.focus({ preventScroll: true });
    cell?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** Anda até o próximo quadrado em que se pode escrever, pulando os números da conta. */
  move(dr, dc) {
    let { r, c } = this.at;
    do {
      r += dr;
      c += dc;
      if (r < 0 || c < 0 || r >= this.page.rows || c >= this.page.cols) return false;
    } while (!this.page.open(r, c));
    return this.select(r, c);
  }

  write(ch) {
    if (this.done) return;
    const { page, at } = this;
    const key = `${at.r},${at.c}`;
    this.unmark();
    if (ch === ',') {
      // A mão vai para a esquerda: "5, 7, vírgula, 1" é 1,75, e a vírgula espera, no quadrado vazio, o algarismo que vem.
      // No quociente a mão vai para a direita, e a vírgula é do algarismo que se acabou de escrever.
      const mine = this.cells.has(key) || page.back ? key : `${at.r},${at.c - 1}`;
      const x = this.cells.get(mine);
      if (x?.ch) x.comma = !x.comma;
      else if (x) this.cells.delete(mine);
      else if (page.back && at.r > 0) this.cells.set(mine, { ch: '', comma: true });
      this.refresh([mine]);
      return this.focus();
    }
    // Chegou na borda: o algarismo seguinte não pode apagar o que se acabou de escrever.
    if (this.full) return this.focus();
    this.old = null;
    this.cells.set(key, { ch, comma: this.cells.get(key)?.comma || false });
    this.refresh([key]);
    // Anotou o "vai um": a mão volta para a coluna, embaixo do traço, na linha que está sendo escrita.
    if (page.back && at.r === 0) return this.select(this.line ?? page.start.r, at.c) || this.focus();
    this.line = at.r;
    if (this.move(0, page.back ? -1 : 1)) return;
    this.full = true;
    this.focus();
  }

  erase() {
    if (this.done) return;
    this.unmark();
    this.full = false;
    const key = `${this.at.r},${this.at.c}`;
    if (!this.cells.delete(key)) {
      const c = this.at.c + (this.page.back ? 1 : -1);
      if (this.page.open(this.at.r, c)) {
        this.cells.delete(`${this.at.r},${c}`);
        this.select(this.at.r, c);
      }
    }
    this.refresh([key, `${this.at.r},${this.at.c}`]);
    this.focus();
  }

  /** Mexeu na conta: a marca do desvio era da versão anterior. */
  unmark() {
    if (!this.mark) return;
    const { r, c } = this.mark;
    this.mark = null;
    this.refresh([`${r},${c}`]);
  }

  point(at) {
    const c = Math.min(at.c, this.page.cols - 1);
    this.mark = { r: at.r, c };
    if (this.page.open(at.r, c)) this.at = { r: at.r, c };
  }

  /** Devolve true se a tecla era da folha. */
  onKey(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const arrow = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key];
    if (arrow) this.move(...arrow);
    else if (/^\d$/.test(e.key)) this.write(e.key);
    else if (e.key === ',' || e.key === '.') this.write(',');
    else if (e.key === '-' && this.page.op === 'sub') this.write('−');
    else if (e.key === 'Backspace' || e.key === 'Delete') this.erase();
    else return false;
    return true;
  }

  onPad(key) {
    if (key === 'erase') this.erase();
    else this.write(key);
  }
}
