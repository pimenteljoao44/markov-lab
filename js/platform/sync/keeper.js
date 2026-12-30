// Mantém o caderno deste aparelho e a conta iguais enquanto uma página está aberta. As páginas não sabem que ele existe:
// gravam como sempre, e recebem o que chega pelo mesmo aviso de quando outra aba grava. Só roda para quem entrou.
import { SYNCED } from './merge.js';
import { createSync, OldVersion } from './engine.js';
import { createRemote, SignedOut } from './client.js';
import { accountState, announce, askToSave, pageName, SESSION_KEY } from './account.js';
import { call } from './session.js';
import { LABS } from '../labs.js';

const LOOK = 2000; // de quanto em quanto tempo se olha se algo mudou aqui
const PULL = 60000; // de quanto em quanto tempo se pergunta o que mudou lá
const LONGEST = 15000; // quem escreve sem parar também precisa ir sendo guardado
const RETRY = [5000, 15000, 60000, 300000]; // sem resposta, insiste cada vez mais devagar
const RETURN = 5000; // voltar à aba logo depois de sair não é motivo para perguntar de novo

/** Páginas que não redesenham sozinhas o que chega para estas chaves. As outras escutam o aviso de outra aba. */
const STILL = ['raciocinio', 'llm', 'vetores', 'gradiente', 'markov'];
const isOpen = (id) => pageName(LABS[id].href) === pageName();
const stillKeys = () => STILL.filter(isOpen).flatMap((id) => LABS[id].storage).filter((key) => SYNCED.includes(key));

export const remote = createRemote(call);

let touched = false;
for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => (touched = true), { capture: true, once: true });
/** Alguém já mexeu nesta página? O navegador lembra também do que veio antes de este arquivo chegar. */
const used = () => touched || navigator.userActivation?.hasBeenActive || document.querySelector('dialog[open]') !== null;

const oneAtATime = (fn, options = {}) => (navigator.locks ? navigator.locks.request('conta:sync', options, fn) : fn());

export const sync = createSync({
  storage: localStorage,
  remote,
  // Saiu, ou entrou outra pessoa, em outra aba: conferido já com a tranca, para não misturar dois cadernos.
  lock: (fn) => oneAtATime(() => {
    if (accountState() !== 'in') throw new SignedOut('a sessão deste caderno acabou');
    return fn();
  }),
  // O modelo em que a pessoa está mexendo não troca debaixo dela. Chega na próxima vez que a página abrir.
  held: (key) => used() && key === 'markovlab:v3' && isOpen('markov'),
  flush: askToSave,
  applied: (keys) => {
    if (!used() && stillKeys().some((key) => keys.includes(key))) return location.reload(); // acabou de abrir: abre de novo, já em dia
    announce(keys);
  },
});
const TURN = 25000; // um pouco mais do que uma rodada lenta de outra aba
/** Roda algo que mexe no caderno inteiro, como limpar o aparelho, sem uma rodada no meio. Se a vez não chega, desiste. */
export const alone = (fn) => oneAtATime(fn, AbortSignal.timeout ? { signal: AbortSignal.timeout(TURN) } : {});

function stateFor(error) {
  if (error instanceof SignedOut) return 'out';
  if (error instanceof OldVersion) return 'old';
  if (error.name === 'QuotaExceededError') return 'full';
  return 'offline';
}

/**
 * state: 'busy', 'ok', 'offline', 'out' (é preciso entrar de novo), 'old' (o site daqui é velho), 'full' (o navegador está sem
 * espaço) ou 'refused' (uma parte não coube na conta: `refused`). `late`: faz tempo que algo daqui não consegue subir. `at`: quando os dois lados estiveram iguais pela última vez.
 */
let status = { state: 'busy', at: null, refused: [], late: false };
const watchers = new Set();
function tell(next) {
  status = { ...status, ...next };
  for (const fn of watchers) fn(status);
}
export function watch(fn) {
  watchers.add(fn);
  fn(status);
  return () => watchers.delete(fn);
}

const now = () => performance.now();
let running = null;
let timer = null;
let fails = 0;
let last = -Infinity; // quando terminou a última rodada, no relógio da página
let seen = null; // o que estava gravado na última olhada
let since = null; // desde quando há algo mudado por subir

const snapshot = () => SYNCED.map((key) => localStorage.getItem(key));

/** Uma rodada agora. Quem pede no meio de outra espera por ela, e por mais uma: a que estava andando pode não ter visto a mudança. */
export function round() {
  if (running) return (running.next ??= running.then(round));
  running = turn().finally(() => (running = null));
  return running;
}
async function turn() {
  if (status.state !== 'ok') tell({ state: 'busy' });
  since = null;
  try {
    const { refused, waiting } = await sync.run();
    fails = 0;
    seen = snapshot();
    // O que se escreveu enquanto a rede respondia ainda não subiu, e a olhada seguinte já o acharia igual.
    const settled = [...waiting, ...refused.map((r) => r.key)];
    if (sync.pending().some((key) => !settled.includes(key))) since = now();
    tell({ late: false, state: refused.length ? 'refused' : 'ok', at: Date.now(), refused: refused.map((r) => r.key) });
  } catch (error) {
    fails++;
    const state = stateFor(error);
    let late = false; // uma queda curta não é notícia; ficar sem guardar é
    try {
      late = fails > 2 && sync.pending().length > 0;
    } catch {
      late = true;
    }
    if (state === 'out' && accountState() === 'in') localStorage.removeItem(SESSION_KEY); // a conta não aceita mais esta sessão: dizer isso em toda página
    if (state === 'out') announce([SESSION_KEY]); // as frases desta página que prometem a conta
    tell({ state, late });
    if (state === 'out' || state === 'old') stop();
  } finally {
    last = now();
  }
  return status;
}

function look() {
  if (document.hidden) return;
  if (accountState() !== 'in') {
    stop();
    return tell({ state: 'out' });
  }
  const state = snapshot();
  const moving = seen !== null && state.some((text, i) => text !== seen[i]);
  seen = state;
  if (moving) since ??= now();
  const waited = now() - last;
  if (fails) {
    if (waited > RETRY[Math.min(fails, RETRY.length) - 1]) round();
  } else if ((since !== null && (!moving || now() - since > LONGEST)) || waited > PULL) round();
}

/** Trocar de aplicativo logo depois de escrever: no celular, esta pode ser a última chance de o texto sair daqui hoje. */
function onHide() {
  askToSave();
  if (accountState() === 'in' && !running && sync.pending().length) round();
}
const onShow = () => (document.hidden ? onHide() : now() - last > RETURN && round());
const onOnline = () => round();

/** Começa a cuidar deste aparelho. Chamar de novo não faz nada; depois de sair e entrar, recomeça. */
export function start() {
  if (timer !== null || accountState() !== 'in') return;
  timer = setInterval(look, LOOK);
  document.addEventListener('visibilitychange', onShow);
  window.addEventListener('online', onOnline);
  fails = 0;
  round();
}
export function stop() {
  clearInterval(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onShow);
  window.removeEventListener('online', onOnline);
}
