// A ferramenta: o processo da pessoa, até três mudanças e a média de cada uma. Os campos são desenhados uma vez; a cada
// letra só se refazem os números, senão o cursor sairia do lugar.
import { escapeHtml } from '../../util.js';
import { toast } from '../../components/Toast.js';
import { currentDay } from '../../platform/studyDay.js';
import { MAX_CHANGES, MAX_STEPS, SHEET_KEY, SOURCES, backOf, daysOf, example, loadSheet, memo, removeStep, results, saveSheet } from '../sheet.js';

const one = (v) => v.toFixed(1).replace('.', ',');
const e = escapeHtml;
const field = (id, label, value, name, more = '') => `<label class="dk-f ${more}" for="${id}"><span>${label}</span><input id="${id}" class="field" type="text" ${name === 'days' || name === 'back' ? 'inputmode="decimal" maxlength="8"' : 'maxlength="60"'} data-name="${name}" value="${e(value)}" autocomplete="off"></label>`;
const pick = (id, label, name, options, value, more = '') => `<label class="dk-f ${more}" for="${id}"><span>${label}</span><select id="${id}" class="field" data-name="${name}">${options.map(([v, t]) => `<option value="${v}" ${String(v) === String(value) ? 'selected' : ''}>${e(t)}</option>`).join('')}</select></label>`;
const named = (s, k) => s.name.trim() || `Etapa ${k + 1}`;

export class Desk {
  constructor() {
    this.sheet = loadSheet();
    this.el = document.createElement('div');
    this.el.className = 'dk';
    this.el.addEventListener('input', (ev) => this.onInput(ev));
    this.el.addEventListener('change', (ev) => ev.target.tagName === 'SELECT' && this.onInput(ev));
    this.el.addEventListener('click', (ev) => this.onClick(ev));
    window.addEventListener('storage', (ev) => {
      // Outra aba mexeu: acompanha, a não ser que a pessoa esteja escrevendo aqui agora.
      if ((ev.key === SHEET_KEY || ev.key === null) && !this.el.contains(document.activeElement)) this.reload();
    });
    this.draw();
  }

  reload() {
    this.sheet = loadSheet();
    this.draw();
  }

  draw() {
    const { steps, changes } = this.sheet;
    const places = steps.map((s, k) => [s.id, named(s, k)]);
    this.el.innerHTML = `
      <div class="dk-score" data-score></div>
      <h3>O processo, hoje</h3>
      <p class="ev-note"><b>Dias</b>: úteis, cada vez que passa por ali, com a espera junto. De uma segunda à outra são 5, não 7. <b>Voltam</b>: de cada 100 vezes que alguém termina a etapa. Não sabe? Conte os últimos 20 pedidos.</p>
      <ol class="dk-list">${steps
        .map((s, k) => `<li data-step-id="${s.id}">
          ${field(`dk-n${s.id}`, `Etapa ${k + 1}`, s.name, 'name', 'wide')}${field(`dk-d${s.id}`, 'Dias', s.days, 'days', 'num')}${field(`dk-b${s.id}`, 'Voltam, de 100', s.back, 'back', 'num')}
          ${pick(`dk-t${s.id}`, 'Voltam para', 'to', [[0, k ? 'a anterior' : 'ela mesma'], ...places.slice(0, k + 1)], s.to, 'to')}${pick(`dk-s${s.id}`, 'De onde saiu', 'source', Object.entries(SOURCES), s.source)}
          ${steps.length > 1 ? `<button type="button" class="text-btn" data-remove-step="${s.id}" aria-label="Tirar a etapa ${e(named(s, k))}">Tirar</button>` : ''}
          <p class="dk-err" data-err></p></li>`)
        .join('')}</ol>
      <details class="dk-help"><summary>Só parte dos pedidos passa por uma etapa?</summary><p>Escreva a média de todos, contando zero para quem não passa. Se 30 de cada 100 passam e levam 4 dias, são 1,2. A volta também se conta sobre os 100.</p></details>
      ${steps.length < MAX_STEPS ? '<p><button type="button" class="btn btn-sm" data-add-step>Mais uma etapa</button></p>' : ''}
      <h3>O que mudaria</h3>
      <ol class="dk-list">${changes
        .map((c, k) => `<li data-change-id="${c.id}">
          ${field(`dk-w${c.id}`, `Mudança ${k + 1}`, c.what, 'what', 'wide')}${pick(`dk-e${c.id}`, 'Em que etapa', 'step', places, c.step)}
          ${field(`dk-cd${c.id}`, 'Dias, depois', c.days, 'days', 'num')}${field(`dk-cb${c.id}`, 'Voltam, depois', c.back, 'back', 'num')}
          ${field(`dk-c${c.id}`, 'Quanto custa', c.cost, 'cost')}${field(`dk-q${c.id}`, 'Quem faz', c.who, 'who')}
          <button type="button" class="text-btn" data-remove-change="${c.id}" aria-label="Tirar a mudança ${k + 1}">Tirar</button>
          <p class="dk-res" data-res></p></li>`)
        .join('')}</ol>
      ${changes.length < MAX_CHANGES ? '<p><button type="button" class="btn btn-sm" data-add-change>Mais uma mudança</button></p>' : ''}
      <p class="ws-privacy"><b>Tempos do processo, pode.</b> Nome de cliente, de colega e valor de proposta, não: escreva “cliente A” e “a proposta”. Fica só neste navegador e na cópia que você guardar.</p>
      <p class="dk-go"><button type="button" class="btn btn-primary btn-flat" data-copy>Copiar para a conversa</button><button type="button" class="text-btn" data-example>Voltar ao exemplo</button></p>
      <details class="dk-help"><summary>Ver o texto que vai ser copiado</summary><pre data-memo tabindex="0"></pre></details>`;
    this.paint();
  }

  /** Só os números, os avisos e o texto: os campos ficam como estão. */
  paint() {
    const { steps, changes } = this.sheet;
    const r = results(this.sheet);
    const cell = (label, mean, good) => `<p class="${good ? 'ok' : ''}"><b>${mean === null ? '–' : one(mean)}</b><span>${label}</span></p>`;
    this.el.querySelector('[data-score]').innerHTML = cell('dias, hoje', r.today, false) + changes.map((c, k) => cell(`mudança ${k + 1}`, r.changes[k].mean, r.today !== null && r.changes[k].mean !== null && r.changes[k].mean < r.today - 0.05)).join('');
    steps.forEach((s) => {
      const li = this.el.querySelector(`[data-step-id="${s.id}"]`);
      const bad = Number.isNaN(daysOf(s.days)) ? 'Escreva os dias, de 0 a 250. Meia hora é 0,06.' : Number.isNaN(backOf(s.back)) ? 'Escreva quantos voltam, de 0 a 100.' : '';
      const loop = !bad && r.loop && backOf(s.back) > 0 ? 'Do jeito que está, o pedido volta para sempre. Quantos, de cada 100, passam?' : '';
      li.querySelector('[data-err]').textContent = bad || loop;
      for (const [name, value] of [['days', daysOf(s.days)], ['back', backOf(s.back)]]) li.querySelector(`[data-name="${name}"]`).setAttribute('aria-invalid', String(Number.isNaN(value)));
      li.classList.toggle('noback', !(backOf(s.back) > 0)); // se ninguém volta, para onde não interessa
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
        const part = r.today > 0 ? Math.round((100 * Math.abs(gain)) / r.today) : 0;
        says = `Hoje: ${before.days.trim()} ${daysOf(before.days) === 1 ? 'dia' : 'dias'}, e ${before.back.trim()} voltam. O pedido inteiro ${Math.abs(gain) < 0.05 ? 'fica igual' : `${gain > 0 ? 'cai' : 'sobe'} ${part < 1 ? 'menos de 1' : part}%, para ${one(mean)} dias`}.`;
        if (even !== null) says += ` Isso supõe que se erra tanto quanto hoje. Se voltarem ${even} de cada 100, o ganho some.`;
      }
      this.el.querySelector(`[data-change-id="${c.id}"] [data-res]`).textContent = says;
    });
    this.el.querySelector('[data-memo]').textContent = memo(this.sheet, currentDay());
  }

  commit(redraw = false) {
    this.sheet.touched = true;
    if (!saveSheet(this.sheet) && !this.warned) {
      this.warned = true;
      toast('Este navegador não guardou a sua mesa', { type: 'warn', sub: 'Copie o texto antes de fechar a página.', timeout: 10000 });
    }
    if (redraw) this.draw();
    else this.paint();
  }

  onInput(ev) {
    const { name } = ev.target.dataset;
    if (!name) return;
    const li = ev.target.closest('li');
    const row = li.dataset.stepId ? this.sheet.steps.find((s) => s.id === Number(li.dataset.stepId)) : this.sheet.changes.find((c) => c.id === Number(li.dataset.changeId));
    row[name] = name === 'to' || name === 'step' ? Number(ev.target.value) : ev.target.value;
    // Trocar a etapa de uma mudança traz os números de hoje dela: comparar com os da outra não diria nada.
    if (name === 'step') {
      const now = this.sheet.steps.find((s) => s.id === row.step);
      Object.assign(row, { days: now.days, back: now.back });
      for (const key of ['days', 'back']) li.querySelector(`[data-name="${key}"]`).value = row[key];
    }
    this.commit();
    if (name === 'name') this.renamePlaces();
  }

  /** O nome novo aparece nas listas de escolha sem redesenhar a folha. */
  renamePlaces() {
    this.sheet.steps.forEach((s, k) => this.el.querySelectorAll(`[data-name="to"] option[value="${s.id}"], [data-name="step"] option[value="${s.id}"]`).forEach((o) => (o.textContent = named(s, k))));
  }

  onClick(ev) {
    const hit = (name) => ev.target.closest(`[data-${name}]`);
    const { steps, changes } = this.sheet;
    const nextId = (list) => Math.max(0, ...list.map((x) => x.id)) + 1;
    if (hit('add-step')) {
      const id = nextId(steps);
      steps.push({ id, name: '', days: '1', back: '0', to: 0, source: 'chutei' });
      this.commit(true);
      this.el.querySelector(`#dk-n${id}`).focus();
    } else if (hit('add-change')) {
      const id = nextId(changes);
      changes.push({ id, step: steps[0].id, days: steps[0].days, back: steps[0].back, what: '', cost: '', who: '' });
      this.commit(true);
      this.el.querySelector(`#dk-w${id}`).focus();
    } else if (hit('remove-step')) this.swap(removeStep(this.sheet, Number(hit('remove-step').dataset.removeStep)), 'Etapa tirada');
    else if (hit('remove-change')) this.swap({ sheet: { ...this.sheet, changes: changes.filter((c) => c.id !== Number(hit('remove-change').dataset.removeChange)) } }, 'Mudança tirada');
    else if (hit('example')) this.swap({ sheet: example() }, 'O exemplo voltou');
    else if (hit('copy')) this.copy();
  }

  /** Troca a folha inteira, e deixa voltar atrás: ela pode ter levado quinze minutos para ser escrita. */
  swap({ sheet, moved = [] }, title) {
    const before = JSON.parse(JSON.stringify(this.sheet));
    this.sheet = sheet;
    saveSheet(sheet);
    this.draw();
    this.el.querySelector('[data-example]').focus();
    toast(title, {
      sub: moved.length ? `A volta de ${moved.join(' e ')} mudou de destino. Confira.` : '',
      timeout: 9000,
      action: { label: 'Desfazer', run: () => { this.sheet = before; saveSheet(before); this.draw(); } },
    });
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
