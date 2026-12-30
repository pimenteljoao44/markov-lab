// A tela da conta: entrar com o código, saber se está tudo guardado, recuperar um dia, sair e excluir.
// Uma coisa por vez: cada situação é uma vista inteira, que diz onde a pessoa está e o que fazer agora.
import { escapeHtml, showIfNew } from '../../util.js';
import { dismissActionToasts } from '../../components/Toast.js';
import { saveFile, apart } from '../homeScreen.js';
import { clearDevice, exportAll, OTHERS_KEY } from '../progress.js';
import { dayKey, daysBetween } from '../review.js';
import { LLM_KEY } from '../../llm/state.js';
import { accountState, announce, askEveryTab, REQUEST_KEY, SYNC_KEY } from './account.js';
import { describe, partsOf } from './describe.js';
import { hasProgress } from './engine.js';
import { SignedOut } from './client.js';
import { alone, remote, round, start, stop, sync, watch } from './keeper.js';
import { AccountError, dropSession, enter, requestCode, tellServer, whoIs } from './session.js';
import { onVersions, versionHtml, waiting } from './versions.js';

const CODE = 8; // algarismos
const VALID = 10 * 60000; // quanto o código vale
const AGAIN = 60000; // quanto o servidor faz esperar para mandar outro
const READ = 700; // o segundo Enter de quem apertou duas vezes não é a resposta de uma pergunta que ainda nem foi lida
/** O que não tem volta, ou começa algo sem volta. */
const SERIOUS = ['sure', 'take', 'remove', 'leave', 'leave-copy', 'leave-anyway', 'erase', 'erase-now', 'detach'];

const WHY = {
  email: ['Esse e-mail parece incompleto.', 'Confira se tem o @ e o final, como em nome@exemplo.com.'],
  unknown: ['Não há conta com esse e-mail.', 'Confira se digitou certo. Por enquanto só entra quem já foi cadastrado, e o caderno funciona inteiro sem conta.'],
  often: ['Muitos pedidos em pouco tempo.', 'Espere um minuto e tente de novo.'],
  code: ['O código não confere ou já venceu.', 'Confira os números. Se não der, peça outro: só o último que chegou vale.'],
  offline: ['Sem conexão com a conta.', 'Confira a internet e tente de novo. Nada do seu caderno mudou.'],
  down: ['A conta não respondeu direito.', 'O problema é do outro lado. Tente daqui a pouco: o caderno continua funcionando.'],
  ended: ['A sua sessão acabou.', 'Entre de novo com o seu e-mail. O caderno deste aparelho não mudou.'],
  full: ['O navegador está sem espaço.', 'Nada se perdeu. Libere espaço neste aparelho e tente de novo.'],
  elsewhere: ['Outra aba do caderno está ocupada.', 'Nada foi tirado daqui. Feche as outras abas do caderno e tente de novo.'],
  erasing: ['Não deu para saber se a conta foi excluída.', 'A conexão caiu bem na hora. Quando ela voltar, tente excluir de novo: se já foi, a tela vai pedir para entrar.'],
};
function reasonOf(error) {
  if (error instanceof AccountError) return error.reason;
  if (error instanceof SignedOut) return 'ended';
  return { QuotaExceededError: 'full', AbortError: 'elsewhere', TimeoutError: 'elsewhere' }[error.name] ?? 'offline';
}
const FILE = 'caderno-de-ia.json';

const readRequest = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(REQUEST_KEY));
    if (typeof saved?.email === 'string' && Date.now() - saved.at < VALID && saved.at <= Date.now()) return saved;
  } catch {
    /* anotação corrompida: o mesmo que não haver */
  }
  localStorage.removeItem(REQUEST_KEY); // o e-mail de alguém não fica no aparelho à toa
  return null;
};
const here = () => escapeHtml(describe((key) => localStorage.getItem(key)));
const dayName = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
const nameOfDay = (day) => {
  const ago = daysBetween(day, dayKey(new Date()));
  return ago === 0 ? 'Hoje, como o dia começou' : ago === 1 ? 'Ontem, como o dia começou' : dayName.format(new Date(`${day}T12:00:00`));
};
const ago = (at) => {
  const minutes = Math.floor((Date.now() - at) / 60000);
  return minutes < 1 ? 'agora há pouco' : minutes < 60 ? `há ${minutes} min` : `às ${new Date(at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
};
/** O laboratório de LLM promete que o texto colado não sai do aparelho: quem limpa o aparelho precisa saber que ele vai junto. */
const pasted = () => {
  try {
    return Boolean(JSON.parse(localStorage.getItem(LLM_KEY)).custom.trim());
  } catch {
    return false;
  }
};

const WHAT = `<details class="ac-more"><summary>O que vai para a conta, e quem pode ler</summary>
  <p><b>Vai:</b> marcas, explicações, entregas, revisão, dias de estudo, o que você concluiu nos laboratórios, a folha da Mesa e os modelos de Markov.</p>
  <p><b>Não vai:</b> o texto que você cola no laboratório de LLM. Ele fica só no aparelho, como o desfazer do Laboratório de Markov.</p>
  <p>Fica num banco em São Paulo, e só a sua sessão alcança o que é seu. Quem mantém o banco consegue ler: não escreva nome de cliente, senha nem dado interno. Você pode excluir tudo quando quiser.</p></details>`;

export class AccountPage {
  constructor(el) {
    this.el = el;
    this.user = null;
    this.busy = false;
    el.addEventListener('submit', (e) => {
      e.preventDefault();
      this.act(e.target.dataset.form);
    });
    el.addEventListener('click', (e) => {
      const button = e.target.closest('[data-do]');
      if (button) this.act(button.dataset.do, button);
    });
    el.addEventListener('input', (e) => e.target.name === 'code' && this.onCode(e.target));
    onVersions(el, { after: (what) => this.renderVersions(what === 'used' ? 'Trocadas. A que estava valendo agora espera aqui, se você mudar de ideia.' : 'Descartada.') });
    window.addEventListener('online', () => this.showStatus());
    window.addEventListener('offline', () => this.showStatus());
    watch((status) => {
      this.status = status;
      if (this.view === 'in') this.showStatus();
      if (status.state === 'out' && this.view === 'in') this.open();
    });
    window.addEventListener('storage', (e) => {
      if (e.key === null || e.key.startsWith('conta:')) this.onOtherTab();
      if (e.key === OTHERS_KEY) this.renderVersions();
    });
    this.open();
  }

  /** Outra aba entrou ou saiu: esta não pode continuar oferecendo o que já não vale. */
  onOtherTab() {
    if (!this.busy && accountState() !== this.known) this.open();
  }

  /** Escolhe a vista pelo que há no aparelho. */
  async open() {
    this.known = accountState();
    const request = readRequest();
    if (this.known === 'in') {
      start();
      this.email = request?.email ?? this.email;
      this.show(request?.erase ? 'erase' : 'in');
      whoIs().then((user) => {
        this.user = user;
        this.showStatus();
      }, () => {});
    } else if (this.known === 'choose') {
      this.show('wait', { text: 'Olhando a sua conta' });
      await this.run(async () => this.decide(await whoIs()));
    } else this.show(request && !request.erase ? 'code' : 'email');
  }

  // ── as vistas
  show(view, data = {}) {
    clearInterval(this.clock);
    const first = this.view === undefined;
    this.known = accountState();
    announce([SYNC_KEY]); // o menu desta página também precisa saber que se entrou ou se saiu
    this.view = view;
    this.data = data;
    this.el.innerHTML = this[`${view}Html`](data);
    this.shownAt = performance.now();
    if (this.notice && view !== 'wait') {
      this.el.querySelector('h2').insertAdjacentHTML('afterend', `<p class="ac-error" role="alert">${this.notice}</p>`);
      this.notice = ''; // na tela de espera ninguém teria tempo de ler: fica para a próxima
    }
    if (view === 'code' || view === 'erase') this.countdown();
    this.showStatus();
    this.renderVersions();
    // Redesenhar sem mover o foco deixaria quem usa teclado ou leitor de tela no lugar de um botão que sumiu.
    if (!first) (this.el.querySelector('[data-first]') ?? this.el.querySelector('h2')).focus();
  }

  emailHtml() {
    const again = this.known === 'again';
    const mine = hasProgress(localStorage) ? here() : '';
    return `
      <h2 class="rv-done" tabindex="-1">${again ? 'Entre de novo para continuar guardando' : 'Continue de onde parou, em qualquer aparelho'}</h2>
      <p class="rv-lead">${
        again
          ? 'Seu caderno está aqui, inteiro. O que você fizer agora fica neste aparelho e vai para a conta quando você entrar.'
          : 'Com a conta, o que você escreve no computador aparece no celular. Sem ela tudo funciona igual, e fica só neste aparelho.'
      }</p>
      <form class="ac-form" data-form="send" novalidate>
        <label for="ac-email">Seu e-mail</label>
        <div class="ac-row"><input class="field" id="ac-email" name="email" type="email" autocomplete="email" autocapitalize="none" spellcheck="false" maxlength="200" aria-describedby="ac-email-help" value="${escapeHtml(this.email ?? '')}" data-first>
        <button class="btn btn-primary btn-flat">Enviar código</button></div>
        <small id="ac-email-help">Não há senha: você recebe um código de ${CODE} números por e-mail e digita aqui.${again ? '' : ' A conta está em teste: por enquanto só entra quem já foi cadastrado.'}</small>
      </form>
      <p class="ac-error" role="alert" data-error></p>
      ${!again && mine ? `<p class="ac-note"><b>Ao entrar, isto vai para a conta:</b> ${mine}.</p>` : ''}
      ${
        again
          ? `<section class="ac-part"><h3>Não vai entrar de novo?</h3>
        <p>O caderno pode ficar neste aparelho, sem conta. Ou sair daqui, se o aparelho não é seu.</p>
        <div class="tool-row"><button type="button" class="btn btn-sm" data-do="detach">Continuar sem conta</button>
        <button type="button" class="btn btn-sm" data-do="remove">Tirar o caderno daqui</button></div></section>`
          : ''
      }
      ${WHAT}
      ${this.versionsBox()}`;
  }

  codeHtml({ again }) {
    const { email } = readRequest() ?? { email: this.email ?? '' };
    this.email = email;
    return `
      <h2 class="rv-done" tabindex="-1">Digite o código</h2>
      <p class="rv-lead">Ele foi para <b>${escapeHtml(email)}</b> e vale por 10 minutos. Pode sair para ver o e-mail: esta tela espera por você.</p>
      <p class="ac-said" role="status">${again ? 'Outro código foi enviado. O anterior não vale mais.' : ''}</p>
      <form class="ac-form" data-form="enter" novalidate>
        <label for="ac-code">Código de ${CODE} números</label>
        <div class="ac-row"><input class="field ac-code" id="ac-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="20" data-first>
        <button class="btn btn-primary btn-flat">Entrar</button></div>
      </form>
      <p class="ac-error" role="alert" data-error></p>
      <div class="tool-row"><button type="button" class="btn btn-sm" data-do="resend" data-again>Enviar outro código</button>
      <button type="button" class="btn btn-sm btn-quiet" data-do="other-email">Usar outro e-mail</button></div>`;
  }

  waitHtml({ text }) {
    return `<h2 class="rv-done" tabindex="-1">${escapeHtml(text)}</h2><p class="rv-lead" role="status">Só um momento.</p>`;
  }

  /** Alguém entrou, e ainda não deu para ver o que há na conta. */
  stuckHtml({ reason }) {
    const ended = reason === 'ended';
    return `
      <h2 class="rv-done" tabindex="-1">${WHY[reason][0]}</h2>
      <p class="rv-lead">${WHY[reason][1]}</p>
      <div class="tool-row"><button type="button" class="btn btn-primary btn-flat" data-do="${ended ? 'restart' : 'retry'}" data-first>${ended ? 'Entrar de novo' : 'Tentar de novo'}</button>
      <button type="button" class="btn" data-do="back-out">Sair da conta</button></div>`;
  }

  askHtml({ there }) {
    return `
      <h2 class="rv-done" tabindex="-1">Há um caderno aqui e outro na conta</h2>
      <ul class="rv-stats"><li><b>Neste aparelho:</b> ${here() || 'só o começo'}.</li><li><b>Na conta:</b> ${escapeHtml(there) || 'só o começo'}.</li></ul>
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="join" data-first>Juntar os dois</button>
        <p>Os dois são meus. Nada se perde: onde os textos forem diferentes, um fica no campo e o outro espera ao lado.</p>
        <button type="button" class="btn" data-do="take">Usar só o da conta</button>
        <p>O deste aparelho não é meu, ou não quero levá-lo. Antes de tirá-lo daqui, você baixa uma cópia.</p>
        <button type="button" class="btn btn-quiet" data-do="back-out">Sair sem mudar nada</button>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  otherHtml({ unsent }) {
    return `
      <h2 class="rv-done" tabindex="-1">Este aparelho guarda o caderno de outra conta</h2>
      <p class="rv-lead">Cadernos de contas diferentes nunca se misturam. Aqui há: ${here() || 'só o começo'}.</p>
      ${unsent ? '<p class="ws-privacy"><b>Parte dele ainda não foi para a conta de quem o escreveu.</b> Se você o tirar daqui, essa parte fica só no arquivo que você vai baixar.</p>' : ''}
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="back-out" data-first>Sair e deixar como está</button>
        <p>Se a outra conta também é sua, entre com o e-mail dela.</p>
        <button type="button" class="btn" data-do="take">Tirar o caderno daqui e usar a minha conta</button>
        <p>Antes, você baixa uma cópia dele. O que já foi para a outra conta não muda.</p>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  inHtml() {
    return `
      <h2 class="rv-done" tabindex="-1" data-title>Seu caderno está na conta</h2>
      <p class="ac-status" role="status" data-status></p>
      <p class="rv-lead" data-news role="status"></p>
      <div class="tool-row ac-main"><a class="btn btn-primary btn-flat" href="index.html" data-back>Voltar ao estudo</a><button type="button" class="btn" data-do="check" hidden>Tentar agora</button><button type="button" class="btn" data-do="reload" hidden>Recarregar</button></div>
      <p class="ac-note"><b>No outro aparelho:</b> abra o caderno, toque em Entrar e use o mesmo e-mail.${apart() ? '' : ' No iPhone, o ícone da Tela de Início conta como outro aparelho.'}</p>
      ${this.versionsBox()}
      <section class="ac-part"><h3>Recuperar um dia</h3>
        <p>Apagou algo sem querer? O que havia naquele dia volta, e o que existe agora fica como está. Vale para os últimos 14 dias.</p>
        <div data-days><button type="button" class="btn btn-sm" data-do="days">Ver os dias</button></div></section>
      <section class="ac-part"><h3>Uma cópia sua</h3>
        <p>A conta não é cópia de segurança. De vez em quando, baixe o caderno num arquivo e guarde em outro lugar.</p>
        <button type="button" class="btn btn-sm" data-do="export">Baixar uma cópia</button> <span class="ac-done" role="status" data-exported></span></section>
      <section class="ac-part"><h3>Sair deste aparelho</h3>
        <p>O caderno sai daqui e continua na conta. Use num computador que não é só seu.</p>
        <button type="button" class="btn btn-sm" data-do="leave">Sair</button></section>
      ${WHAT}
      <details class="ac-more"><summary>Excluir a conta</summary>
        <p>Apaga tudo que está na conta, sem volta. Cada aparelho em que você entrou continua com a cópia dele, este também.</p>
        <button type="button" class="btn btn-sm" data-do="erase">Quero excluir a conta</button></details>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  /** Há algo aqui que não está na conta. Sair agora apagaria o que só existe neste aparelho: a escolha é da pessoa. */
  leavingHtml({ parts, again }) {
    return `
      <h2 class="rv-done" tabindex="-1">Ainda há coisas que não foram para a conta</h2>
      <p class="rv-lead">${parts ? `Falta guardar: <b>${escapeHtml(parts)}</b>. ` : ''}Se você sair agora, isso existirá só no arquivo que você baixar.</p>
      <p class="ac-said" role="status">${again ? 'Ainda não deu para guardar.' : ''}</p>
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="leave" data-first>Tentar guardar de novo</button>
        <button type="button" class="btn" data-do="leave-copy">Baixar uma cópia e sair</button>
        <button type="button" class="btn btn-quiet" data-do="stay">Continuar na conta</button>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  /** O texto colado no laboratório de LLM não vai para a conta: sair o apagaria sem ele estar em lugar nenhum. */
  pastedHtml() {
    return `
      <h2 class="rv-done" tabindex="-1">Um texto só existe aqui</h2>
      <p class="rv-lead">Tudo que vai para a conta já está lá. O texto que você colou no laboratório de LLM não vai, e sai deste aparelho junto com o resto.</p>
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="leave-anyway">Sair sem ele</button>
        <button type="button" class="btn" data-do="leave-copy">Baixar uma cópia e sair</button>
        <button type="button" class="btn btn-quiet" data-do="stay">Continuar na conta</button>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  /** O navegador não conta se o arquivo saiu: pode ter sido bloqueado, ou a pessoa desistiu. Só ela sabe. */
  savedHtml() {
    return `
      <h2 class="rv-done" tabindex="-1">Você tem o arquivo?</h2>
      <p class="rv-lead">Procure por <b>${FILE}</b> na pasta de downloads, ou onde você escolheu guardar. No próximo passo o caderno sai deste aparelho, e não tem volta.</p>
      <p class="ac-note"><b>Computador emprestado?</b> O arquivo ficou nele: leve com você e apague daqui.</p>
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="sure">Tenho o arquivo, pode tirar daqui</button>
        <button type="button" class="btn" data-do="download">Baixar de novo</button>
        <button type="button" class="btn btn-quiet" data-do="cancel">Desistir</button>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  eraseHtml({ again }) {
    return `
      <h2 class="rv-done" tabindex="-1">Excluir a conta</h2>
      <p class="rv-lead">Para confirmar que é você, um código novo foi para <b>${escapeHtml(this.email ?? '')}</b>. Digite e toque em Excluir: a conta e tudo que está nela são apagados, sem volta.</p>
      <p class="ac-said" role="status">${again ? 'Outro código foi enviado. O anterior não vale mais.' : ''}</p>
      <form class="ac-form" data-form="erase-now" novalidate>
        <label for="ac-code">Código de ${CODE} números</label>
        <div class="ac-row"><input class="field ac-code" id="ac-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="20" data-first>
        <button class="btn ac-danger">Excluir a conta</button></div>
      </form>
      <p class="ac-error" role="alert" data-error></p>
      <div class="tool-row"><button type="button" class="btn btn-sm" data-do="stay">Não excluir</button><button type="button" class="btn btn-sm btn-quiet" data-do="erase" data-again>Enviar outro código</button></div>`;
  }

  goneHtml({ title, text }) {
    return `
      <h2 class="rv-done" tabindex="-1">${title}</h2>
      <p class="rv-lead">${text}</p>
      <div class="tool-row"><a class="btn btn-primary btn-flat" href="index.html" data-first>Voltar ao caderno</a><button type="button" class="btn" data-do="enter-again">Entrar</button></div>
      ${this.versionsBox()}`;
  }

  // ── partes que mudam sozinhas
  /** O que há aqui e não está na conta. null: não deu nem para conferir. */
  left() {
    try {
      return sync.pending();
    } catch {
      return null;
    }
  }

  showStatus() {
    const el = this.el.querySelector('[data-status]');
    if (!el || !this.status) return;
    const { state, at, refused } = this.status;
    const text = {
      busy: ['Guardando…', ''],
      ok: [`Tudo guardado ${at ? ago(at) : ''}.`, ''],
      offline: ['Sem conexão com a conta agora.', `O que você fizer fica neste aparelho e sobe sozinho depois.${navigator.serviceWorker?.controller ? '' : ' Sem internet, as outras páginas podem não abrir.'}`],
      refused: [`Uma parte não coube na conta: ${partsOf(refused)}.`, 'Ela está só neste aparelho. Baixe uma cópia, e descarte versões guardadas que já não servem.'],
      full: ['O navegador está sem espaço.', 'Pode haver algo escrito aqui que ainda não foi para a conta. Libere espaço neste aparelho e tente de novo.'],
      old: ['Este aparelho está com uma versão antiga do caderno.', 'Recarregue a página para voltar a guardar.'],
    }[state];
    if (!text) return;
    const who = this.user?.email ? `Você entrou como ${this.user.email}.` : '';
    const html = `<b>${escapeHtml(text[0])}</b> ${escapeHtml([text[1], who].filter(Boolean).join(' '))}`;
    if (el.innerHTML !== html) el.innerHTML = html; // repetir o mesmo aviso faria o leitor de tela falar de novo
    el.dataset.state = state;
    // O título é o que se lê de relance antes de trocar de aparelho: não pode afirmar o que ainda não aconteceu.
    const title = state === 'ok' || this.left()?.length === 0 ? 'Seu caderno está na conta' : state === 'busy' ? 'Guardando o seu caderno' : 'Falta guardar na conta';
    const heading = this.el.querySelector('[data-title]');
    if (heading.textContent !== title) heading.textContent = title;
    this.el.querySelector('[data-back]').classList.toggle('btn-primary', navigator.onLine !== false || Boolean(navigator.serviceWorker?.controller));
    this.el.querySelector('[data-do="check"]').hidden = !['offline', 'full'].includes(state);
    this.el.querySelector('[data-do="reload"]').hidden = state !== 'old';
  }

  versionsBox() {
    return `<section class="ac-part" id="versoes" data-versions ${waiting().length ? '' : 'hidden'}></section>`;
  }
  renderVersions(news = '') {
    const box = this.el.querySelector('[data-versions]');
    if (!box) return;
    const all = waiting();
    box.hidden = !all.length && !news;
    showIfNew(box, `<h3 tabindex="-1">Outras versões (${all.length})</h3>
      <p role="status">${news && all.length ? news : all.length ? 'O mesmo texto mudou em dois lugares. Um ficou no campo, e o outro espera aqui até você escolher.' : 'Nenhuma versão esperando. Tudo resolvido.'}</p>
      ${all.map((v) => versionHtml(v, { named: true })).join('')}`);
    if (news) box.querySelector('h3').focus({ preventScroll: true });
  }

  countdown() {
    clearInterval(this.clock);
    const button = this.el.querySelector('[data-again]');
    const tick = () => {
      const left = Math.ceil((AGAIN - (Date.now() - (this.sentAt ?? readRequest()?.at ?? 0))) / 1000);
      button.disabled = left > 0;
      button.textContent = left > 0 ? `Enviar outro código em ${left} s` : 'Enviar outro código';
      if (left <= 0) clearInterval(this.clock);
    };
    this.clock = setInterval(tick, 1000);
    tick();
  }

  // ── o que a pessoa faz
  /** O erro aparece junto do botão que se tocou: no fim da página, quem enxerga acharia que nada aconteceu. */
  error(reason, near) {
    const el = this.el.querySelector('[data-error]');
    if (!el) return;
    el.innerHTML = reason ? `<b>${WHY[reason][0]}</b> ${WHY[reason][1]}` : '';
    if (!reason) return;
    near?.closest?.('.ac-part, .ac-more')?.append(el);
    el.scrollIntoView({ block: 'nearest' });
  }

  /** Uma ação por vez: um toque duplo não pode mandar dois códigos nem excluir duas vezes. */
  async run(work, near) {
    if (this.busy) return;
    this.busy = true;
    this.el.setAttribute('aria-busy', 'true');
    this.error(null);
    const buttons = [...this.el.querySelectorAll('button')].filter((b) => !b.disabled);
    const focused = document.activeElement;
    buttons.forEach((b) => (b.disabled = true));
    try {
      await work();
    } catch (error) {
      const undecided = accountState() === 'choose' && !['ask', 'other', 'saved'].includes(this.view);
      if (undecided) this.show('stuck', { reason: reasonOf(error) });
      else if (this.view === 'wait' || (this.view === 'in' && accountState() !== 'in')) this.open(); // a sessão acabou no caminho
      else this.error(reasonOf(error), near);
    } finally {
      this.busy = false;
      this.el.removeAttribute('aria-busy');
      buttons.forEach((b) => (b.disabled = false));
      // Um botão apagado perde o foco, e o teclado voltaria ao começo da página.
      if (document.activeElement === document.body && focused.isConnected) focused.focus({ preventScroll: true });
      if (this.el.querySelector('[data-again]')) this.countdown();
    }
  }

  act(name, button) {
    if (this.view !== 'in' && SERIOUS.includes(name) && performance.now() - this.shownAt < READ) return;
    const actions = {
      send: () => this.send(this.el.querySelector('[name="email"]').value.trim()),
      resend: () => this.send(this.email),
      enter: () => this.enter(),
      'other-email': () => {
        localStorage.removeItem(REQUEST_KEY);
        this.show('email');
      },
      'enter-again': () => this.open(),
      retry: () => this.open(),
      restart: () => {
        dropSession();
        this.open();
      },
      join: () => this.join(),
      take: () => this.download(() => this.take()),
      'back-out': () => {
        tellServer(dropSession());
        this.gone('Você saiu', 'O caderno deste aparelho está como estava.');
      },
      detach: () => {
        localStorage.removeItem(SYNC_KEY);
        this.gone('Caderno sem conta', 'Ele continua aqui, inteiro, e agora fica só neste aparelho.');
      },
      remove: () => this.download(() => this.finishLeave()),
      check: async () => {
        await round();
        if (this.view === 'in' && this.status.state === 'ok') this.el.querySelector('h2').focus();
      },
      reload: () => location.reload(),
      days: () => this.days(),
      day: () => this.recover(button.dataset.day),
      export: () => this.export((where) => (this.el.querySelector('[data-exported]').textContent = `Arquivo ${FILE}, ${where}.`)),
      leave: () => this.leave(),
      'leave-copy': () => this.download(() => this.finishLeave()),
      'leave-anyway': () => this.finishLeave({ without: true }),
      sure: () => this.next(),
      download: () => this.download(this.next),
      cancel: () => {
        this.copied = null;
        this.open();
      },
      stay: () => {
        localStorage.removeItem(REQUEST_KEY);
        this.copied = null;
        return this.open(); // a sessão pode ter acabado enquanto a pergunta estava na tela
      },
      erase: () => this.askErase(),
      'erase-now': () => this.eraseNow(),
    };
    if (name === 'retry' || name === 'enter-again' || name === 'cancel' || name === 'restart') actions[name]();
    else if (actions[name]) this.run(async () => actions[name](), button);
  }

  async send(email) {
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      this.error('email');
      this.el.querySelector('[name="email"]')?.focus();
      return;
    }
    await requestCode(email);
    this.email = email;
    this.sentAt = Date.now();
    localStorage.setItem(REQUEST_KEY, JSON.stringify({ email, at: this.sentAt }));
    this.show('code', { again: this.view === 'code' });
  }

  /** Colou ou digitou o último algarismo: entra sem procurar o botão. Excluir espera o toque, porque não tem volta. */
  onCode(input) {
    const digits = input.value.replace(/\D/g, '');
    if (input.value !== digits) input.value = digits;
    if (digits.length === CODE && input.form.dataset.form === 'enter') this.act('enter');
  }
  code() {
    const input = this.el.querySelector('[name="code"]');
    if (input.value.length === CODE) return input.value;
    this.el.querySelector('[data-error]').innerHTML = `<b>O código tem ${CODE} números.</b> Você digitou ${input.value.length}.`;
    input.focus();
    return null;
  }
  async check(code) {
    try {
      return await enter(this.email, code);
    } catch (error) {
      const input = this.el.querySelector('[name="code"]');
      if (reasonOf(error) === 'code') input.value = '';
      input.focus();
      throw error;
    }
  }

  async enter() {
    const code = this.code();
    if (!code) return;
    const user = await this.check(code);
    localStorage.removeItem(REQUEST_KEY);
    await this.decide(user);
  }

  /** De quem é o caderno que está aqui? Só com essa resposta alguma coisa sobe ou desce. */
  async decide(user) {
    this.user = user;
    const first = accountState() === 'choose';
    const mine = hasProgress(localStorage);
    if (this.view !== 'code') this.show('wait', { text: 'Olhando a sua conta' });
    const answer = await sync.begin(user.id);
    if (answer === 'ready') return this.settle(first && mine ? 'O que estava neste aparelho foi para a conta.' : '');
    const rows = answer === 'ask' ? (await remote.pull({})).rows : [];
    this.show(answer, { there: describe((key) => rows.find((row) => row.key === key)?.text ?? null), unsent: answer === 'other' && sync.pending().length > 0 });
  }

  /** A pergunta foi respondida: a tela da conta já serve, e conta o que aconteceu quando a primeira conversa terminar. */
  settle(news) {
    this.show('in');
    start();
    this.tellNews(news);
  }
  async tellNews(news) {
    const { state } = await round();
    if (this.view !== 'in') return;
    const text = here();
    const aside = waiting().length;
    this.el.querySelector('[data-news]').textContent = state === 'ok' ? [news, text ? `Seu caderno tem ${text}.` : 'Ele ainda está em branco: o que você fizer aqui aparece nos seus outros aparelhos.', aside ? `Há ${aside} ${aside === 1 ? 'texto' : 'textos'} com outra versão, logo abaixo.` : ''].filter(Boolean).join(' ') : '';
    this.renderVersions();
  }

  async join() {
    sync.own(this.user.id);
    await this.settle('Os dois cadernos viraram um só.');
  }

  /** `next` só roda se o arquivo saiu. No iPhone quem escolhe onde guardar pode desistir no meio, e aí nada mais acontece. */
  export(next) {
    const copy = exportAll();
    saveFile(FILE, JSON.stringify(copy, null, 2), 'application/json', (where) => setTimeout(() => this.run(async () => next(where, copy))));
  }

  /** Baixa o caderno e pergunta se o arquivo chegou. `next` é o que vai tirá-lo do aparelho, e só o "sim" da pessoa o chama. */
  download(next) {
    this.export((where, copy) => {
      this.copied = JSON.stringify(copy.data);
      this.next = next;
      this.show('saved');
    });
  }

  /** Tudo que está aqui está no arquivo que a pessoa disse ter? Vale para qualquer situação da conta. */
  inFile() {
    return Boolean(this.copied) && this.copied === JSON.stringify(exportAll().data);
  }
  /**
   * Tudo que está aqui está na conta? Só quem está dentro pode dizer isso: se ela foi excluída em outro aparelho, estar igual à
   * última conversa não quer dizer mais nada, e este pode ser o único caderno que restou.
   */
  inAccount(without) {
    return accountState() === 'in' && this.left()?.length === 0 && (without || !pasted());
  }

  /**
   * O único caminho que tira o caderno do aparelho. Confere na hora, com a tranca, que tudo está na conta ou no arquivo que a
   * pessoa disse ter: entre a pergunta e o toque, outra aba pode ter escrito mais. `clear` não espera nada, então fechar a
   * página no meio não deixa metade para trás. Devolve se tirou; se não, a tela já diz por quê.
   */
  async wipe(clear, { without = false } = {}) {
    stop();
    this.show('wait', { text: 'Tirando o caderno daqui' });
    let done = false;
    try {
      if (await askEveryTab()) {
        done = await alone(() => {
          if (!this.inFile() && !this.inAccount(without)) return false;
          const before = Object.keys(exportAll().data);
          dismissActionToasts(); // um "Desfazer" esquecido na tela traria de volta um texto de quem já saiu
          clear();
          announce(before);
          return true;
        });
        if (!done) this.notice = '<b>Algo mudou aqui depois da sua resposta.</b> Nada foi tirado. Confira e responda de novo.';
      } else this.notice = '<b>Em outra aba há um texto que o navegador não conseguiu guardar.</b> Copie-o antes de tirar o caderno daqui.';
    } catch (error) {
      this.notice = `<b>${WHY[reasonOf(error)][0]}</b> ${WHY[reasonOf(error)][1]}`;
    }
    this.copied = null;
    if (done) return true;
    start();
    const left = this.left();
    if (accountState() === 'in' && left?.length !== 0) this.show('leaving', { parts: partsOf(left ?? []) });
    else setTimeout(() => this.open()); // depois que esta ação terminar
    return false;
  }

  async take() {
    const mine = this.user.id;
    if (await this.wipe(() => {
      clearDevice();
      sync.own(mine);
    })) await this.settle('O caderno que estava aqui saiu num arquivo.');
  }

  async days() {
    const days = await remote.days();
    this.el.querySelector('[data-days]').innerHTML = days.length
      ? `<ul class="ac-days">${days.map((d) => `<li><button type="button" class="btn btn-sm" data-do="day" data-day="${escapeHtml(d.day)}">${escapeHtml(nameOfDay(d.day))}</button> <small>Mudou naquele dia: ${escapeHtml(partsOf(d.keys))}.</small></li>`).join('')}</ul><p role="status" data-recovered></p>`
      : '<p role="status" tabindex="-1">Ainda não há dias guardados. Eles aparecem quando você muda algo que já estava na conta.</p>';
    this.el.querySelector('[data-days] button, [data-days] p').focus();
  }

  async recover(day) {
    const { applied, aside, waiting: held } = await sync.recover(day);
    const other = waiting().length;
    this.el.querySelector('[data-recovered]').textContent = [
      applied.length ? `O que faltava voltou: ${partsOf(applied)}.` : 'Não faltava nada daquele dia: tudo que havia nele ainda está aqui.',
      aside.length && other ? 'O que era diferente está em Outras versões, acima, para você comparar.' : '',
      held.length ? `Não mexi em ${partsOf(held)}: está aberto em outra aba.` : '',
    ].filter(Boolean).join(' ');
    this.renderVersions();
    await round();
  }

  async leave() {
    const again = this.view === 'leaving';
    this.show('wait', { text: 'Guardando antes de sair' });
    if (!(await askEveryTab())) {
      this.notice = '<b>Em outra aba há um texto que o navegador não conseguiu guardar.</b> Copie-o antes de sair.';
      return this.show('in');
    }
    await round();
    if (accountState() !== 'in') return this.open(); // a sessão acabou, ou a conta foi excluída em outro lugar: a pergunta é outra
    const left = this.left();
    // Sem internet, mas com tudo daqui já na conta, não há o que esperar.
    if (left?.length !== 0) return this.show('leaving', { parts: partsOf(left ?? []), again });
    if (pasted()) return this.show('pasted');
    await this.finishLeave();
  }

  async finishLeave(options) {
    const inside = accountState() === 'in';
    const inAccount = this.inAccount(true);
    const checked = this.status.state === 'ok';
    const copied = this.inFile();
    let token;
    const done = await this.wipe(() => {
      token = dropSession();
      clearDevice();
      localStorage.removeItem(SYNC_KEY);
    }, options);
    if (!done) return;
    tellServer(token);
    const where = inAccount
      ? `${checked ? 'Ele continua na sua conta, esperando por você.' : 'Estava tudo na sua conta na última vez que deu para conferir.'}${copied ? ` O arquivo ${FILE} tem uma cópia.` : ''}`
      : inside
      ? `O que não tinha ido para a conta está só no arquivo ${FILE}: guarde-o.`
      : `Ele está no arquivo ${FILE}: guarde-o, porque pode ser o único exemplar.`;
    this.gone('Você saiu', `O caderno não está mais neste aparelho. ${where}`);
  }

  gone(title, text) {
    this.user = null;
    this.show('gone', { title, text });
  }

  async askErase() {
    this.email = (this.user ?? (await whoIs())).email;
    await requestCode(this.email);
    this.sentAt = Date.now();
    localStorage.setItem(REQUEST_KEY, JSON.stringify({ email: this.email, at: this.sentAt, erase: true }));
    this.show('erase', { again: this.view === 'erase' });
  }

  async eraseNow() {
    const code = this.code();
    if (!code) return;
    await this.check(code);
    localStorage.removeItem(REQUEST_KEY);
    try {
      await remote.deleteAccount();
    } catch (error) {
      if (error instanceof SignedOut) throw error;
      this.show('in');
      return this.error('erasing');
    }
    stop();
    dropSession(); // sem esperar outra aba: a conta já não existe, e o caderno daqui não muda
    localStorage.removeItem(SYNC_KEY);
    this.gone('Conta excluída', 'Nada seu ficou nela. O caderno deste aparelho continua aqui, como estava.');
  }
}
