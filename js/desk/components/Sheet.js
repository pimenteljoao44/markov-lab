// A folha da mesa: duas histórias curtas e, na terceira parte, a ferramenta. Abas, foco e clique são de StorySheet.js.
import * as T from '../story.js';
import { SKIPPED, story } from '../state.js';
import { StorySheet, ask, block, go, reply } from '../../platform/StorySheet.js';
import { Desk } from './Desk.js';

const said = (options, k) => (k === SKIPPED || k === undefined ? '' : `Você disse ${options[k].label.replace(/^Perto/, 'perto')}. `);

/** O tempo do pedido, etapa por etapa, na mesma escala nas duas linhas: o que encolheu é só um pedaço. */
function bars(rows) {
  const max = Math.max(...rows.map(([, r]) => r.mean));
  return `<div class="dk-bars">${rows
    .map(([name, r]) => `<div class="dk-bar"><p class="ev-label">${name}: ${T.dias(r.mean)} dias</p><div class="dk-track" aria-hidden="true">${r.perStep.map((v, i) => `<i class="${i === T.CHECK ? 'hot' : ''}" style="width:${(100 * v) / max}%"></i>`).join('')}</div></div>`)
    .join('')}
    <ul class="dk-key">${T.PROCESS.map((s, i) => `<li class="${i === T.CHECK ? 'hot' : ''}">${s.name}: ${rows.map(([, r]) => T.dias(r.perStep[i])).join(' → ')}</li>`).join('')}</ul></div>`;
}

function first(s, step) {
  const out = [block('bet', `<h2>A análise cai ${T.CUT}%. E o pedido?</h2>
    <p>Um pedido leva em média <b>${T.dias(T.cases.today.mean)} dias úteis</b>, da entrada até faturar. No caminho há cadastro, análise de crédito, espera por aprovação e separação.</p>
    <p>Um fornecedor promete cortar ${T.CUT}% do tempo da <b>análise</b>, com IA. Vamos supor que seja verdade.</p>
    ${ask(s, 'total', 'O tempo do pedido inteiro cai perto de', T.TOTAL, { skip: true })}`)];
  if (step >= 1) out.push(block('total', `<p class="ev-big">${said(T.TOTAL, s.bets.total)}${T.totalSays}</p>${reply(T.TOTAL, s.bets.total)}
    ${bars([['Hoje', T.cases.today], ['Com a IA', T.cases.ai]])}<p class="ev-note">${T.whySum}</p>
    <p class="ev-lesson"><mark>${T.lessonSlice}</mark></p><p>${T.sliceWhen}</p>
    <div class="ev-after">${ask(s, 'back', `E se a IA for mais rápida, mas errar mais? Hoje ${T.of100(T.PROCESS[T.CHECK].back)} de cada 100 análises voltam. Se voltarem ${T.MORE_BACK}, o pedido inteiro leva`, T.BACK, { skip: true })}</div>`));
  if (step >= 2) out.push(block('back', `<p class="ev-big">${T.backSays}</p>${reply(T.BACK, s.bets.back)}<p class="ev-lesson"><mark>${T.lessonTwo}</mark></p><p>${T.measured}</p>`));
  return out;
}

const table = (columns) => `<div class="ev-table" tabindex="0" role="region" aria-label="As duas mudanças lado a lado"><table><thead><tr><th scope="col">Mudança</th><th scope="col">Tempo médio, em dias</th><th scope="col">Saem em até ${T.LIMIT} dias, de 100</th>${columns > 2 ? '<th scope="col">Os 10 mais lentos passam de, em dias</th>' : ''}</tr></thead>
    <tbody>${T.PLAN_ROWS.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.slice(0, columns).map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

function second(s, step) {
  const out = [block('bet', `<h2>Duas mudanças, a mesma média</h2>
    <p>Agora sem IA nenhuma, no lugar onde o pedido mais espera.</p>
    <p><b>A</b>: a espera por aprovação cai pela metade, para todos. <b>B</b>: os pedidos pequenos, metade do total, passam sem aprovação. Hoje pequenos e grandes esperam o mesmo tempo.</p>
    <p>As duas levam a média de ${T.dias(T.plans.today.mean)} para <b>${T.dias(T.plans.half.mean)} dias</b>.</p>
    ${ask(s, 'fast', `A diretoria acompanha quantos pedidos saem em até ${T.LIMIT} dias. Qual melhora mais esse número?`, T.FAST, { skip: true })}`)];
  if (step >= 1) out.push(block('fast', `<p class="ev-big">${T.fastSays}</p>${reply(T.FAST, s.bets.fast)}
    <div class="ev-after">${ask(s, 'slow', 'Agora a queixa é dos pedidos que mais demoram. Qual ajuda mais?', T.SLOW, { skip: true })}</div>`));
  if (step >= 2) out.push(block('slow', `<p class="ev-big">${T.slowSays}</p>${reply(T.SLOW, s.bets.slow)}${table(3)}<p class="ev-note">${T.spread}</p>
    <p>${T.whoWins}</p><p class="ev-lesson"><mark>${T.lessonRuler}</mark></p><p>${T.deadline}</p><p>${T.approval}</p>`));
  return out;
}

function third(s, step) {
  const out = [block('desk', `<h2>A sua mesa</h2>
    <p>Ponha um processo seu, compare até três mudanças e leve o texto para a conversa. Começa com o exemplo, para você ver como fica.</p>
    <p class="ev-note">Aqui só aparece a média. Quantos saem no prazo depende de como os tempos variam, e isso só as datas de cada pedido dizem.</p>
    <div data-desk></div><p class="ev-note">${T.LIMITS}</p>${step === 0 ? go('Pronto por hoje', false) : ''}`)];
  if (step >= 1) out.push(block('closing', `<div class="ev-work"><h3>No trabalho</h3><p>Antes de repetir o número de um fornecedor, pergunte:</p>
    <ol class="ev-points"><li><b>${T.CUT}% de quê?</b> Que parte do processo inteiro é essa etapa?</li><li><b>E quantos voltam?</b> Medido do mesmo jeito, antes e depois.</li><li><b>Qual régua, e qual prazo?</b> Escolhidos antes de ver o resultado.</li><li><b>De onde saíram os dias de cada etapa?</b> Se ninguém mediu, comece por aí.</li></ol>
    <p>Esta mesa diz quanto valeria se o número fosse verdade. A ficha do fornecedor diz se dá para acreditar nele. Leve as duas.</p></div>`));
  return out;
}

const DRAW = [first, second, third];
const NEXT = ['Seguir: duas mudanças, a mesma média', 'Seguir: a sua mesa'];

export class Sheet extends StorySheet {
  constructor(el, store, { exits, onDone }) {
    super(el, store, { story, noun: 'Parte', done: 'feita', onDone });
    this.exits = exits;
    this.desk = new Desk({ tooSoon: (e) => this.tooSoon(e), settle: () => this.settle() });
  }

  draw(i, s, step) {
    return DRAW[i](s, step);
  }

  end(i) {
    if (i < 2) return `<p class="ev-next"><button type="button" class="btn btn-primary" data-part="${i + 1}">${NEXT[i]}</button> <a class="text-btn" href="index.html">Parar aqui</a><small>A próxima parte fica guardada.</small></p>`;
    const [main, other] = this.exits();
    return `<p class="ev-next"><a class="btn btn-primary" href="${main.href}" data-exit>${main.label}</a>${other ? ` <a class="text-btn" href="${other.href}">${other.label}</a>` : ''} <button type="button" class="text-btn" data-restart>Rever a história</button><small>Rever não apaga a sua mesa: ela continua na aba 3.</small></p>`;
  }

  /**
   * Outra aba andou na história. Se aqui nada muda de lugar, não se redesenha. Se muda, a tela tem de acompanhar: um botão
   * antigo agiria sobre outra parte. A mesa sai e volta no redesenho, então o cursor é devolvido.
   */
  render(s, tags) {
    const place = `${s.at}:${s.steps[s.at]}`;
    const other = tags.has('other-tab');
    if (other && s.at === 2 && place === this.place) return this.paintTabs(s);
    this.place = place;
    const back = other && this.desk.cursor();
    super.render(s, tags);
    if (back) back();
  }

  /** A mesa é sempre o mesmo pedaço de tela, posto de volta no lugar: assim nada do que se digitou se perde. */
  drawn() {
    this.el.querySelector('[data-desk]')?.replaceWith(this.desk.el);
  }

  onClick(e) {
    if (this.desk.el.contains(e.target)) return; // a mesa cuida dos cliques dela
    super.onClick(e);
  }
}
