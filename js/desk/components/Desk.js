// A ferramenta: o processo da pessoa, até três mudanças e a média de cada uma. Os campos são desenhados uma vez; a cada
// letra só se refazem os números, senão o cursor sairia do lugar.
import { keptWhere, watchAccount, whenLeaving } from '../../platform/sync/account.js';
import { deepClone, escapeHtml } from '../../util.js';
import { dismissActionToasts, toast } from '../../components/Toast.js';
import { currentDay } from '../../platform/studyDay.js';
import { MAX_CHANGES, MAX_STEPS, SAME, SHEET_KEY, SOURCES, backOf, daysOf, example, hasGuess, loadSheet, memo, named, newId, placeOf, putBack, removeStep, results, saveSheet, stuck, tooSmall } from '../sheet.js';

const one = (v) => v.toFixed(1).replace('.', ',');
const e = escapeHtml;
const field = (id, label, value, name, more = '') => `<label class="dk-f ${more}" for="${id}"><span>${label}</span><input id="${id}" class="field" type="text" ${name === 'days' || name === 'back' ? 'inputmode="decimal" maxlength="8"' : 'maxlength="60"'} data-name="${name}" value="${e(value)}" autocomplete="off"></label>`;
const pick = (id, label, name, options, value, more = '') => `<label class="dk-f ${more}" for="${id}"><span>${label}</span><select id="${id}" class="field" data-name="${name}">${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(value) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
const list = (names) => names.map((n) => `“${n}”`).join(' e ');
/** O que está gravado, como texto: serve só para saber se outra aba gravou depois de nós. */
const stored = () => {
  try {
    return localStorage.getItem(SHEET_KEY);
  } catch {
    return null;
  }
};

export class Desk {
  /** tooSoon e settle: os da folha, contra o segundo clique de um clique duplo (StorySheet.js). */
  constructor({ tooSoon, settle }) {
    Object.assign(this, { tooSoon, settle });
    this.load();
    this.el = document.createElement('div');
    this.el.className = 'dk';
    this.el.addEventListener('input', (ev) => this.onInput(ev));
    this.el.addEventListener('change', (ev) => ev.target.tagName === 'SELECT' && this.onInput(ev));
    this.el.addEventListener('click', (ev) => this.onClick(ev));
    // O segundo clique de um clique duplo não faz nada, e também não pode tirar o cursor do campo que o primeiro abriu.
    this.el.addEventListener('mousedown', (ev) => ev.detail > 1 && this.tooSoon(ev) && ev.preventDefault());
    // O que se digita é gravado a cada letra, então acompanhar a outra aba não perde nada daqui.
    window.addEventListener('storage', (ev) => (ev.key === SHEET_KEY || ev.key === null) && this.catchUp() && this.redraw());
    this.draw();
    whenLeaving(() => !this.unsaved); // cada letra já é gravada: aqui só se diz se o navegador recusou
    watchAccount(() => (this.el.querySelector('[data-kept]').textContent = keptWhere()));
  }

  load() {
    this.sheet = loadSheet();
    this.known = stored();
  }

  /**
   * Outra aba gravou depois de nós? Então a folha dela é a que vale, e o que se faz agora entra por cima. Vem antes de toda
   * gravação: gravar a folha inteira como estava aqui apagaria o que se escreveu lá. O aviso do navegador não basta, porque
   * uma aba parada pode não recebê-lo. Quando a última gravação falhou, o que está na tela só existe aqui: não se troca.
   */
  catchUp() {
    if (this.unsaved || stored() === this.known) return false;
    this.load();
    this.adopted = (this.adopted || 0) + 1;
    return true;
  }

  /**
   * Onde está o foco. Devolve quem o põe de volta depois de um redesenho, com o campo na mesma altura da janela, ou null se
   * ele não está na mesa. Se a linha não existe mais, avisa e fica na vizinha: digitar no vazio perderia o texto calado.
   */
  cursor() {
    const field = document.activeElement;
    if (!this.el.contains(field)) return null;
    const mark = [...field.attributes].find((a) => a.name.startsWith('data-'));
    const same = field.id ? `#${field.id}` : mark && `[${mark.name}="${mark.value}"]`;
    const [from, to] = field.tagName === 'INPUT' ? [field.selectionStart, field.selectionEnd] : [];
    const li = field.closest('li');
    const [kind, k] = li ? [li.dataset.stepId ? 'data-step-id' : 'data-change-id', [...li.parentNode.children].indexOf(li)] : [];
    const { top } = field.getBoundingClientRect();
    return () => {
      let again = same && this.el.querySelector(same);
      if (!again && li) toast('Outra aba tirou esta linha', { type: 'warn', sub: 'A mesa agora mostra o que está lá.' });
      if (!again) again = (li && [...this.el.querySelectorAll(`[${kind}]`)].slice(0, k + 1).at(-1)) || this.el.querySelector('[data-changes]');
      again.focus({ preventScroll: true });
      if (from !== undefined && again.tagName === 'INPUT') again.setSelectionRange(from, to);
      for (const box of [this.el.closest('.review-main'), document.scrollingElement]) if (box) box.scrollTop += again.getBoundingClientRect().top - top;
    };
  }

  redraw() {
    const back = this.cursor();
    this.draw();
    if (back) back();
  }

  draw() {
    const { steps, changes } = this.sheet;
    const places = steps.map((s, k) => [s.id, named(s, k)]);
    const opened = [...this.el.querySelectorAll('.dk-help')].map((d) => d.open);
    this.el.innerHTML = `
      <div class="dk-score" data-score></div>
      <h3>O processo, hoje</h3>
      <p class="ev-note"><b>Dias</b>: úteis, cada vez que passa por ali, com a espera junto. De uma segunda à outra são 5, não 7. <b>Voltam</b>: de cada 100 vezes que alguém termina a etapa. Não sabe? Conte os últimos 20 pedidos.</p>
      <ol class="dk-list">${steps
        .map((s, k) => `<li data-step-id="${s.id}" tabindex="-1">
          ${field(`dk-n${s.id}`, `Etapa ${k + 1}`, s.name, 'name', 'wide')}${field(`dk-d${s.id}`, 'Dias', s.days, 'days', 'num')}${field(`dk-b${s.id}`, 'Voltam, de 100', s.back, 'back', 'num')}
          ${pick(`dk-t${s.id}`, 'Voltam para', 'to', [[0, k ? 'a anterior' : 'ela mesma'], ...places.slice(0, k + 1)], s.to, 'to')}${pick(`dk-s${s.id}`, 'De onde saiu', 'source', Object.entries(SOURCES), s.source)}
          ${steps.length > 1 ? `<button type="button" class="text-btn" data-remove-step="${s.id}" aria-label="Tirar a etapa ${e(named(s, k))}">Tirar</button>` : ''}
          <p class="dk-err" data-err></p></li>`)
        .join('')}</ol>
      <details class="dk-help"><summary data-more="parte">Só parte dos pedidos passa por uma etapa?</summary><p>Escreva a média de todos, contando zero para quem não passa. Se 30 de cada 100 passam e levam 4 dias, são 1,2. A volta também se conta sobre os 100.</p></details>
      ${steps.length < MAX_STEPS ? '<p><button type="button" class="btn btn-sm" data-add-step>Mais uma etapa</button></p>' : ''}
      <h3 tabindex="-1" data-changes>O que mudaria</h3>
      <ol class="dk-list">${changes
        .map((c, k) => `<li data-change-id="${c.id}" tabindex="-1">
          ${field(`dk-w${c.id}`, `Mudança ${k + 1}`, c.what, 'what', 'wide')}${pick(`dk-e${c.id}`, 'Em que etapa', 'step', places, c.step)}
          ${field(`dk-cd${c.id}`, 'Dias, depois', c.days, 'days', 'num')}${field(`dk-cb${c.id}`, 'Voltam, depois', c.back, 'back', 'num')}
          ${field(`dk-c${c.id}`, 'Quanto custa', c.cost, 'cost')}${field(`dk-q${c.id}`, 'Quem faz', c.who, 'who')}
          <button type="button" class="text-btn" data-remove-change="${c.id}" aria-label="Tirar a mudança ${k + 1}">Tirar</button>
          <p class="dk-res" data-res></p></li>`)
        .join('')}</ol>
      ${changes.length < MAX_CHANGES ? '<p><button type="button" class="btn btn-sm" data-add-change>Mais uma mudança</button></p>' : ''}
      <p class="ws-privacy"><b>Tempos do processo, pode.</b> Nome de cliente, de colega e valor de proposta, não: escreva “cliente A” e “a proposta”. Fica <span data-kept>${keptWhere()}</span>, e na cópia que você guardar.</p>
      <p class="dk-go"><button type="button" class="btn btn-primary btn-flat" data-copy>Copiar para a conversa</button><button type="button" class="text-btn" data-example>Voltar ao exemplo</button></p>
      <details class="dk-help"><summary data-more="texto">Ver o texto que vai ser copiado</summary><pre data-memo tabindex="0"></pre></details>`;
    this.el.querySelectorAll('.dk-help').forEach((d, k) => (d.open = Boolean(opened[k])));
    this.paint();
  }

  /** Só os números, os avisos e o texto: os campos ficam como estão. */
  paint() {
    const { steps, changes } = this.sheet;
    const r = results(this.sheet);
    const caught = r.loop ? stuck(steps) : [];
    const guessed = hasGuess(this.sheet);
    const small = (mean) => tooSmall(r.today, mean, guessed);
    const cell = (label, mean, good) => `<p class="${good ? 'ok' : ''}"><b>${mean === null ? '–' : one(mean)}</b><span>${label}</span></p>`;
    this.el.querySelector('[data-score]').innerHTML = cell('dias, hoje', r.today, false) + changes.map((c, k) => cell(`mudança ${k + 1}`, r.changes[k].mean, r.today !== null && r.changes[k].mean !== null && r.changes[k].mean < r.today && !small(r.changes[k].mean))).join('');
    steps.forEach((s) => {
      const li = this.el.querySelector(`[data-step-id="${s.id}"]`);
      const bad = Number.isNaN(daysOf(s.days)) ? 'Escreva os dias, de 0 a 250. Meia hora é 0,06.' : Number.isNaN(backOf(s.back)) ? 'Escreva quantos voltam, de 0 a 100.' : '';
      const loop = !bad && caught.includes(s.id) ? 'Do jeito que está, o pedido volta para sempre. Quantos, de cada 100, passam?' : '';
      li.querySelector('[data-err]').textContent = bad || loop;
      for (const [name, value] of [['days', daysOf(s.days)], ['back', backOf(s.back)]]) li.querySelector(`[data-name="${name}"]`).setAttribute('aria-invalid', String(Number.isNaN(value)));
      // Se ninguém volta, nem hoje nem depois de uma mudança, para onde não interessa.
      li.classList.toggle('noback', !(backOf(s.back) > 0 || changes.some((c) => c.step === s.id && (backOf(c.back) > 0 || r.changes[changes.indexOf(c)].even !== null))));
    });
    changes.forEach((c, k) => {
      const { mean, even, loop } = r.changes[k];
      const i = steps.findIndex((s) => s.id === c.step);
      const before = steps[i];
      const gain = mean === null || r.today === null ? null : r.today - mean;
      let says = 'Escreva os dias e quantos voltam, depois da mudança.';
      if (loop) says = 'Com tantos voltando, o pedido não termina nunca.';
      else if (r.today === null) says = 'Falta acertar o processo de hoje, em cima.';
      else if (gain !== null) {
        const [back, now, place] = [backOf(c.back), backOf(before.back), placeOf(steps, i)];
        const part = Math.round((100 * Math.abs(gain)) / r.today);
        const moves = Math.abs(gain) < SAME || (!guessed && small(mean)) ? 'fica igual' : r.today < SAME ? `vai de ${one(r.today)} para ${one(mean)} dias` : `${gain > 0 ? 'cai' : 'sobe'} ${part < 1 ? 'menos de 1' : part}%, para ${one(mean)} dias`;
        says = `Hoje: ${before.days.trim()} ${daysOf(before.days) === 1 ? 'dia' : 'dias'}, e ${now > 0 ? `voltam ${before.back.trim()} de cada 100` : 'ninguém volta'}. O pedido inteiro ${moves}.`;
        if (guessed && small(mean) && Math.abs(gain) >= SAME) says += ' Mas há tempo chutado aí em cima, e menos de meio dia de diferença ainda não diz nada.';
        else if (even !== null) says += ` Isso supõe que se erra tanto quanto hoje. Se voltarem ${even} de cada 100 para ${place}, o ganho some.`;
        else if (back > 0 && !(now > 0)) says += ` A conta supõe que voltam para ${place}.${i ? ' Para trocar, use “Voltam para”, na etapa.' : ''}`;
      }
      this.el.querySelector(`[data-change-id="${c.id}"] [data-res]`).textContent = says;
    });
    this.el.querySelector('[data-memo]').textContent = memo(this.sheet, currentDay());
  }

  /** Todo salvamento passa por aqui: quem não tem onde guardar precisa saber antes de fechar a página. */
  persist() {
    const kept = saveSheet(this.sheet);
    this.known = stored();
    this.unsaved = !kept;
    if (kept || this.warned) return;
    this.warned = true;
    toast('Este navegador não guardou a sua mesa', { type: 'warn', sub: 'Copie o texto antes de fechar a página.', timeout: 10000 });
  }

  onInput(ev) {
    const { name } = ev.target.dataset;
    if (!name) return;
    const stale = this.catchUp();
    const li = ev.target.closest('li');
    const row = li.dataset.stepId ? this.sheet.steps.find((s) => s.id === Number(li.dataset.stepId)) : this.sheet.changes.find((c) => c.id === Number(li.dataset.changeId));
    if (!row) return this.redraw(); // outra aba tirou a linha: o redesenho avisa
    row[name] = name === 'to' || name === 'step' ? Number(ev.target.value) : ev.target.value;
    // Trocar a etapa de uma mudança traz os números de hoje dela: comparar com os da outra não diria nada.
    if (name === 'step') {
      const now = this.sheet.steps.find((s) => s.id === row.step);
      Object.assign(row, { days: now.days, back: now.back });
      for (const key of ['days', 'back']) li.querySelector(`[data-name="${key}"]`).value = row[key];
    }
    this.sheet.touched = true;
    this.persist();
    if (stale) this.redraw();
    else this.paint();
    if (name === 'name') this.renamePlaces();
  }

  /** O nome novo aparece nas listas de escolha sem redesenhar a folha. */
  renamePlaces() {
    this.sheet.steps.forEach((s, k) => this.el.querySelectorAll(`[data-name="to"] option[value="${s.id}"], [data-name="step"] option[value="${s.id}"]`).forEach((o) => (o.textContent = named(s, k))));
  }

  onClick(ev) {
    if (this.tooSoon(ev)) return;
    const hit = (name) => ev.target.closest(`[data-${name}]`);
    if (this.catchUp()) this.redraw();
    const { steps, changes } = this.sheet;
    if (hit('add-step') && steps.length < MAX_STEPS) this.add('steps', { name: '', days: '1', back: '0', to: 0, source: 'chutei' }, 'dk-n');
    else if (hit('add-change') && changes.length < MAX_CHANGES) this.add('changes', { step: steps[0].id, days: steps[0].days, back: steps[0].back, what: '', cost: '', who: '' }, 'dk-w');
    else if (hit('remove-step')) this.dropStep(Number(hit('remove-step').dataset.removeStep));
    else if (hit('remove-change')) this.dropChange(Number(hit('remove-change').dataset.removeChange));
    else if (hit('example')) this.toExample();
    else if (hit('copy')) this.copy();
  }

  add(where, row, field) {
    const id = newId(this.sheet[where]);
    this.sheet[where].push({ id, ...row });
    this.sheet.touched = true;
    this.persist();
    this.draw();
    this.settle();
    this.el.querySelector(`#${field}${id}`).focus();
  }

  dropStep(id) {
    const k = this.sheet.steps.findIndex((s) => s.id === id);
    if (k < 0) return; // outra aba já a tirou, e o redesenho avisou
    const { sheet, moved, lost } = removeStep(this.sheet, id);
    const sub = [lost.length && `${lost.length > 1 ? 'As mudanças' : 'A mudança'} ${list(lost)} ${lost.length > 1 ? 'eram nela, e saíram' : 'era nela, e saiu'} junto.`, moved.length && `A volta de ${list(moved)} mudou de destino. Confira.`].filter(Boolean).join(' ');
    this.swap(sheet, 'Etapa tirada', { sub, focus: `[data-step-id="${sheet.steps[Math.min(k, sheet.steps.length - 1)].id}"]` });
  }

  dropChange(id) {
    const k = this.sheet.changes.findIndex((c) => c.id === id);
    if (k < 0) return;
    const changes = this.sheet.changes.filter((c) => c.id !== id);
    this.swap({ ...this.sheet, changes }, 'Mudança tirada', { focus: changes.length ? `[data-change-id="${changes[Math.min(k, changes.length - 1)].id}"]` : '[data-changes]' });
  }

  toExample() {
    if (!this.sheet.touched && JSON.stringify(this.sheet) === JSON.stringify(example())) return toast('A mesa já está com o exemplo');
    this.swap(example(), 'O exemplo voltou', { focus: '[data-example]', whole: true });
  }

  /**
   * Troca a folha, e deixa voltar atrás: ela pode ter levado quinze minutos para ser escrita. O foco vai para uma linha ou um
   * título, onde um segundo Enter não faz nada. `whole`: desfazer devolve a folha inteira, e não só o que saiu.
   */
  swap(sheet, title, { sub = '', focus, whole = false }) {
    const [before, after] = [deepClone(this.sheet), deepClone(sheet)];
    const show = (next) => {
      this.sheet = next;
      this.persist();
      this.draw();
      this.settle();
    };
    dismissActionToasts();
    show(sheet);
    this.el.querySelector(focus)?.focus({ preventScroll: true });
    const { adopted } = this;
    const undo = () => {
      if (this.catchUp()) this.redraw();
      if (whole && this.adopted !== adopted) return toast('A mesa mudou em outra aba', { type: 'warn', sub: 'Desfazer aqui apagaria o que está lá.' });
      const next = whole ? before : putBack(this.sheet, before, after);
      if (next) {
        show(next);
        this.el.querySelector(focus)?.focus({ preventScroll: true });
      } else toast('Não coube de volta', { type: 'warn', sub: 'A mesa já está com o máximo de linhas. Tire uma e refaça à mão.' });
    };
    toast(title, { sub, timeout: 9000, action: { label: 'Desfazer', run: undo } });
  }

  async copy() {
    try {
      await navigator.clipboard.writeText(memo(this.sheet, currentDay()));
      toast('Texto copiado', { type: 'ok', sub: 'É um rascunho para conversar, e diz isso na primeira linha.' });
    } catch {
      this.el.querySelector('.dk-help:last-of-type').open = true;
      toast('O navegador não deixou copiar', { type: 'warn', sub: 'O texto está aberto no fim da mesa: selecione e copie.' });
    }
  }
}
