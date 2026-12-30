// A tela da conta: entrar com o código, saber se está tudo guardado, recuperar um dia, sair e excluir.
// Uma coisa por vez: cada situação é uma vista inteira, que diz onde a pessoa está e o que fazer agora.
import { escapeHtml } from '../../util.js';
import { saveFile, apart } from '../homeScreen.js';
import { clearDevice, exportAll, OTHERS_KEY } from '../progress.js';
import { dayKey, daysBetween } from '../review.js';
import { LLM_KEY } from '../../llm/state.js';
import { accountState, announce, REQUEST_KEY, SYNC_KEY } from './account.js';
import { describe, partsOf } from './describe.js';
import { hasProgress } from './engine.js';
import { SignedOut } from './client.js';
import { alone, remote, round, start, stop, sync, watch } from './keeper.js';
import { AccountError, enter, leave, requestCode, whoIs } from './session.js';
import { onVersions, versionHtml, waiting } from './versions.js';

const CODE = 8; // algarismos
const VALID = 10 * 60000; // quanto o código vale
const AGAIN = 60000; // quanto o servidor faz esperar para mandar outro

const WHY = {
  email: ['Esse e-mail parece incompleto.', 'Confira se tem o @ e o final, como em nome@exemplo.com.'],
  unknown: ['Não há conta com esse e-mail.', 'A conta está em teste e ainda não aceita cadastro novo. O caderno funciona inteiro sem ela.'],
  often: ['Muitos pedidos em pouco tempo.', 'Espere um minuto e tente de novo.'],
  code: ['O código não confere ou já venceu.', 'Confira os números. Se não der, peça outro: só o último que chegou vale.'],
  offline: ['Sem conexão com a conta.', 'Confira a internet e tente de novo. Nada do seu caderno mudou.'],
  down: ['A conta não respondeu direito.', 'O problema é do outro lado. Tente daqui a pouco: o caderno continua funcionando.'],
};
const reasonOf = (error) => (error instanceof AccountError ? error.reason : error instanceof SignedOut ? 'code' : 'offline');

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
const here = () => describe((key) => localStorage.getItem(key));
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
  <p><b>Não vai:</b> o texto que você cola no laboratório de LLM. Ele fica só no aparelho.</p>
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
    if (this.known === 'in') {
      start();
      this.show('in');
      whoIs().then((user) => {
        this.user = user;
        this.showStatus();
      }, () => {});
    } else if (this.known === 'choose') await this.run(async () => this.decide(await whoIs()));
    else this.show(readRequest() ? 'code' : 'email');
  }

  // ── as vistas
  show(view, data = {}) {
    clearInterval(this.clock);
    const moved = this.view !== undefined && this.view !== view;
    this.known = accountState();
    announce([SYNC_KEY]); // o menu desta página também precisa saber que se entrou ou se saiu
    this.view = view;
    this.data = data;
    this.el.innerHTML = this[`${view}Html`](data);
    if (view === 'code' || view === 'erase') this.countdown();
    if (view === 'in') {
      this.showStatus();
      this.renderVersions();
    }
    // Trocar de vista sem dizer nada deixaria quem usa leitor de tela no lugar de um botão que sumiu.
    if (moved) (this.el.querySelector('[data-first]') ?? this.el.querySelector('h2')).focus({ preventScroll: false });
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
      ${WHAT}
      ${this.versionsBox()}`;
  }

  codeHtml() {
    const { email } = readRequest() ?? { email: this.email ?? '' };
    this.email = email;
    return `
      <h2 class="rv-done" tabindex="-1">Digite o código</h2>
      <p class="rv-lead">Ele foi para <b>${escapeHtml(email)}</b> e vale por 10 minutos. Pode sair para ver o e-mail: esta tela espera por você.</p>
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

  /** A sessão existe, e a conta não respondeu quando se foi ver o que há nela. */
  stuckHtml({ reason }) {
    return `
      <h2 class="rv-done" tabindex="-1">${WHY[reason][0]}</h2>
      <p class="rv-lead">${WHY[reason][1]}</p>
      <div class="tool-row"><button type="button" class="btn btn-primary btn-flat" data-do="retry" data-first>Tentar de novo</button>
      <a class="btn" href="index.html">Voltar ao estudo</a></div>`;
  }

  askHtml({ there }) {
    return `
      <h2 class="rv-done" tabindex="-1">Há um caderno aqui e outro na conta</h2>
      <ul class="rv-stats"><li><b>Neste aparelho:</b> ${here() || 'só o começo'}.</li><li><b>Na conta:</b> ${there || 'só o começo'}.</li></ul>
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="join" data-first>Juntar os dois</button>
        <p>Os dois são meus. Nada se perde: onde os textos forem diferentes, um fica no campo e o outro espera ao lado.</p>
        <button type="button" class="btn" data-do="take">Usar só o da conta</button>
        <p>O deste aparelho não é meu, ou não quero levá-lo. Ele sai num arquivo antes de ser tirado daqui.</p>
        <button type="button" class="btn btn-quiet" data-do="back-out">Sair sem mudar nada</button>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  otherHtml({ unsent }) {
    return `
      <h2 class="rv-done" tabindex="-1">Este aparelho guarda o caderno de outra conta</h2>
      <p class="rv-lead">Cadernos de contas diferentes nunca se misturam. Aqui há: ${here() || 'só o começo'}.</p>
      ${unsent ? '<p class="ws-privacy"><b>Parte dele ainda não foi para a conta de quem o escreveu.</b> Se você o tirar daqui, essa parte fica só no arquivo que vai ser baixado.</p>' : ''}
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="back-out" data-first>Sair e deixar como está</button>
        <p>Se a outra conta também é sua, entre com o e-mail dela.</p>
        <button type="button" class="btn" data-do="take">Tirar o caderno daqui e usar a minha conta</button>
        <p>O que já estava na outra conta continua lá.${unsent ? '' : ' Nada se perde.'}</p>
      </div>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  inHtml() {
    return `
      <h2 class="rv-done" tabindex="-1">Seu caderno está na conta</h2>
      <p class="ac-status" role="status" data-status></p>
      <p class="rv-lead" data-news role="status"></p>
      <div class="tool-row ac-main"><a class="btn btn-primary btn-flat" href="index.html">Voltar ao estudo</a><button type="button" class="btn" data-do="check" hidden>Tentar agora</button><button type="button" class="btn" data-do="reload" hidden>Recarregar</button></div>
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
        <p>Apaga da conta tudo que é seu, em todos os aparelhos que entrarem depois, sem volta. O caderno deste aparelho continua aqui.</p>
        <button type="button" class="btn btn-sm" data-do="erase">Quero excluir a conta</button></details>
      <p class="ac-error" role="alert" data-error></p>`;
  }

  /** Não deu para guardar tudo antes de sair. Sair agora apagaria o que só existe aqui: a escolha é da pessoa. */
  leavingHtml({ parts }) {
    return `
      <h2 class="rv-done" tabindex="-1">Ainda há coisas que não foram para a conta</h2>
      <p class="rv-lead">${parts ? `Falta guardar: <b>${escapeHtml(parts)}</b>. ` : ''}Se você sair agora, isso existirá só no arquivo que vai ser baixado.</p>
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
      <p class="rv-lead">O texto que você colou no laboratório de LLM não vai para a conta, e sai deste aparelho junto com o resto.</p>
      <div class="ac-choices">
        <button type="button" class="btn btn-primary btn-flat" data-do="leave-copy" data-first>Baixar uma cópia e sair</button>
        <button type="button" class="btn" data-do="leave-anyway">Sair sem ele</button>
        <button type="button" class="btn btn-quiet" data-do="stay">Continuar na conta</button>
      </div>`;
  }

  eraseHtml() {
    return `
      <h2 class="rv-done" tabindex="-1">Excluir a conta</h2>
      <p class="rv-lead">Para confirmar que é você, um código novo foi para <b>${escapeHtml(this.email ?? '')}</b>. Ao digitar, a conta e tudo que está nela são apagados, sem volta.</p>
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
      <div class="tool-row"><a class="btn btn-primary btn-flat" href="index.html" data-first>Voltar ao caderno</a><button type="button" class="btn" data-do="enter-again">Entrar</button></div>`;
  }

  // ── partes que mudam sozinhas
  showStatus() {
    const el = this.el.querySelector('[data-status]');
    if (!el || !this.status) return;
    const { state, at, refused } = this.status;
    const text = {
      busy: 'Guardando…',
      ok: `Tudo guardado ${at ? ago(at) : ''}.`,
      offline: 'Sem conexão com a conta agora. Pode continuar estudando: o que você fizer fica neste aparelho e sobe sozinho depois.',
      refused: `Uma parte não coube na conta e está só neste aparelho: ${partsOf(refused)}. Baixe uma cópia, e descarte versões guardadas que já não servem.`,
      full: 'O navegador está sem espaço, e o que há de novo na conta não coube aqui. Nada se perdeu: libere espaço neste aparelho e tente de novo.',
      old: 'Este aparelho está com uma versão antiga do caderno. Recarregue a página para voltar a guardar.',
    }[state];
    if (!text) return;
    const who = this.user?.email ? ` Você entrou como ${this.user.email}.` : '';
    if (el.textContent !== text + who) el.textContent = text + who;
    el.dataset.state = state;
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
    box.innerHTML = `<h3 tabindex="-1">Outras versões (${all.length})</h3>
      <p role="status">${news && all.length ? news : all.length ? 'O mesmo texto mudou em dois lugares. Um ficou no campo, e o outro espera aqui até você escolher.' : 'Nenhuma versão esperando. Tudo resolvido.'}</p>
      ${all.map((v) => versionHtml(v, { named: true })).join('')}`;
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
  error(reason) {
    const el = this.el.querySelector('[data-error]');
    if (el) el.innerHTML = reason ? `<b>${WHY[reason][0]}</b> ${WHY[reason][1]}` : '';
  }

  /** Uma ação por vez: um toque duplo não pode mandar dois códigos nem excluir duas vezes. */
  async run(work) {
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
      const undecided = accountState() === 'choose' && !['ask', 'other'].includes(this.view);
      if (undecided) this.show('stuck', { reason: reasonOf(error) });
      else if (this.view === 'wait') this.open();
      else this.error(reasonOf(error));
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
      join: () => this.join(),
      take: () => this.take(),
      'back-out': async () => {
        await leave().catch(() => {});
        this.gone('Você saiu', 'O caderno deste aparelho está como estava.');
      },
      check: () => round(),
      reload: () => location.reload(),
      days: () => this.days(),
      day: () => this.recover(button.dataset.day),
      export: () => this.export((where) => (this.el.querySelector('[data-exported]').textContent = `Cópia guardada ${where}.`)),
      leave: () => this.leave(),
      'leave-copy': () => this.export(() => this.wipe()),
      'leave-anyway': () => this.wipe(),
      stay: () => this.show('in'),
      erase: () => this.askErase(),
      'erase-now': () => this.eraseNow(),
    };
    if (name === 'retry' || name === 'enter-again') actions[name]();
    else if (actions[name]) this.run(async () => actions[name]());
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
    this.show('code');
  }

  /** Colou ou digitou o último algarismo: entra sem procurar o botão. */
  onCode(input) {
    const digits = input.value.replace(/\D/g, '');
    if (input.value !== digits) input.value = digits;
    if (digits.length === CODE) this.act(input.form.dataset.form);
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

  /** A pergunta foi respondida: sincroniza já, e a tela conta o que aconteceu. */
  async settle(news) {
    this.show('in');
    start();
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

  /** O caderno que está aqui sai num arquivo, e só depois é tirado: quem desistir de guardar o arquivo não perde nada. */
  async take() {
    this.export(async () => {
      await alone(() => {
        const before = Object.keys(exportAll().data);
        clearDevice();
        sync.own(this.user.id);
        announce(before);
      });
      await this.settle('O caderno que estava aqui saiu num arquivo.');
    });
  }

  /** `next` só roda se o arquivo saiu. No iPhone quem escolhe onde guardar pode desistir no meio, e aí nada mais acontece. */
  export(next) {
    saveFile('caderno-de-ia.json', JSON.stringify(exportAll(), null, 2), 'application/json', (where) => setTimeout(() => this.run(async () => next(where))));
  }

  async days() {
    const days = await remote.days();
    this.el.querySelector('[data-days]').innerHTML = days.length
      ? `<ul class="ac-days">${days.map((d) => `<li><button type="button" class="btn btn-sm" data-do="day" data-day="${escapeHtml(d.day)}">${escapeHtml(nameOfDay(d.day))}</button> <small>Mudou naquele dia: ${escapeHtml(partsOf(d.keys))}.</small></li>`).join('')}</ul><p role="status" data-recovered></p>`
      : '<p role="status">Ainda não há dias guardados. Eles aparecem quando você muda algo que já estava na conta.</p>';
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
    const { state } = await round();
    const left = sync.pending();
    if (state !== 'ok' || left.length) return this.show('leaving', { parts: partsOf(left) });
    if (pasted()) return this.show('pasted');
    await this.wipe();
  }

  /** Só chega aqui com tudo guardado na conta ou num arquivo. */
  async wipe() {
    stop();
    await alone(async () => {
      const before = Object.keys(exportAll().data);
      await leave().catch(() => {});
      clearDevice();
      localStorage.removeItem(SYNC_KEY);
      announce(before);
    });
    this.gone('Você saiu', 'O caderno não está mais neste aparelho. Ele continua na sua conta, esperando por você.');
  }

  gone(title, text) {
    this.user = null;
    this.show('gone', { title, text });
  }

  async askErase() {
    this.email = (this.user ?? (await whoIs())).email;
    await requestCode(this.email);
    this.sentAt = Date.now();
    this.show('erase');
  }

  async eraseNow() {
    const code = this.code();
    if (!code) return;
    await this.check(code);
    await remote.deleteAccount();
    stop();
    await alone(async () => {
      await leave().catch(() => {});
      localStorage.removeItem(SYNC_KEY);
    });
    this.gone('Conta excluída', 'Nada seu ficou nela. O caderno deste aparelho continua aqui, como era antes de haver conta.');
  }
}
