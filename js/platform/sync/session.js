// A entrada na conta. É o único arquivo que fala com a biblioteca do Supabase, e ela só é carregada aqui, quando alguém pede
// para entrar ou já entrou.
import { SESSION_KEY } from './account.js';
import { SignedOut } from './client.js';

// Endereço e chave pública do projeto. A chave é feita para estar no navegador: sozinha ela não abre nada, e o que cada pessoa
// alcança é decidido no banco (supabase/migrations).
export const PROJECT = { url: 'https://yuvgdhmmuoehoitlvxvq.supabase.co', key: 'sb_publishable_m37y3yoriHihYTlSBlKscg_CvM1gez-' };

/** Por que não deu, em termos do que a pessoa pode fazer: 'email', 'unknown', 'often', 'code', 'offline' ou 'down'. */
export class AccountError extends Error {
  constructor(reason, cause) {
    super(reason, { cause });
    this.reason = reason;
  }
}

const REASONS = {
  otp_disabled: 'unknown', signup_disabled: 'unknown', user_not_found: 'unknown', user_banned: 'unknown',
  over_email_send_rate_limit: 'often', over_request_rate_limit: 'often',
  otp_expired: 'code',
  validation_failed: 'email', email_address_invalid: 'email', email_address_not_authorized: 'unknown',
};
function explain(error) {
  const reason = REASONS[error.code] ?? (error.status === 429 ? 'often' : error.status >= 400 ? 'down' : 'offline');
  return new AccountError(reason, error);
}

let loading = null;
/** A biblioteca é um script comum, sem módulo: entra na página como veio, sem alteração. */
function library() {
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('../../../vendor/supabase/supabase.js', import.meta.url).href;
    script.onload = () => resolve(window.supabase);
    script.onerror = () => {
      script.remove();
      loading = null; // sem internet agora não é sem internet para sempre
      reject(new AccountError('offline'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Um filtro de rede responde 403 com uma página. Para a biblioteca seria a conta recusando a sessão, e ela a apagaria. */
async function ask(...args) {
  const reply = await fetch(...args);
  if (!reply.ok && !/json/.test(reply.headers.get('Content-Type') ?? '')) throw new TypeError('a resposta não é da conta');
  return reply;
}

let left = false; // saiu daqui: uma renovação que ainda estava a caminho não pode trazer a sessão de volta
/** Onde a biblioteca guarda a sessão. */
export const vault = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => (left && localStorage.getItem(key) === null ? undefined : localStorage.setItem(key, value)),
  removeItem: (key) => localStorage.removeItem(key),
};

let client = null;
async function auth() {
  client ??= (await library()).createClient(PROJECT.url, PROJECT.key, {
    auth: { storage: vault, storageKey: SESSION_KEY, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    global: { fetch: ask },
  });
  return client.auth;
}

export async function requestCode(email) {
  const { error } = await (await auth()).signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error) throw explain(error);
}

/** Entra com o código do e-mail. Devolve a pessoa: { id, email }. */
export async function enter(email, token) {
  left = false;
  const { data, error } = await (await auth()).verifyOtp({ email, token, type: 'email' });
  if (error) throw explain(error);
  return data.user;
}

/** Quem está dentro. Sem internet na hora de renovar, a sessão continua valendo: isso não é ter saído. */
export async function whoIs() {
  const { data, error } = await (await auth()).getSession();
  if (error && error.name === 'AuthRetryableFetchError') throw explain(error);
  if (!data?.session) throw new SignedOut('sem sessão');
  return data.session.user;
}

/** Tira a sessão deste aparelho, na hora. Devolve o que é preciso para avisar o servidor. */
export function dropSession() {
  left = true;
  let token = null;
  try {
    token = JSON.parse(localStorage.getItem(SESSION_KEY)).access_token;
  } catch {
    /* já não havia sessão */
  }
  localStorage.removeItem(SESSION_KEY);
  return token;
}
/** Conta ao servidor que a sessão acabou. Não se espera por ele: a chave dela já não existe em lugar nenhum. */
export async function tellServer(token) {
  try {
    if (token) await (await auth()).admin.signOut(token, 'local');
  } catch {
    /* sem internet: ela vence sozinha */
  }
}

/** Os pedidos ao banco, para `createRemote`. Com o relógio do aparelho atrasado, o passe vence sem ele perceber: renova e repete. */
export async function call(name, args) {
  await whoIs(); // sem sessão, a biblioteca pediria como desconhecido, e a recusa pareceria outra coisa
  const reply = await client.rpc(name, args);
  if (!/^PGRST30\d$/.test(reply.error?.code)) return reply;
  const { error } = await client.auth.refreshSession();
  if (error) throw error.name === 'AuthRetryableFetchError' ? explain(error) : new SignedOut(error.message);
  return client.rpc(name, args);
}
