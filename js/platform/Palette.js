// Janela de busca da trilha: Ctrl+K (ou "/") abre, setas escolhem, Enter leva até o item.
// Um termo já mostra a resposta ali mesmo: quem procura "norma" quer saber o que é, não ir até outra página.
// A busca em si é search.js; aqui só há tela e teclado.
import { escapeHtml } from '../util.js';
import { search, KIND_LABEL } from './search.js';

/** Fase, módulo, termo e experiência não são um tipo de item da trilha: usam a etiqueta neutra. */
const tagKind = (kind) => (['fase', 'modulo', 'termo', 'experiencia'].includes(kind) ? 'aula' : kind);

export class Palette {
  /** index: função que devolve o de buildIndex, chamada a cada abertura, porque o que a pessoa já fez muda o que se acha; onPick(go) é chamado com { type: 'item' | 'phase', id } ou { type: 'page', href } depois de a janela fechar. */
  constructor({ index, onPick, button }) {
    Object.assign(this, { makeIndex: index, onPick });
    this.results = [];
    this.active = 0;
    const dlg = document.createElement('dialog');
    dlg.className = 'studio palette';
    dlg.setAttribute('aria-label', 'Procurar na trilha');
    dlg.innerHTML = `
      <div class="pal-head">
        <input type="text" class="field" id="pal-input" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Procurar um assunto, um laboratório, um termo…" aria-label="Procurar na trilha">
        <button type="button" class="dlg-x" data-close aria-label="Fechar a busca">×</button>
      </div>
      <p class="pal-status" role="status" id="pal-status"></p>
      <ul class="pal-list" id="pal-list" role="listbox" aria-label="Resultados"></ul>`;
    document.body.appendChild(dlg);
    Object.assign(this, { dlg, input: dlg.querySelector('input'), list: dlg.querySelector('ul'), status: dlg.querySelector('#pal-status') });

    this.input.addEventListener('input', () => this.update());
    this.input.addEventListener('keydown', (e) => this.onKey(e));
    // Só fecha se o clique começou e terminou no fundo.
    let pressedOutside = false;
    dlg.addEventListener('mousedown', (e) => {
      pressedOutside = e.target === dlg;
    });
    dlg.addEventListener('click', (e) => {
      const option = e.target.closest('[data-index]');
      if (option) this.pick(Number(option.dataset.index));
      else if (e.target.closest('[data-close]') || (e.target === dlg && pressedOutside)) dlg.close();
      pressedOutside = false;
    });
    button?.addEventListener('click', (e) => {
      e.preventDefault(); // no menu ele é um link, para funcionar a partir das outras páginas
      this.open();
    });
    document.addEventListener('keydown', (e) => {
      const chord = (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k';
      const slash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest?.('input:not([type="file"]), textarea, select, [contenteditable]');
      if (!chord && !slash) return;
      if (document.querySelector('dialog[open]') && !this.dlg.open) return;
      e.preventDefault();
      this.open();
    });
  }

  open() {
    if (this.dlg.open) return;
    this.index = this.makeIndex();
    this.input.value = '';
    this.update();
    this.dlg.showModal();
    this.input.focus();
  }

  update() {
    this.results = search(this.index, this.input.value);
    this.active = 0;
    const typed = this.input.value.trim();
    this.list.innerHTML = this.results
      .map(
        (r, i) => `<li role="option" id="pal-opt-${i}" data-index="${i}" aria-selected="${i === 0}" class="${i === 0 ? 'active' : ''}">
          <span class="kind" data-kind="${tagKind(r.kind)}">${escapeHtml(KIND_LABEL[r.kind] || r.kind)}</span>
          <span class="pal-body"><b>${escapeHtml(r.title)}</b>${r.answer ? `<p>${escapeHtml(r.answer)}</p>` : ''}<small>${escapeHtml(r.where)}</small></span></li>`
      )
      .join('');
    this.status.textContent = !typed ? 'Digite para procurar na trilha.' : this.results.length ? `${this.results.length} ${this.results.length === 1 ? 'resultado' : 'resultados'}. Use as setas e Enter.` : `Nada encontrado para “${typed}”. Tente outra palavra: o assunto pode ainda não estar na trilha.`;
    this.input.setAttribute('aria-activedescendant', this.results.length ? 'pal-opt-0' : '');
  }

  move(step) {
    if (!this.results.length) return;
    this.active = (this.active + step + this.results.length) % this.results.length;
    this.list.querySelectorAll('[role="option"]').forEach((li, i) => {
      li.classList.toggle('active', i === this.active);
      li.setAttribute('aria-selected', String(i === this.active));
    });
    this.input.setAttribute('aria-activedescendant', `pal-opt-${this.active}`);
    this.list.querySelector(`#pal-opt-${this.active}`).scrollIntoView({ block: 'nearest' });
  }

  onKey(e) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      this.move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      this.move(-1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      this.pick(this.active);
    }
  }

  pick(i) {
    const result = this.results[i];
    if (!result) return;
    this.dlg.close();
    this.onPick(result.go);
  }
}
