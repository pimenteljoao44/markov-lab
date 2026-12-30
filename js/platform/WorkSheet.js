// A folha de uma entrega: um campo por seção, salvo sozinho, para sair como documento.
// É aqui que o estudo vira algo que a pessoa leva para uma reunião.
import { escapeHtml, showIfNew } from '../util.js';
import { saveFile } from './homeScreen.js';
import { setAside, overwritten } from './sync/others.js';
import { keptWhere, watchAccount, whenLeaving } from './sync/account.js';
import { onVersions, versionsHtml } from './sync/versions.js';
import { toast } from '../components/Toast.js';
import { TEMPLATES, docProgress, docMarkdown } from './templates.js';
import { WORK_KEY, loadWork, updateWork } from './work.js';
import { allItems } from './syllabus.js';
import { loadTrail, saveTrail, OTHERS_KEY } from './progress.js';
import { afterItem } from './session.js';
import { currentDay, studiedToday, watchTyping } from './studyDay.js';

export class WorkSheet {
  constructor(el, itemId) {
    this.el = el;
    this.id = itemId;
    this.found = Object.hasOwn(TEMPLATES, itemId) ? allItems().find((x) => x.item.id === itemId) : null;
    if (!this.found) {
      el.innerHTML = '<h2 class="rv-done">Não achei esse modelo</h2><p class="rv-lead">O endereço pode ter sido cortado. As entregas ficam na trilha.</p><p><a class="btn btn-primary btn-flat" href="index.html#trilha">Ver a trilha</a></p>';
      return;
    }
    this.fields = loadWork().docs[itemId] || {};
    this.edits = new Map(); // campos escritos aqui e ainda não gravados, com o que tinham antes
    this.timer = null;
    this.typed = watchTyping();
    this.render();
    el.addEventListener('input', (e) => {
      if (e.target.dataset.field) this.set(e.target.dataset.field, e.target.value);
    });
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-copy]')) this.copy();
      if (e.target.closest('[data-download]')) saveFile(`${itemId}.md`, this.markdown(), 'text/markdown');
      if (e.target.closest('[data-done]')) this.finish();
    });
    whenLeaving(() => {
      this.flush();
      return !this.edits.size;
    });
    window.addEventListener('storage', (e) => {
      if ([WORK_KEY, OTHERS_KEY, null].includes(e.key)) this.onOtherTab();
    });
    watchAccount(() => (el.querySelector('[data-kept]').textContent = keptWhere()));
    onVersions(el, {
      before: () => this.flush(),
      after: (what, path) => el.querySelector(`[data-field="${CSS.escape(path.split('/').pop())}"]`)?.focus(),
    });
  }

  render() {
    const { item, phase, module } = this.found;
    const template = TEMPLATES[this.id];
    this.el.innerHTML = `
      <p class="next-label">Entrega · Fase ${phase.num} · ${escapeHtml(module.title)}</p>
      <h2 class="rv-done">${escapeHtml(item.title)}</h2>
      <p class="rv-lead">${escapeHtml(template.when)}</p>
      <p class="ws-privacy"><b>Não escreva</b> nome de cliente, senha nem dado interno. Fica <span data-kept>${keptWhere()}</span>, e a cópia que você baixar pode circular.</p>
      ${template.fields
        .map(
          (f) => `<div class="ws-field"><label for="ws-${f.id}">${escapeHtml(f.title)}</label>
          <small id="ws-${f.id}-help">${escapeHtml(f.help)} <span class="ws-ex">Exemplo: ${escapeHtml(f.example)}</span></small>
          <textarea class="field area" id="ws-${f.id}" data-field="${f.id}" rows="2" maxlength="6000" aria-describedby="ws-${f.id}-help">${escapeHtml(this.fields[f.id] || '')}</textarea>
          <div data-others="${f.id}">${this.othersHtml(f.id)}</div></div>`
        )
        .join('')}
      <section class="ws-ready"><h3>Pronta quando</h3><ul>${template.ready.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul></section>
      <p class="ws-status" role="status" data-status></p>
      <div class="rv-grades single">
        <button type="button" class="btn btn-primary btn-flat" data-done>Marcar como feita e seguir</button>
        <button type="button" class="btn" data-copy>Copiar texto</button>
        <button type="button" class="btn btn-quiet" data-download>Baixar</button>
      </div>`;
    this.showStatus();
  }

  othersHtml(field) {
    return versionsHtml(`${WORK_KEY}/docs/${this.id}/${field}`);
  }

  showStatus() {
    const { done, total } = docProgress(this.id, this.fields);
    const text = done ? `${done} de ${total} campos preenchidos. Salvo aqui.` : `Nenhum dos ${total} campos preenchido ainda. Comece pelo que você já sabe.`;
    const el = this.el.querySelector('[data-status]');
    if (el.textContent !== text) el.textContent = text; // repetir o mesmo aviso faria o leitor de tela falar a cada letra
  }

  set(field, text) {
    this.typed(this.fields[field] || '', text);
    if (!this.edits.has(field)) this.edits.set(field, this.fields[field] || '');
    this.fields[field] = text;
    this.showStatus();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 400);
  }

  /** Grava só os campos escritos aqui. Se o navegador não deixar, a pessoa fica sabendo e ainda pode copiar o texto. */
  flush() {
    clearTimeout(this.timer);
    if (!this.edits.size) return;
    const ok = this.keepOthers() && updateWork((work) => {
      const doc = (work.docs[this.id] ||= {});
      for (const field of this.edits.keys()) doc[field] = this.fields[field];
    });
    if (ok) this.edits.clear();
    else if (!this.warned) {
      this.warned = true;
      toast('Não consegui guardar o que você escreveu', { type: 'warn', sub: 'O navegador bloqueou o armazenamento. Copie o texto antes de fechar a página.', timeout: 10000 });
    }
  }

  /** Outra aba escreveu no mesmo campo? O texto dela é guardado ao lado antes de o daqui entrar no lugar. */
  keepOthers() {
    try {
      setAside(overwritten(this.edits, loadWork().docs[this.id] || {}, this.fields, `${WORK_KEY}/docs/${this.id}`));
      return true;
    } catch {
      return false;
    }
  }

  onOtherTab() {
    const saved = loadWork().docs[this.id] || {};
    for (const area of this.el.querySelectorAll('[data-field]')) {
      const id = area.dataset.field;
      if (this.edits.has(id) || (saved[id] || '') === area.value) continue;
      const [from, to] = [area.selectionStart, area.selectionEnd];
      this.fields[id] = area.value = saved[id] || '';
      if (area === document.activeElement) area.setSelectionRange(from, to);
    }
    for (const box of this.el.querySelectorAll('[data-others]')) {
      showIfNew(box, this.othersHtml(box.dataset.others));
    }
    this.showStatus();
  }

  markdown() {
    return docMarkdown(this.id, this.found.item.title, this.fields, currentDay());
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(this.markdown());
      toast('Texto copiado', { type: 'ok', sub: 'Cole num e-mail ou num documento.' });
    } catch {
      toast('O navegador não deixou copiar', { type: 'warn', sub: 'Use “Baixar” para levar o texto num arquivo.' });
    }
  }

  /** "Feita" é decisão da pessoa, mas uma folha em branco não é entrega. */
  finish() {
    if (!docProgress(this.id, this.fields).done) {
      toast('A folha ainda está em branco', { sub: 'Preencha pelo menos um campo antes de marcar como feita.' });
      this.el.querySelector('[data-field]').focus();
      return;
    }
    this.flush();
    const trail = loadTrail();
    trail.checks.add(this.id);
    saveTrail(trail);
    studiedToday();
    location.href = afterItem(this.id).href;
  }
}
