// O que toda página precisa saber da conta sem carregar nada dela. Quem não entrou não baixa biblioteca nenhuma e não faz
// pedido nenhum: só lê estas duas chaves do próprio aparelho.

/** De quem são os dados deste aparelho, e a base de cada chave. Só engine.js grava. */
export const SYNC_KEY = 'conta:sync';
/** A sessão, como a biblioteca do Supabase a guarda. Só ela grava. */
export const SESSION_KEY = 'conta:sessao';
/** O código que está a caminho: { email, at }. No celular a pessoa sai para ler o e-mail, e o sistema pode fechar o caderno. */
export const REQUEST_KEY = 'conta:pedido';

function read(storage, key) {
  try {
    return JSON.parse(storage.getItem(key)) || {};
  } catch {
    return {};
  }
}

/**
 * 'out': sem conta aqui. 'in': os dados daqui e a sessão são da mesma pessoa. 'again': os dados têm dono, e a sessão acabou.
 * 'choose': alguém entrou e ainda não disse o que fazer com o caderno que está aqui.
 */
export function accountState(storage = localStorage) {
  const { owner } = read(storage, SYNC_KEY);
  const user = read(storage, SESSION_KEY).user?.id;
  if (!user) return owner ? 'again' : 'out';
  return owner === user ? 'in' : 'choose';
}

/** Para as telas que dizem onde fica o que se escreve. Prometer a conta a quem ainda não entrou nela seria mentira, e calar também. */
export const keptWhere = (storage = localStorage) =>
  ({ in: 'neste aparelho e na sua conta', out: 'só neste aparelho', again: 'só neste aparelho, até você entrar de novo', choose: 'só neste aparelho, até você terminar de entrar' })[accountState(storage)];

/** Chama `fn` quando a situação da conta muda, nesta aba ou em outra. */
export function watchAccount(fn) {
  let known = accountState();
  window.addEventListener('storage', (e) => {
    if (e.key !== null && e.key !== SYNC_KEY && e.key !== SESSION_KEY) return;
    const now = accountState();
    if (now === known) return;
    known = now;
    fn(now);
  });
}

/** O nome de uma página, sem a extensão: a hospedagem serve conta.html também no endereço /conta, e a inicial em "/". */
export const pageName = (url = location.href) => new URL(url, location.href).pathname.split('/').pop().replace(/\.html$/, '') || 'index';

/** Quantos textos têm outra versão esperando uma escolha (veja versions.js). */
export const versionsWaiting = (storage = localStorage) => Object.keys(read(storage, 'trilha:outras')).length;

const SAVE_NOW = 'caderno:gravar';
const tabs = 'BroadcastChannel' in window ? new BroadcastChannel('caderno') : null;
/**
 * `save` grava o que ainda está só na tela: ao sair da página, antes de cada conversa com a conta, e quando outra aba pede.
 * Devolve `false` se o navegador recusou e o texto só existe nesta tela.
 */
export function whenLeaving(save) {
  window.addEventListener('pagehide', save);
  window.addEventListener(SAVE_NOW, save);
  tabs?.addEventListener('message', (e) => e.data === 'gravem' && save() === false && tabs.postMessage('não consegui'));
}
export const askToSave = () => window.dispatchEvent(new Event(SAVE_NOW));
/**
 * O mesmo, em todas as abas, antes de tirar o caderno do aparelho: o que se digitou em outra não pode ficar para trás. Devolve
 * `false` se em alguma há um texto que o navegador não deixou gravar.
 */
export async function askEveryTab() {
  askToSave();
  let stuck = false;
  const listen = (e) => (stuck ||= e.data === 'não consegui');
  tabs?.addEventListener('message', listen);
  tabs?.postMessage('gravem');
  await new Promise((resolve) => setTimeout(resolve, 300)); // o pedido atravessa e cada uma grava
  tabs?.removeEventListener('message', listen);
  return !stuck;
}

// ── quando o caderno sai do aparelho
/** Muda a cada vez que o aparelho é esvaziado. É só um número, e é o que diz às outras abas que a memória delas não vale mais. */
const CLEARED_KEY = 'conta:vez';
const write = Storage.prototype.setItem;
let born = null;
export function markCleared() {
  born = String(Date.now());
  write.call(localStorage, CLEARED_KEY, born);
}
/**
 * Uma aba de laboratório guarda o estado na memória e o grava inteiro. Esquecida aberta enquanto alguém saía, devolveria ao
 * aparelho o caderno de quem saiu, e dali para a conta de quem entrasse depois. Se o aparelho foi esvaziado, a página abre de
 * novo. O aviso demora uns milésimos para atravessar, então cada gravação também confere antes: a que chega tarde não entra.
 */
export function watchCleared() {
  born = localStorage.getItem(CLEARED_KEY);
  let leaving = false;
  const stale = () => localStorage.getItem(CLEARED_KEY) !== born;
  const check = () => {
    if (leaving || !stale()) return;
    leaving = true;
    location.reload();
  };
  Storage.prototype.setItem = function setItem(key, value) {
    if (this === localStorage && stale()) check();
    else write.call(this, key, value);
  };
  window.addEventListener('storage', (e) => (e.key === CLEARED_KEY || e.key === null) && check());
  window.addEventListener('pageshow', check);
  document.addEventListener('visibilitychange', check);
}

/** Conta à própria página que estas chaves mudaram, com o mesmo aviso que o navegador dá quando é outra aba que grava. */
export function announce(keys) {
  for (const key of keys) window.dispatchEvent(new StorageEvent('storage', { key, newValue: localStorage.getItem(key), storageArea: localStorage }));
}
