// Página da trilha: as fases, o que fazer em cada módulo e quanto já foi feito.
// A lista é desenhada uma vez; marcar um item atualiza só os números, para não tirar o foco de quem está escrevendo.
import { escapeHtml, keepFocus, showIfNew } from '../util.js';
import { saveFile, apart, inAppleBrowser } from './homeScreen.js';
import { allItems, allPhases, KINDS } from './syllabus.js';
import { LABS } from './labs.js';
import { envelopesDone, envelopesStarted } from '../envelopes/progress.js';
import {
  loadTrail, saveTrail, itemProgress, labProgress, labEssential, phaseProgress, overallProgress, nextStep,
  exportAll, importAll, rollback, notesMarkdown, syncReview, trailText, isProgressKey, MIN_EXPLAIN, TRAIL_KEY, TRAIL_UI_KEY,
} from './progress.js';
import { setAside, overwritten } from './sync/others.js';
import { accountState, keptWhere, watchAccount, whenLeaving } from './sync/account.js';
import { keepArrived, keepReplaced, onVersions, versionsHtml } from './sync/versions.js';
import { todaySteps, studyLink } from './session.js';
import { TERMS } from './cards.js';
import { RUBRICS } from './rubrics.js';
import { tutorPrompt } from './tutor.js';
import { TEMPLATES, docProgress } from './templates.js';
import { loadWork, updateWork, isChecked, WORK_KEY } from './work.js';
import { dueCards, nextDueDay, reviewedOn, daysBetween, loadLog, streak, weekStart, addDays, whenText, WEEK_GOAL } from './review.js';
import { currentDay, studiedToday, onNewDay, watchTyping } from './studyDay.js';
import { toast } from '../components/Toast.js';

const percent = (fraction) => `${Math.round(fraction * 100)}%`;
const WEEKDAY_LETTER = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
const WEEKDAY_NAME = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const phaseColors = (phase) => `--c:var(--ph${phase.num});--c-ink:var(--ph${phase.num}-ink)`;

/**
 * Preferências de exibição, guardadas à parte do progresso (e fora da cópia de segurança):
 * quais fases a pessoa abriu ou fechou à mão, e quando ela guardou a última cópia neste computador.
 * Sem escolha, só a fase do próximo passo abre.
 */
function loadUi() {
  try {
    const saved = JSON.parse(localStorage.getItem(TRAIL_UI_KEY)) || {};
    const open = {};
    for (const phase of allPhases()) if (typeof saved.open?.[phase.id] === 'boolean') open[phase.id] = saved.open[phase.id];
    return { open, backupAt: Number.isFinite(saved.backupAt) ? saved.backupAt : 0 };
  } catch {
    return { open: {}, backupAt: 0 };
  }
}

function saveUi(ui) {
  try {
    localStorage.setItem(TRAIL_UI_KEY, JSON.stringify(ui));
  } catch {
    /* armazenamento indisponível: a escolha vale até fechar a página */
  }
}

/** O que mudou nesta aba e ainda não foi gravado: marcações { item: ligado? } e explicações { item: como estava antes }. */
const noEdits = () => ({ checks: new Map(), notes: new Map() });

export class Trail {
  constructor(listEl, sideEl, toolsEl, sessionEl) {
    Object.assign(this, { listEl, sideEl, toolsEl, sessionEl });
    this.trail = loadTrail();
    this.ui = loadUi();
    this.choices = this.ui.open;
    this.saveTimer = null;
    this.work = loadWork();
    this.rubricsOpen = new Set(); // listas de autocorreção abertas agora
    this.typed = watchTyping();
    this.edits = noEdits();
    this.workEdits = []; // mudanças na autocorreção que o navegador recusou gravar, para tentar de novo
    this.refused = false; // a última gravação da trilha foi recusada?
    this.render();
    listEl.addEventListener('change', (e) => {
      if (e.target.matches('[data-check]')) this.setCheck(e.target.dataset.check, e.target.checked);
      if (e.target.matches('[data-point]')) this.setPoint(e.target.closest('[data-item]').dataset.item, e.target.dataset.point, e.target.checked);
    });
    listEl.addEventListener('input', (e) => {
      if (e.target.matches('[data-note]')) this.setNote(e.target.dataset.note, e.target.value);
    });
    listEl.addEventListener('click', (e) => {
      const toggle = e.target.closest('[data-toggle]');
      if (toggle) this.setOpen(toggle.dataset.toggle, !this.open[toggle.dataset.toggle]);
      const tutor = e.target.closest('[data-tutor]');
      if (tutor) return this.copyTutor(tutor.dataset.tutor);
      const see = e.target.closest('[data-tutor-see]');
      if (see) return this.showTutor(see.dataset.tutorSee); // o próprio navegador abre e fecha
      const rubric = e.target.closest('[data-rubric-toggle]');
      if (rubric) this.toggleRubric(rubric.dataset.rubricToggle);
    });
    toolsEl?.addEventListener('click', (e) => {
      if (e.target.closest('[data-all]')) this.setAllOpen(!this.allOpen());
    });
    sideEl.addEventListener('click', (e) => this.onSideClick(e));
    sessionEl.addEventListener('click', (e) => this.onSideClick(e));
    sideEl.addEventListener('change', (e) => {
      if (e.target.matches('[data-import]')) this.importFile(e.target);
    });
    // Voltar de um laboratório ou mexer em outra aba: os números precisam acompanhar.
    window.addEventListener('pageshow', (e) => {
      if (e.persisted) this.reload();
    });
    window.addEventListener('storage', (e) => isProgressKey(e.key) && this.reload());
    whenLeaving(() => {
      this.flush();
      return !(this.edits.checks.size || this.edits.notes.size || this.workEdits.length);
    });
    onVersions(listEl, {
      before: () => this.flush(),
      after: (what, path) => this.listEl.querySelector(`[data-note="${CSS.escape(path.split('/').pop())}"]`)?.focus(),
    });
    onNewDay(() => this.refresh());
    watchAccount(() => this.refresh()); // as frases que dizem onde o texto fica mudam com a conta
  }

  /**
   * O foco está em algo da trilha? Refazer a lista o tiraria dali: o que se digitasse em seguida se perderia, e quem usa
   * teclado ou leitor de tela voltaria ao começo da página por causa de algo que chegou de outro aparelho.
   */
  inUse() {
    return this.listEl.contains(document.activeElement);
  }

  reload() {
    this.flush();
    // O que o navegador recusou gravar só existe aqui: reler sem pôr isso por cima apagaria da tela o que a pessoa escreveu.
    this.trail = this.merged();
    this.work = this.mergedWork();
    const { backupAt } = this.ui;
    this.ui = loadUi();
    if (this.refused) this.ui.backupAt = Math.max(backupAt, this.ui.backupAt);
    this.choices = this.ui.open;
    if (this.inUse()) this.fill();
    else this.render();
  }

  othersHtml(id) {
    return versionsHtml(`${TRAIL_KEY}/notes/${id}`);
  }

  /**
   * Atualiza a lista sem refazê-la. O campo com o cursor também mostra o que chegou: escondê-lo faria a próxima tecla apagar
   * o que a pessoa nem viu. O que ela já estava digitando foi gravado antes, em `reload`.
   */
  fill() {
    for (const area of this.listEl.querySelectorAll('[data-note]')) {
      const text = this.trail.notes[area.dataset.note] || '';
      if (area.value === text) continue;
      const [from, to] = [area.selectionStart, area.selectionEnd];
      area.value = text;
      if (area === document.activeElement) area.setSelectionRange(from, to);
    }
    for (const box of this.listEl.querySelectorAll('[data-others]')) {
      showIfNew(box, this.othersHtml(box.dataset.others));
    }
    for (const box of this.listEl.querySelectorAll('[data-check]')) box.checked = this.trail.checks.has(box.dataset.check);
    this.refresh();
    // O quadro aberto existe para a pessoa conferir o que vai copiar: não pode mostrar um texto e o botão levar outro.
    for (const box of this.listEl.querySelectorAll('[data-tutor-box][open]')) this.showTutor(box.dataset.tutorBox);
    for (const module of allPhases().flatMap((phase) => phase.modules)) {
      const old = module.start && this.listEl.querySelector(`[data-module="${module.id}"] .mod-start`);
      const next = old && document.createRange().createContextualFragment(this.startHtml(module.start)).firstChild;
      if (old && old.textContent !== next.textContent) old.replaceWith(next);
    }
  }

  // ── desenho
  render() {
    // Quarenta e tantos itens abertos de uma vez escondem o que importa: só a fase em andamento abre sozinha.
    // A conta é feita ao desenhar, não a cada item marcado, para a fase não fechar debaixo de quem a concluiu.
    const current = nextStep(this.trail)?.phase.id;
    this.open = Object.fromEntries(allPhases().map((phase) => [phase.id, this.choices[phase.id] ?? phase.id === current]));
    this.listEl.innerHTML = allPhases().map((phase) => this.phaseHtml(phase)).join('');
    this.syncTools();
    this.refresh();
  }

  phaseHtml(phase) {
    const open = this.open[phase.id];
    return `<li class="phase ${open ? '' : 'closed'}" data-phase="${phase.id}" style="${phaseColors(phase)}">
      <header class="ph-head">
        <span class="ph-num" aria-hidden="true">${phase.num}</span>
        <div class="ph-title">
          <h3><button type="button" class="ph-toggle" data-toggle="${phase.id}" aria-expanded="${open}" aria-controls="body-${phase.id}"><span class="chev" aria-hidden="true"></span><span class="sr">Fase ${phase.num}: </span>${escapeHtml(phase.title)}</button></h3>
          <p>${escapeHtml(phase.goal)}</p>
        </div>
        <div class="ph-prog"><div class="ch-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso da fase ${phase.num}"><div class="ch-fill"></div></div><span data-phase-count></span></div>
      </header>
      <p class="ph-deliver"><b>Ao final:</b> ${escapeHtml(phase.deliverable)}</p>
      <div class="modules" id="body-${phase.id}" ${open ? '' : 'hidden'}>${phase.modules.map((m) => this.moduleHtml(m)).join('')}</div>
    </li>`;
  }

  moduleHtml(module) {
    return `<article class="module" data-module="${module.id}">
      <h4>${escapeHtml(module.title)}</h4>
      <p class="problem"><b>O problema</b>${escapeHtml(module.problem)}</p>
      ${module.start ? this.startHtml(module.start) : ''}
      <p class="use"><b>No trabalho, serve para</b> ${escapeHtml(module.use)}</p>
      <ul class="items">${module.items.map((item) => this.itemHtml(item)).join('')}</ul>
    </article>`;
  }

  /** O convite para responder ao problema antes de estudar: "tente responder antes" precisa de um lugar para tentar. */
  startHtml({ href, about }) {
    const done = envelopesDone();
    return `<p class="mod-start"><a class="btn btn-sm" href="${escapeHtml(href)}">${done ? 'Abrir de novo' : 'Tentar responder agora'}</a><small>${escapeHtml(about)}${done ? ' Você já abriu.' : ''}</small></p>`;
  }

  itemHtml(item) {
    const kind = `<span class="kind" data-kind="${item.kind}">${KINDS[item.kind]}</span>`;
    const open = `<li class="item" data-item="${item.id}" data-kind="${item.kind}">${kind}<div class="it-body">`;
    if (item.kind === 'lab') {
      const lab = LABS[item.lab];
      const action = lab.href
        ? `<a class="btn btn-sm btn-marker" href="${lab.href}" data-open>Abrir</a>`
        : '<span class="planned">em construção</span>';
      return `${open}<b>${escapeHtml(lab.title)}</b><small>${escapeHtml(lab.blurb)}</small>${lab.href ? '<small class="it-count" data-lab-count></small>' : ''}</div>${action}</li>`;
    }
    if (item.kind === 'explica') {
      const id = `note-${item.id}`;
      return `${open}<label for="${id}"><b>${escapeHtml(item.title)}</b></label>
        <textarea id="${id}" class="field area" rows="3" maxlength="4000" data-note="${item.id}" placeholder="Com as suas palavras, sem consultar.">${escapeHtml(this.trail.notes[item.id] || '')}</textarea>
        <div data-others="${item.id}">${this.othersHtml(item.id)}</div>
        <small class="it-count" data-note-count></small>${RUBRICS[item.id] ? '<div class="rb-box" data-rubric></div>' : ''}</div></li>`;
    }
    const id = `check-${item.id}`;
    const title = item.href
      ? `<a href="${escapeHtml(item.href)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a>`
      : `<b>${escapeHtml(item.title)}</b>`;
    return `${open}${title}${item.note ? `<small>${escapeHtml(item.note)}</small>` : ''}
      ${item.about ? `<small class="it-about"><b>${escapeHtml(item.about.time)}.</b> ${escapeHtml(item.about.lang)}</small>` : ''}
      ${TEMPLATES[item.id] ? `<p class="it-model"><a class="btn btn-sm" href="entrega.html#${item.id}">Abrir modelo</a><small class="it-count" data-doc-count></small></p>` : ''}</div>
      <label class="it-check" for="${id}"><input type="checkbox" id="${id}" data-check="${item.id}" ${this.trail.checks.has(item.id) ? 'checked' : ''}><span>${item.kind === 'entrega' || item.kind === 'pratica' ? 'Feito' : 'Visto'}</span></label></li>`;
  }

  /** Atualiza números, barras e a ficha lateral sem redesenhar a lista. */
  refresh() {
    for (const phase of allPhases()) {
      const el = this.phaseEl(phase.id);
      const p = phaseProgress(phase, this.trail);
      el.querySelector('.ch-fill').style.width = percent(p.fraction);
      el.querySelector('.ch-progress').setAttribute('aria-valuenow', Math.round(p.fraction * 100));
      el.querySelector('[data-phase-count]').textContent = percent(p.fraction);
      el.classList.toggle('complete', p.total > 0 && p.fraction === 1);
      for (const module of phase.modules) {
        for (const item of module.items) this.refreshItem(item);
      }
    }
    const next = nextStep(this.trail);
    this.markNext(next);
    this.renderSession();
    this.renderSide(next);
  }

  refreshItem(item) {
    const el = this.itemEl(item.id);
    el.classList.toggle('done', itemProgress(item, this.trail) === 1);
    if (item.kind === 'lab' && LABS[item.lab].href) {
      const { done, total } = labProgress(item.lab);
      const basic = labEssential(item.lab);
      // Só fala do essencial quando ele é menor que o todo: é o que diz que já dá para seguir.
      const enough = basic.total === total || done === total ? '' : basic.done === basic.total ? ' · essencial feito, dá para seguir' : ` · essencial: ${basic.done} de ${basic.total}`;
      el.querySelector('[data-lab-count]').textContent = `${done} de ${total} ${LABS[item.lab].counts}${enough}`;
    }
    if (item.kind === 'explica') {
      const length = (this.trail.notes[item.id] || '').trim().length;
      const lost = length > 0 && this.refused && this.edits.notes.has(item.id);
      el.querySelector('[data-note-count]').textContent = lost
        ? 'Ainda não está guardado: o navegador recusou. Use “Guardar cópia” antes de fechar.'
        : length >= MIN_EXPLAIN ? `Guardado aqui.${this.checkedText(item.id)}` : length ? `Mais ${MIN_EXPLAIN - length} caracteres para contar como explicado.` : `Pelo menos ${MIN_EXPLAIN} caracteres. Fica guardado ${keptWhere()}.`;
      if (RUBRICS[item.id]) this.renderRubric(item.id, el.querySelector('[data-rubric]'), length >= MIN_EXPLAIN);
    }
    if (TEMPLATES[item.id]) {
      const { done, total } = docProgress(item.id, this.work.docs[item.id]);
      el.querySelector('[data-doc-count]').textContent = done ? `${done} de ${total} campos preenchidos` : '';
    }
  }

  // ── autocorreção
  /** Quantos pontos da lista a pessoa achou na própria resposta. Ponto que saiu da lista não conta. */
  pointsOf(id) {
    return RUBRICS[id].filter((p) => this.work.rubric[id]?.includes(p.id)).length;
  }

  checkedText(id) {
    return RUBRICS[id] && isChecked(this.work, id) ? ` Conferida: ${this.pointsOf(id)} de ${RUBRICS[id].length} pontos.` : '';
  }

  /** A lista só aparece depois de a pessoa escrever e pedir: antes disso ela seria cola. */
  renderRubric(id, box, written) {
    const open = written && this.rubricsOpen.has(id);
    const marked = this.work.rubric[id] || [];
    const state = `${written}|${open}|${marked.join()}|${isChecked(this.work, id)}`;
    if (box.dataset.state === state) return; // redesenhar a cada letra tiraria o foco e fecharia o que está aberto
    box.dataset.state = state;
    const points = RUBRICS[id];
    const n = this.pointsOf(id);
    const button = `<button type="button" class="btn btn-sm" data-rubric-toggle="${id}" aria-expanded="${open}">${open ? 'Fechar a lista' : isChecked(this.work, id) ? 'Conferir de novo' : 'Conferir minha resposta'}</button>`;
    const list = points
      .map((p) => {
        const on = marked.includes(p.id);
        const card = TERMS.find((c) => c.id === p.card);
        const study = studyLink(card);
        return `<li><label><input type="checkbox" data-point="${p.id}" ${on ? 'checked' : ''}><span>${escapeHtml(p.text)}</span></label>
          ${on ? '' : `<details><summary>Rever este ponto</summary><p><b>${escapeHtml(card.q)}</b></p><p>${escapeHtml(card.a)}</p><a href="${escapeHtml(study.href)}">Estudar isto</a></details>`}</li>`;
      })
      .join('');
    const verdict = n === points.length ? 'Todos os pontos estão aí. Esta você já sabe explicar.' : `${n} de ${points.length} pontos. Acrescente na resposta o que faltou, com as suas palavras.`;
    keepFocus(box, () => {
      box.innerHTML = !written
        ? ''
        : open
          ? `<fieldset class="rb"><legend>O que uma boa resposta traz</legend><p class="rb-tip">Marque só o que está <b>escrito</b> aí em cima, não o que você sabe e deixou de fora.</p><ul>${list}</ul><p class="rb-sum" role="status">${verdict}</p>${n < points.length ? this.tutorHtml(id) : ''}${button}</fieldset>`
          : button;
    });
  }

  /** Só com a lista já aberta: antes disso, os pontos no texto copiado seriam cola. */
  tutorHtml(id) {
    return `<div class="rb-tutor"><p><b>Ficou um ponto difícil?</b> Um assistente de IA pode perguntar até você achar. <button type="button" class="text-btn" data-tutor="${id}">Copiar pedido para um assistente</button></p>
      <p class="rb-tip">Esta página não envia nada: ela só copia. Quando você colar, o texto vai para a empresa do assistente, que pode guardá-lo. Antes, tire nome de cliente, de colega, da empresa e valores de verdade. Em conta do trabalho, use só o assistente que a empresa liberou.</p>
      <details data-tutor-box="${id}"><summary data-tutor-see="${id}">Ver o que vai ser copiado</summary><pre tabindex="0"></pre></details></div>`;
  }

  tutorText(id) {
    return tutorPrompt(allItems().find((x) => x.item.id === id).item, this.trail.notes[id] || '');
  }

  /** O texto é montado na hora: a pessoa pode ter mudado a resposta depois de abrir a lista. */
  showTutor(id, open = false) {
    const box = this.listEl.querySelector(`[data-tutor-box="${id}"]`);
    box.querySelector('pre').textContent = this.tutorText(id);
    if (open) box.open = true;
  }

  async copyTutor(id) {
    try {
      await navigator.clipboard.writeText(this.tutorText(id));
      toast('Pedido copiado', { type: 'ok', sub: 'Cole numa conversa nova. O assistente também erra: na dúvida, valem a lista e o cartão do ponto.' });
    } catch {
      this.showTutor(id, true);
      toast('O navegador não deixou copiar', { type: 'warn', sub: 'O texto está aberto logo abaixo: selecione e copie.' });
    }
  }

  toggleRubric(id) {
    if (this.rubricsOpen.has(id)) this.rubricsOpen.delete(id);
    else {
      this.rubricsOpen.add(id);
      this.saveWork((work) => (work.rubric[id] ||= []));
    }
    this.refresh();
  }

  setPoint(id, point, on) {
    this.saveWork((work) => {
      const marked = new Set(work.rubric[id]);
      marked[on ? 'add' : 'delete'](point);
      work.rubric[id] = [...marked];
    });
    studiedToday();
    this.refresh();
  }

  /** Grava, junto com o que foi recusado antes, e fica com o que está salvo agora; sem armazenamento, vale até fechar a página. */
  saveWork(change) {
    this.workEdits.push(change);
    if (updateWork((work) => this.workEdits.forEach((edit) => edit(work)))) this.workEdits = [];
    else this.warnStorage();
    this.work = this.mergedWork();
  }

  mergedWork() {
    const work = loadWork();
    this.workEdits.forEach((edit) => edit(work));
    return work;
  }

  /** Marca na lista o item do próximo passo, para ele ser achado sem ler tudo de novo. */
  markNext(next) {
    const old = this.listEl.querySelector('.item.next');
    old?.classList.remove('next');
    old?.removeAttribute('aria-current');
    if (!next) return;
    const el = this.itemEl(next.item.id);
    el.classList.add('next');
    el.setAttribute('aria-current', 'step');
  }

  renderSide(next) {
    const total = overallProgress(this.trail);
    const index = allPhases().map((phase) => {
      const p = phaseProgress(phase, this.trail);
      const done = p.total > 0 && p.fraction === 1;
      return `<li><button type="button" class="idx-row ${done ? 'done' : ''} ${next?.phase.id === phase.id ? 'current' : ''}" data-phase-go="${phase.id}" style="${phaseColors(phase)}">
        <span class="idx-num" aria-hidden="true">${done ? '✓' : phase.num}</span>
        <span class="idx-title"><span class="sr">Fase ${phase.num}: </span>${escapeHtml(phase.title)}</span>
        <span class="idx-pct">${percent(p.fraction)}</span></button></li>`;
    }).join('');
    const html = `
      <section class="card">
        <div class="card-head"><h2>Onde você está</h2><span class="total-pct">${percent(total.fraction)}</span></div>
        <div class="ch-progress wide" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(total.fraction * 100)}" aria-label="Progresso da trilha"><div class="ch-fill" style="width:${percent(total.fraction)}"></div></div>
        ${this.explainedHtml()}
        <ol class="idx" aria-label="Ir para uma fase">${index}</ol>
      </section>
      <section class="card" data-backup>
        <div class="card-head"><h2 tabindex="-1">Seu progresso é seu</h2></div>
        <p class="card-sub">${
          accountState() === 'in'
            ? 'O caderno está neste aparelho e na sua conta. Ela não é cópia de segurança: de vez em quando, guarde uma num arquivo.'
            : accountState() !== 'out'
            ? `O caderno está ${keptWhere()}. <a href="conta.html">Ir para a conta</a>`
            : apart()
            ? 'Tudo fica guardado só aqui, no caderno que abre pelo ícone. Guarde uma cópia de vez em quando: apagar o ícone pode apagar o caderno junto.'
            : 'Tudo fica guardado só neste navegador. Guarde uma cópia de vez em quando: limpar os dados do navegador apaga o caderno.'
        }</p>
        ${this.backupHtml()}
        <div class="tool-row">
          <button type="button" class="btn btn-sm" data-export>Guardar cópia</button>
          <label class="btn btn-sm btn-quiet file-btn">Abrir cópia<input type="file" class="sr" accept="application/json,.json" data-import></label>
        </div>
        ${this.homeScreenHtml()}
        <p class="card-sub notes-sub">O que você escreveu em cada “Explique” também sai como um documento só, para ler ou imprimir.</p>
        <div class="tool-row"><button type="button" class="btn btn-sm" data-notes>Baixar minhas explicações</button></div>
      </section>`;
    keepFocus(this.sideEl, () => {
      this.sideEl.innerHTML = html;
    });
  }

  /**
   * A sessão de hoje: no máximo três passos, um só com botão cheio. É a resposta para "o que eu faço agora?";
   * a trilha embaixo é o mapa, para quem quer escolher outro caminho.
   */
  renderSession() {
    const today = currentDay();
    const { deck, review } = syncReview(this.trail, today);
    const { due, fresh } = dueCards(deck, review, today);
    const cards = due.length + fresh.length;
    const days = loadLog();
    const steps = todaySteps(localStorage, this.trail);
    const now = steps.find((step) => step.now);
    const newcomer = !days.length && overallProgress(this.trail).done === 0;
    // O treino volta todo dia: a trilha acaba quando não há mais próximo passo, mesmo com o aquecimento por fazer.
    const finished = !steps.some((step) => step.item);
    const title = finished ? 'Trilha concluída' : newcomer ? 'Comece por aqui' : 'Sua sessão de hoje';
    let note = '';
    if (finished) note = `Você escreveu ${this.explained().written} explicações. São elas que mostram o que você sabe: baixe, releia e leve para o próximo problema do trabalho.`;
    else if (newcomer) note = 'Um pouco por dia, em duas frentes. Raciocínio: conta e lógica, do papel até a cabeça. Profissão: da matemática ao agente em produção, para quem trabalha com sistemas e quer chegar a arquiteto, gestor ou cientista de IA.';
    else if (days.includes(today) && !cards) note = 'Você já estudou hoje. Pode parar aqui sem culpa ou seguir com o próximo passo.';
    let revision = '';
    if (!deck.length) revision = 'Os cartões de revisão aparecem quando você marca um item, escreve a explicação ou faz um desafio de um módulo.';
    else if (!cards) {
      const next = nextDueDay(deck, review, today);
      const when = next ? `A próxima revisão é ${whenText(daysBetween(today, next))}.` : '';
      revision = reviewedOn(review, today) ? when : `Nada para revisar hoje. ${when}`;
    }
    // A pessoa pode ter aberto ou fechado a explicação do método: redesenhar não pode desfazer a escolha dela.
    const how = this.sessionEl.querySelector('.ss-how')?.open ?? newcomer;
    const html = `
      <div>
        <h2 id="session-title">${title}</h2>
        ${note ? `<p class="ss-note">${note}</p>` : ''}
        <ol class="ss-steps">${steps.map((step, i) => this.stepHtml(step, i, now)).join('')}</ol>
        ${finished ? `<div class="tool-row"><button type="button" class="btn ${now ? '' : 'btn-primary btn-flat'}" data-notes>Baixar minhas explicações</button></div>` : ''}
        ${revision ? `<p class="rv-line">${revision}</p>` : ''}
        ${newcomer && accountState() === 'out' ? `<p class="rv-line">Já tem caderno em outro aparelho? <a class="text-btn" href="conta.html">Entrar na conta</a>${apart() ? ' ou <button type="button" class="text-btn" data-bring>abrir uma cópia</button>' : ''}</p>` : ''}
      </div>
      <div class="ss-side" data-today>
        ${this.weekHtml(days, today)}
        <details class="ss-how" ${how ? 'open' : ''}><summary>Como estudar aqui</summary>
          <ol class="method">
            <li><b>Comece pelo problema.</b> Tente responder antes de estudar.</li>
            <li><b>Assista e leia o mínimo.</b> O bastante para saber o nome das coisas.</li>
            <li><b>Mexa até conseguir prever.</b> Errou a previsão: achou o que estudar.</li>
            <li><b>Explique por escrito, sem consultar.</b> Onde travar, o entendimento também travou.</li>
          </ol>
        </details>
      </div>`;
    keepFocus(this.sessionEl, () => {
      this.sessionEl.innerHTML = html;
    });
  }

  stepHtml(step, i, now) {
    const kind = step.id === 'next' ? `<span class="kind" data-kind="${step.item.kind}">${KINDS[step.item.kind]}</span> ` : '';
    const attrs = { review: 'data-review', warm: 'data-warm' }[step.id] || 'data-next-open';
    const label = step.now ? 'Começar' : 'Ir direto';
    const look = step.now ? 'btn btn-primary btn-flat' : 'text-btn';
    const name = `${label}: ${escapeHtml(step.title)}`;
    // Laboratório e revisão têm página própria; o resto é nesta mesma página, mais abaixo.
    const action = step.done
      ? ''
      : step.item && step.href.startsWith('index.html#item=')
        ? `<button type="button" class="${look}" data-goto="${step.item.id}" aria-label="${name}">${label}</button>`
        : `<a class="${look}" href="${step.href}" ${attrs} aria-label="${name}">${label}</a>`;
    return `<li class="${step.done ? 'done' : ''} ${step.now ? 'now' : ''}" data-step="${step.id}" ${step === now ? 'aria-current="step"' : ''}>
      <span class="ss-num" aria-hidden="true">${step.done ? '✓' : i + 1}</span>
      <div><span class="next-title">${kind}${escapeHtml(step.title)}${step.done ? '<span class="sr"> (feito)</span>' : ''}</span><small>${escapeHtml(step.detail)}</small></div>
      ${action}</li>`;
  }

  /** A semana de estudo: quantos dias, a sequência e um quadrinho por dia. */
  weekHtml(days, today) {
    const start = weekStart(today);
    const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
    const studied = week.filter((d) => days.includes(d)).length;
    const run = streak(days, today);
    const dots = week
      .map((d, i) => {
        const on = days.includes(d);
        return `<li class="${on ? 'on' : ''} ${d === today ? 'now' : ''}"><span aria-hidden="true">${WEEKDAY_LETTER[i]}</span>${on ? '<i aria-hidden="true">✓</i>' : ''}<span class="sr">${WEEKDAY_NAME[i]}${d === today ? ' (hoje)' : ''}: ${on ? 'estudou' : 'sem estudo'}</span></li>`;
      })
      .join('');
    return `<div><p class="today-week"><b>${studied}</b> de ${WEEK_GOAL} dias de estudo nesta semana${run > 1 ? `, em sequência há ${run} dias` : ''}.${studied >= WEEK_GOAL ? ' Meta da semana cumprida.' : ''}</p>
      <ol class="week" aria-label="Dias de estudo desta semana">${dots}</ol></div>`;
  }

  /** Escrever e conferir são coisas diferentes: a barra de progresso mostra a primeira, esta linha mostra as duas. */
  explained() {
    const ids = Object.keys(this.trail.notes).filter((id) => this.trail.notes[id].trim().length >= MIN_EXPLAIN);
    const listed = ids.filter((id) => RUBRICS[id]);
    return { written: ids.length, listed: listed.length, checked: listed.filter((id) => isChecked(this.work, id)).length };
  }

  explainedHtml() {
    const { written, listed, checked } = this.explained();
    if (!written) return '';
    const todo = listed - checked;
    return `<p class="card-sub wrote">${written} ${written === 1 ? 'explicação escrita' : 'explicações escritas'}${listed ? (todo ? `, ${todo} para conferir` : ', nada para conferir') : ''}.</p>`;
  }

  /** Diz quando foi a última cópia e cutuca, sem exagero, quando já há trabalho a perder. */
  backupHtml() {
    const { backupAt } = this.ui;
    const touched = overallProgress(this.trail).done > 0 || Object.values(this.trail.notes).some((t) => t.trim()) || envelopesStarted();
    let text = 'Nada para guardar ainda.';
    let warn = false;
    if (!backupAt && touched) {
      text = 'Você ainda não guardou uma cópia.';
      warn = accountState() !== 'in'; // com a conta, o caderno já está em mais de um lugar
    } else if (backupAt) {
      const days = Math.max(0, Math.floor((Date.now() - backupAt) / 86400000));
      text = `Última cópia guardada ${days === 0 ? 'hoje' : days === 1 ? 'ontem' : `há ${days} dias`}.`;
      warn = days >= 14 && touched && accountState() !== 'in';
    }
    return `<p class="backup-note ${warn ? 'warn' : ''}" role="status">${text}${warn ? ' Vale guardar agora.' : ''}</p>`;
  }

  /**
   * Só nos aparelhos da Apple. No navegador do iPhone e do iPad, o caderno corre o risco de ser limpo e precisa dizer como
   * mudar para o ícone; aberto pelo ícone, o progresso começa vazio e precisa dizer de onde trazê-lo.
   */
  homeScreenHtml() {
    const joined = accountState() !== 'out';
    if (apart()) return joined ? '' : '<p class="card-sub notes-sub"><b>Já estudava em outro lugar?</b> O caderno do ícone não enxerga o que está no navegador nem em outro aparelho. <a href="conta.html">Entre na conta</a> nos dois, e eles viram um só. Sem conta, guarde uma cópia lá e toque em “Abrir cópia” aqui: ela substitui o que já estiver aqui, e os dois não se somam.</p>';
    if (!inAppleBrowser()) return '';
    // Aberta ou fechada, a lista fica como a pessoa deixou quando a ficha é redesenhada.
    const open = this.sideEl.querySelector('.home-how')?.open;
    return `<p class="card-sub notes-sub"><b>No iPhone e no iPad</b>, depois de 7 dias sem você usar o caderno, o navegador pode apagar o que está guardado aqui. O caderno que abre pelo ícone da Tela de Início não passa por essa limpeza.</p>
      <details class="ss-how home-how" ${open ? 'open' : ''}><summary>Pôr o caderno na Tela de Início</summary>
        <ol class="method">
          ${joined ? '' : '<li><b>Leve o que já fez.</b> Se já há progresso aqui, toque em “Guardar cópia” e salve o arquivo. Ou entre na conta, e pule este passo.</li>'}
          <li><b>Crie o ícone.</b> No Safari, toque em Compartilhar (às vezes dentro do botão “…”) e em “Adicionar à Tela de Início”. Se aparecer “Abrir como App da Web”, deixe ligado.</li>
          ${
            joined
              ? '<li><b>Abra pelo ícone e entre de novo.</b> Ele começa vazio: toque em Entrar e use o mesmo e-mail.</li><li><b>Estude por onde quiser.</b> O que você fizer em um aparece no outro.</li>'
              : '<li><b>Abra pelo ícone.</b> Ele começa vazio. Se você guardou uma cópia, volte a esta ficha e toque em “Abrir cópia”. Se não, é só começar.</li><li><b>Estude sempre por ele.</b> O que você fizer aqui no navegador não aparece lá.</li>'
          }
        </ol>
      </details>`;
  }

  phaseEl(id) {
    return this.listEl.querySelector(`[data-phase="${id}"]`);
  }

  itemEl(id) {
    return this.listEl.querySelector(`[data-item="${id}"]`);
  }

  // ── abrir e fechar fases
  /** `remember` guarda a escolha para a próxima visita; ir até um item abre a fase só por agora. */
  setOpen(id, on, remember = true) {
    this.open[id] = on;
    const el = this.phaseEl(id);
    el.classList.toggle('closed', !on);
    el.querySelector('.modules').hidden = !on;
    el.querySelector('[data-toggle]').setAttribute('aria-expanded', String(on));
    if (remember) {
      this.choices[id] = on;
      saveUi(this.ui);
    }
    this.syncTools();
  }

  allOpen() {
    return allPhases().every((phase) => this.open[phase.id]);
  }

  setAllOpen(on) {
    for (const phase of allPhases()) this.setOpen(phase.id, on);
  }

  syncTools() {
    const button = this.toolsEl?.querySelector('[data-all]');
    if (button) button.textContent = this.allOpen() ? 'Recolher todas as fases' : 'Abrir todas as fases';
  }

  // ── mudanças
  completedPhases() {
    return allPhases().filter((phase) => {
      const p = phaseProgress(phase, this.trail);
      return p.total > 0 && p.fraction === 1;
    }).map((phase) => phase.id);
  }

  /** Fechar uma fase é o marco da trilha: avisa na hora em que acontece. */
  celebrate(before) {
    const phase = allPhases().find((p) => !before.includes(p.id) && this.completedPhases().includes(p.id));
    if (phase) toast(`Fase ${phase.num} concluída`, { type: 'ok', sub: `Você chegou ao combinado: ${phase.deliverable}`, timeout: 7000 });
  }

  setCheck(id, on) {
    const before = this.completedPhases();
    if (on) {
      this.trail.checks.add(id);
      studiedToday();
    } else this.trail.checks.delete(id);
    this.edits.checks.set(id, on);
    this.persist();
    this.refresh();
    this.celebrate(before);
  }

  setNote(id, text) {
    const before = this.completedPhases();
    this.typed(this.trail.notes[id] || '', text);
    if (!this.edits.notes.has(id)) this.edits.notes.set(id, this.trail.notes[id] || '');
    this.trail.notes[id] = text;
    this.refresh();
    // Quem tira um nome da resposta com o texto do pedido aberto precisa ver que ele saiu de lá também.
    if (this.listEl.querySelector(`[data-tutor-box="${id}"]`)?.open) this.showTutor(id);
    this.celebrate(before);
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 400);
  }

  /** Fechar a página logo depois de escrever não pode perder o texto. */
  flush() {
    if (this.saveTimer === null) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.persist();
  }

  /** O que está gravado agora com as mudanças daqui por cima, em vez da memória inteira: outra aba pode ter mudado o resto. */
  merged() {
    const latest = loadTrail();
    for (const [id, on] of this.edits.checks) latest.checks[on ? 'add' : 'delete'](id);
    for (const id of this.edits.notes.keys()) latest.notes[id] = this.trail.notes[id];
    return latest;
  }

  /** Outra aba escreveu no mesmo campo? O texto dela é guardado ao lado antes de o daqui entrar no lugar. */
  keepOthers() {
    try {
      setAside(overwritten(this.edits.notes, loadTrail().notes, this.trail.notes, `${TRAIL_KEY}/notes`));
      return true;
    } catch {
      return false;
    }
  }

  /** Quando o navegador não deixa guardar (janela anônima, dados desligados), a pessoa precisa saber antes de perder. */
  persist() {
    const refused = !this.keepOthers() || !saveTrail(this.merged());
    if (refused) this.warnStorage();
    else {
      this.edits = noEdits();
      this.warnedStorage = false; // voltou a gravar: se recusar de novo, é notícia de novo
    }
    if (refused === this.refused) return;
    this.refused = refused;
    this.refresh(); // embaixo do texto está escrito se ele ficou guardado
  }

  warnStorage() {
    if (this.warnedStorage) return;
    this.warnedStorage = true;
    toast('Não consegui guardar o seu progresso', {
      type: 'warn',
      sub: 'O navegador bloqueou o armazenamento (janela anônima ou dados desligados). Guarde uma cópia antes de fechar a página.',
      timeout: 10000,
    });
  }

  // ── navegação
  scrollTo(el) {
    el.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' });
  }

  goToItem(id) {
    const el = this.itemEl(id);
    this.setOpen(el.closest('[data-phase]').dataset.phase, true, false);
    this.scrollTo(el);
    (el.querySelector('[data-open], textarea, a, input') || el).focus({ preventScroll: true });
    el.classList.add('spot');
    setTimeout(() => el.classList.remove('spot'), 1800);
  }

  goToPhase(id) {
    this.setOpen(id, true, false);
    const el = this.phaseEl(id);
    el.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    el.querySelector('[data-toggle]').focus({ preventScroll: true });
  }

  goToBackup() {
    const el = this.sideEl.querySelector('[data-backup]');
    el.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' });
    el.querySelector('h2').focus({ preventScroll: true });
  }

  onSideClick(e) {
    const go = e.target.closest('[data-goto]');
    if (go) return this.goToItem(go.dataset.goto);
    const phase = e.target.closest('[data-phase-go]');
    if (phase) return this.goToPhase(phase.dataset.phaseGo);
    if (e.target.closest('[data-bring]')) return this.goToBackup();
    if (e.target.closest('[data-export]')) return this.exportFile();
    if (e.target.closest('[data-notes]')) return this.exportNotes();
  }

  // ── cópias
  exportFile() {
    this.flush();
    const copy = exportAll();
    // Se o navegador recusou a gravação, o que acabou de ser feito só existe na memória, e a cópia é a última chance dele.
    if (this.edits.checks.size || this.edits.notes.size) copy.data[TRAIL_KEY] = trailText(this.merged());
    if (this.workEdits.length) copy.data[WORK_KEY] = JSON.stringify(this.mergedWork());
    saveFile('caderno-de-ia.json', JSON.stringify(copy, null, 2), 'application/json', (where) => {
      this.ui.backupAt = Date.now();
      saveUi(this.ui);
      this.refresh();
      toast('Cópia guardada', { type: 'ok', sub: `caderno-de-ia.json, ${where}.` });
    });
  }

  exportNotes() {
    const text = notesMarkdown(this.trail);
    if (!text) {
      toast('Ainda não há explicações escritas', { sub: 'Cada módulo termina com um “Explique”. O que você escrever lá aparece aqui.' });
      return;
    }
    saveFile('minhas-explicacoes.md', text, 'text/markdown', (where) => toast('Explicações baixadas', { type: 'ok', sub: `minhas-explicacoes.md, ${where}.` }));
  }

  /** `held` é o que ainda não estava gravado quando a cópia foi aberta: volta para a memória e tenta gravar outra vez. */
  undoImport(before, held, copy) {
    clearTimeout(this.saveTimer);
    this.saveTimer = null;
    const now = exportAll().data;
    rollback(before);
    // Com a conta, algo de outro aparelho pode ter chegado depois de abrir a cópia. Voltar não o apaga: fica ao lado.
    if (accountState() !== 'out') keepArrived(now, before.data, copy.data);
    Object.assign(this, held);
    if (this.edits.checks.size || this.edits.notes.size) this.persist();
    if (this.workEdits.length) this.saveWork(() => {});
    this.reload();
    toast('Voltei ao que era antes', { type: 'ok', sub: 'O progresso está como antes de abrir a cópia.' });
  }

  async importFile(input) {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    try {
      const copy = JSON.parse(await file.text());
      this.flush(); // o que estava por salvar entra na cópia que permite voltar atrás
      const before = exportAll();
      const held = { trail: this.trail, edits: this.edits, workEdits: this.workEdits };
      importAll(copy);
      let aside = 0;
      try {
        if (accountState() !== 'out') aside = keepReplaced(before.data);
      } catch {
        rollback(before); // trocar o caderno sem conseguir guardar o que saiu seria perdê-lo em todos os aparelhos
        throw new Error('O navegador está sem espaço para guardar ao lado o que sairia. Nada foi mudado.');
      }
      this.edits = noEdits(); // o que estava pendente era do caderno que saiu: não pode entrar no que chegou
      this.workEdits = [];
      this.refused = false;
      this.reload();
      // Abrir o arquivo errado apagaria semanas de estudo: o aviso fica mais tempo e deixa voltar.
      toast('Cópia aberta', {
        type: 'ok',
        sub: accountState() === 'out'
          ? 'O que veio no arquivo substituiu o que estava aqui. Se você tinha feito aqui algo que não está nele, toque em Desfazer.'
          : `O que veio no arquivo vale também na conta e nos outros aparelhos. ${aside ? `${aside} ${aside === 1 ? 'texto que saiu espera' : 'textos que saíram esperam'} em Outras versões, na tela da conta.` : 'Nenhum texto saiu.'}`,
        timeout: 20000,
        action: { label: 'Desfazer', run: () => this.undoImport(before, held, copy) },
      });
    } catch (e) {
      toast('Não foi possível abrir a cópia', { type: 'warn', sub: e instanceof SyntaxError ? 'Este arquivo não é um JSON válido.' : e.message });
    }
  }
}
