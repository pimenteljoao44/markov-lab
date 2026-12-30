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

/** Para as telas que dizem onde fica o que se escreve. Dizer "só neste aparelho" a quem tem conta seria mentira. */
export const keptWhere = (storage = localStorage) => (accountState(storage) === 'out' ? 'só neste aparelho' : 'neste aparelho e na sua conta');

/** Quantos textos têm outra versão esperando uma escolha (veja versions.js). */
export const versionsWaiting = (storage = localStorage) => Object.keys(read(storage, 'trilha:outras')).length;

const SAVE_NOW = 'caderno:gravar';
/** `save` grava o que ainda está só na tela: ao sair da página, e antes de cada conversa com a conta. */
export function whenLeaving(save) {
  window.addEventListener('pagehide', save);
  window.addEventListener(SAVE_NOW, save);
}
export const askToSave = () => window.dispatchEvent(new Event(SAVE_NOW));

/** Conta à própria página que estas chaves mudaram, com o mesmo aviso que o navegador dá quando é outra aba que grava. */
export function announce(keys) {
  for (const key of keys) window.dispatchEvent(new StorageEvent('storage', { key, newValue: localStorage.getItem(key), storageArea: localStorage }));
}
