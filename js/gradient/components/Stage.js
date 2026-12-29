// O palco: escolhe a paisagem e mostra a mesma descida de dois lados. Em "Um número", a curva; nos outros, a superfície em
// 3D ao lado do mapa. Tudo se move junto porque tudo é desenhado do mesmo estado.
import { num } from '../../util.js';
import { MODES, RATES } from '../state.js';
import { Bowl } from './Bowl.js';
import { Curve } from './Curve.js';
import { LossMap } from './LossMap.js';

const help = (tip, label) => `<button type="button" class="q" data-tip="${tip}" aria-label="${label}">?</button>`;
const NAMES = { um: 'Um número', dois: 'Dois números', covas: 'Duas covas' };
const LESSON = {
  um: ['Um número para acertar', 'Quanto tempo leva conferir um pedido? O do pedido médio já se sabe: 10 minutos. Falta achar <b>a</b>, quanto cada item a mais soma. A curva mostra o erro para cada a.'],
  dois: ['Dois de uma vez', 'Agora faltam <b>a</b> e <b>b</b>, o tempo do pedido médio. O erro vira uma tigela: você vê a forma dela e o mapa, de cima.'],
  covas: ['Mais de um fundo', 'A descida só sente a ladeira de onde está. Solte a bola em lugares diferentes do mapa e veja onde ela para.'],
};

export class Stage {
  /** handlers: { onMode, onDrop, onTurn, onRate, onStep(n), onRestart }. */
  constructor(els, store, handlers) {
    this.els = els;
    els.modes.innerHTML = `<div class="seg" role="group" aria-label="Paisagem do erro">${MODES.map((id) => `<button type="button" data-mode="${id}">${NAMES[id]}</button>`).join('')}</div>`;
    els.modes.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]');
      if (b) handlers.onMode(b.dataset.mode);
    });
    els.curve.innerHTML = `<h3 class="gr-h">Erro para cada valor de a ${help('erro', 'Explicar o erro')}</h3><div class="gr-box"><svg role="group" aria-label="Curva do erro"></svg></div><p class="gr-cap">Arraste a bola. A reta tracejada é a inclinação ${help('inclinacao', 'Explicar a inclinação')} naquele ponto; a seta, o próximo passo.</p>`;
    els.bowl.innerHTML = `<div class="gr-top"><h3 class="gr-h">A forma do erro</h3><div class="gr-turn" role="group" aria-label="Girar a superfície">${[['−1,0', '◀', 'Girar para a esquerda'], ['1,0', '▶', 'Girar para a direita'], ['0,1', '▲', 'Ver mais de cima'], ['0,−1', '▼', 'Ver mais de lado']].map(([by, icon, name]) => `<button type="button" class="btn btn-sm" data-turn="${by.replace(/−/g, '-')}" aria-label="${name}" title="${name}">${icon}</button>`).join('')}</div></div><div class="gr-box"><canvas role="img"></canvas></div>`;
    els.map.innerHTML = `<h3 class="gr-h">O mapa, visto de cima ${help('mapa', 'Explicar as curvas de nível')}</h3><div class="gr-box gr-map"><canvas aria-hidden="true"></canvas><svg role="group" aria-label="Mapa do erro"></svg></div><p class="gr-cap">Toque para soltar a bola. Cruz: o ponto mais fundo.</p>`;
    this.curve = new Curve(els.curve.querySelector('.gr-box'), { onDrop: handlers.onDrop });
    this.bowl = new Bowl(els.bowl.querySelector('.gr-box'), { onTurn: handlers.onTurn });
    this.map = new LossMap(els.map.querySelector('.gr-box'), { onDrop: handlers.onDrop });
    els.bowl.addEventListener('click', (e) => {
      const b = e.target.closest('[data-turn]');
      if (!b) return;
      const [x, y] = b.dataset.turn.split(',').map(Number);
      handlers.onTurn(x * 0.35, y * 0.2);
    });

    els.bar.innerHTML = `
      <label class="gr-rate"><span>Taxa: <b data-rate-text></b> ${help('taxa', 'Explicar a taxa de aprendizado')}</span>
        <input type="range" min="0" max="${RATES.length - 1}" step="1" data-rate aria-label="Taxa de aprendizado"></label>
      <div class="gr-buttons"><button type="button" class="btn btn-primary btn-flat" data-step="1" aria-label="Dar 1 passo">1 passo</button><button type="button" class="btn" data-step="10" aria-label="Dar 10 passos">10 passos</button><button type="button" class="btn btn-quiet" data-restart>Recomeçar</button></div>
      <p class="gr-status" data-status></p><p class="sr" data-live role="status"></p>`;
    this.rate = els.bar.querySelector('[data-rate]');
    this.rate.addEventListener('input', () => handlers.onRate(RATES[Number(this.rate.value)]));
    els.bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-step]');
      if (b) handlers.onStep(Number(b.dataset.step));
      if (e.target.closest('[data-restart]')) handlers.onRestart();
    });

    this.store = store;
    store.subscribe((s, t) => this.render(s, t));
    // As vistas têm posições em pixels: refaz quando a largura muda.
    let size = '';
    const fit = new ResizeObserver(() => {
      const now = `${els.sheets.clientWidth}|${this.room()}`;
      if (now === size) return;
      size = now;
      this.draw(store.get());
    });
    fit.observe(els.sheets);
    fit.observe(els.sheets.parentElement);
  }

  draw(s) {
    const two = s.derived.land.dims === 2;
    const room = this.room();
    this.els.curve.hidden = two;
    this.els.bowl.hidden = !two;
    this.els.map.hidden = !two;
    if (two) {
      this.bowl.update(s, room);
      this.map.update(s, room);
    } else this.curve.update(s, room);
  }

  /** Com a página presa à altura da janela, o desenho cabe no que sobra: arrastar uma bola fora da vista não dá. */
  room() {
    if (!matchMedia('(min-width: 1181px)').matches) return undefined;
    const wrap = this.els.sheets.parentElement;
    const chrome = 78; // título e legenda da folha, com as margens
    return Math.max(210, Math.min(460, wrap.clientHeight - this.els.modes.offsetHeight - 24 - chrome));
  }

  render(s, t) {
    const { derived: d } = s;
    if (t.has('camera') && !t.has('point')) return this.bowl.update(s, this.room());
    for (const b of this.els.modes.querySelectorAll('[data-mode]')) {
      const on = b.dataset.mode === s.mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    const [title, text] = LESSON[s.mode];
    if (this.lesson !== s.mode) {
      this.lesson = s.mode;
      this.els.lesson.innerHTML = `<h2>${title}</h2><p>${text}</p>`;
    }
    this.draw(s);
    const rate = num(s.rate, 3).replace(/0$/, '');
    this.rate.value = String(RATES.indexOf(s.rate));
    this.rate.setAttribute('aria-valuetext', rate);
    this.els.bar.querySelector('[data-rate-text]').textContent = rate;
    for (const b of this.els.bar.querySelectorAll('[data-step]')) b.disabled = d.blown;
    const status = this.els.bar.querySelector('[data-status]');
    status.innerHTML = this.status(s);
    // Dez passos correndo seriam dez avisos por segundo: para quem ouve, só o resultado, quando a bola para.
    clearTimeout(this.telling);
    this.telling = setTimeout(() => (this.els.bar.querySelector('[data-live]').textContent = status.textContent), 400);
  }

  status(s) {
    const { derived: d } = s;
    const now = `erro <b>${d.blown ? 'enorme' : num(d.loss, 2)}</b>`;
    if (d.blown) return `<b>O treino explodiu</b> no passo ${d.steps}. Diminua a taxa e recomece.`;
    const place = d.pit === 'shallow' ? 'um fundo, mas não o mais fundo' : 'o fundo';
    if (!d.steps) return `Na mão: ${now}.${d.arrived ? ` Este é ${place}.` : ''}`;
    const since = `Passo ${d.steps}: ${now}, começou em ${num(d.startLoss, 2)}.`;
    if (d.arrived) return `${since} <b>Chegou ${d.pit === 'shallow' ? 'a um fundo, mas não ao mais fundo' : 'ao fundo'}.</b>`;
    return d.rising ? `${since} <b>Está subindo.</b>` : since;
  }
}
