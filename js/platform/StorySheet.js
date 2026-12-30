// A folha de uma história em partes. Cada parte é uma conversa que cresce para baixo: a aposta continua à vista quando o
// resultado chega, porque a lição é a distância entre os dois. Aqui estão as abas, o foco, a rolagem e o clique; o que cada
// parte diz vem de quem estende (`draw`, `end`).
import { SKIPPED } from './storyState.js';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Depois que a folha muda, quanto tempo um clique ainda pode ser o resto do anterior. */
const SETTLE = 600;

export const block = (id, html, cls = '') => `<section class="ev-step ${cls}" data-block="${id}" tabindex="-1">${html}</section>`;
export const go = (label, main = true) => `<button type="button" class="btn ${main ? 'btn-primary' : ''}" data-advance>${label}</button>`;

/** Uma pergunta de um toque. Depois de respondida, mostra a escolha e o retorno, sem deixar trocar. */
export function ask(s, id, question, options, { skip = false } = {}) {
  const chosen = s.bets[id];
  const open = chosen === undefined;
  const list = options
    .map((o, k) => {
      const state = open ? '' : k === chosen ? 'chosen' : o.right ? 'right' : 'other';
      const tag = open ? '' : k === chosen ? '<span class="sr"> (sua resposta)</span>' : o.right ? '<span class="sr"> (a resposta)</span>' : '';
      return `<button type="button" class="${state}" data-answer="${id}" data-choice="${k}" ${open ? '' : 'disabled'}>${o.label}${tag}</button>`;
    })
    .join('');
  return `<fieldset class="ev-ask"><legend>${question}</legend><div class="quiz-opts">${list}</div>
    ${open && skip ? `<button type="button" class="text-btn" data-answer="${id}" data-choice="${SKIPPED}">Só me mostre</button>` : ''}</fieldset>`;
}
export const reply = (options, k) => (k === SKIPPED || k === undefined ? '' : `<p class="ev-reply">${options[k].reply}</p>`);

export class StorySheet {
  /**
   * story: o que storyState devolve; noun e done: como a parte se chama e como se diz que ela acabou ("Envelope", "aberto").
   * onDone é chamado ao fim de cada parte.
   *
   * Quem estende escreve:
   *   draw(i, s, step) → os blocos da parte i até o passo em que a pessoa está;
   *   end(i) → o que vem depois da parte terminada;
   *   fresh() → os campos novos de um recomeço;
   *   drawn({ block, stepped }) → o que desenhar ou ligar depois que o texto está na tela.
   */
  constructor(el, store, { story, noun, done, onDone }) {
    Object.assign(this, { el, store, story, noun, doneWord: done, onDone });
    el.addEventListener('click', (e) => this.onClick(e));
    // Ao trocar de parte a página volta ao alto, e o resto de um toque duplo cairia no menu do site.
    document.addEventListener('click', (e) => !el.contains(e.target) && this.tooSoon(e) && (e.preventDefault(), e.stopPropagation()), true);
    store.subscribe((s, t) => this.render(s, t));
  }

  fresh() {
    return {};
  }

  drawn() {}

  /** O que está embaixo do ponteiro acabou de mudar. */
  settle() {
    this.steppedAt = performance.now();
  }

  /**
   * A folha rola a cada passo, e o segundo clique de um clique duplo cairia numa resposta que a pessoa nem leu.
   * Teclado (detail 0) não tem esse problema: o foco só muda quando ela quer. As abas do topo não respondem a nada.
   * Quem trata cliques próprios pergunta isto antes de tudo.
   */
  tooSoon(e) {
    return e.detail > 0 && performance.now() - this.steppedAt < SETTLE && !e.target.closest('.ev-tabs');
  }

  onClick(e) {
    if (this.tooSoon(e)) return;
    const { advance, answer, canOpen, restart } = this.story;
    const s = this.store.get();
    const before = s.done.length;
    const step = (fn) => {
      this.store.update(fn, 'step');
      if (this.store.get().done.length > before) this.onDone();
    };
    const bet = e.target.closest('[data-answer]');
    if (bet) return step((st) => answer(st, bet.dataset.answer, Number(bet.dataset.choice)));
    if (e.target.closest('[data-advance]')) return step(advance);
    const tab = e.target.closest('[data-part]');
    if (tab && canOpen(s, Number(tab.dataset.part))) return this.store.update((st) => (st.at = Number(tab.dataset.part)), 'part');
    if (e.target.closest('[data-restart]')) this.store.update((st) => restart(st, this.fresh()), 'part');
  }

  /** O que as abas do alto dizem: o que já foi feito e o que já abre. */
  paintTabs(s) {
    const { parts, last, canOpen } = this.story;
    this.el.querySelectorAll('.ev-tabs button').forEach((b, k) => {
      const over = s.steps[k] === last[k];
      b.disabled = !canOpen(s, k);
      b.textContent = over ? '✓' : k + 1;
      b.setAttribute('aria-label', `${this.noun} ${k + 1} de ${parts.length}${over ? `, ${this.doneWord}` : ''}`);
    });
  }

  render(s, tags) {
    const { parts, last } = this.story;
    const stepped = tags.has('step');
    const [i, step] = [s.at, s.steps[s.at]];
    const finished = step === last[i];
    const tabs = parts.map((_, k) => `<button type="button" data-part="${k}" ${k === i ? 'aria-current="step"' : ''}></button>`).join('');
    this.el.innerHTML = `<div class="rv-top"><span class="rv-count">${this.noun} ${i + 1} de ${parts.length}</span><div class="ev-tabs" role="group" aria-label="${this.noun}s">${tabs}</div></div>${this.draw(i, s, step).join('')}${finished ? this.end(i) : ''}`;
    this.paintTabs(s);
    const blocks = [...this.el.querySelectorAll('[data-block]')];
    // O bloco novo recebe o foco: quem usa teclado ou leitor de tela segue de onde a história continua.
    // Quem volta a uma parte pela metade cai onde parou; numa parte terminada ou nova, no começo.
    const fresh = stepped ? blocks.find((b) => !this.seen?.has(b.dataset.block)) : step && !finished ? blocks.at(-1) : blocks[0];
    this.seen = new Set(blocks.map((b) => b.dataset.block));
    // Toda folha que muda por um clique arma a espera, não só os passos: seguir e recomeçar também trocam o que está
    // embaixo do ponteiro.
    if (this.started) this.settle();
    else this.steppedAt = -SETTLE;
    this.drawn({ block: fresh, stepped });
    if (this.started && !tags.has('other-tab')) {
      fresh?.focus({ preventScroll: true });
      fresh?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
    }
    // Recarregar também volta para onde a pessoa parou.
    else if (step) blocks.at(-1).scrollIntoView({ block: 'start' });
    this.started = true;
  }
}
