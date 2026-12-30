// Abre o caderno sem internet. Guarda no aparelho uma versão inteira do site e a serve de lá; quando há versão nova, baixa o que
// mudou ao lado e troca tudo de uma vez, na próxima página que se abrir. Nunca mistura arquivos de duas versões: com módulos que
// se importam entre si, metade velha e metade nova é uma página que não abre.
//
// Só funciona onde existe arquivos.json, que .github/entrega.py escreve ao publicar: { version, files: { caminho: impressão } }.
// Se esse arquivo sumir do site (404), este guarda apaga o que guardou e se retira. É o jeito de desligá-lo.
//
// Os textos da pessoa não passam por aqui: ficam no localStorage e, para quem tem conta, no banco dela.

const LIST = 'arquivos.json';
const STATE = 'caderno-estado';
const boxOf = (version) => `caderno-${version}`;
const at = (path) => new URL(path, registration.scope).href;

/** { current: a versão que as páginas novas abrem, ready: a que entra na próxima, coming: a que está sendo baixada, tabs: { aba: a versão em que ela abriu } } */
let state = null;
async function readState() {
  // Abrir uma caixa que não existe a criaria, e quem se retira não pode deixar nada.
  const saved = !state && (await caches.has(STATE)) && (await (await caches.open(STATE)).match(at('estado')));
  state ??= { current: null, ready: null, coming: null, tabs: {}, ...(saved && (await saved.json())) };
  return state;
}
async function writeState(change) {
  const next = { ...(await readState()), ...change };
  await (await caches.open(STATE)).put(at('estado'), new Response(JSON.stringify(next)));
  state = next; // só depois de gravado: sem espaço, vale o que estava
}
/** Uma mudança de estado por vez: duas abas abrindo juntas não podem apagar a anotação uma da outra. */
let turn = Promise.resolve();
const alone = (fn) => (turn = turn.then(fn, fn));

/** A caixa de uma versão, se está inteira: a lista é o último arquivo a entrar nela. */
async function whole(version) {
  if (!version || !(await caches.has(boxOf(version)))) return null;
  const box = await caches.open(boxOf(version));
  return (await box.match(at(LIST))) ? box : null;
}

/** O arquivo a que um endereço leva: a inicial em "/", e /conta para conta.html, como a hospedagem serve. */
function fileOf(url) {
  const { origin, pathname } = new URL(url);
  const root = new URL(registration.scope);
  if (origin !== root.origin || !pathname.startsWith(root.pathname)) return null;
  const path = pathname.slice(root.pathname.length) || 'index.html';
  return path.split('/').pop().includes('.') ? path : `${path}.html`;
}

/**
 * Uma cópia limpa: a resposta de um endereço que redirecionou não pode ser usada para abrir uma página. E o navegador precisa
 * perguntar toda vez: reaproveitando da memória, ele juntaria um arquivo da versão antiga com os da nova.
 */
async function clean(reply) {
  const headers = new Headers(reply.headers);
  headers.set('Cache-Control', 'no-cache');
  for (const name of ['Content-Encoding', 'Content-Length']) headers.delete(name); // o corpo guardado já está aberto
  return new Response(await reply.blob(), { status: 200, headers });
}

let checking = null;
/** Há versão nova? Baixa só o que mudou, e só a declara pronta se tudo chegou. */
function check() {
  checking ??= update()
    // Sem espaço para duas versões, a pessoa ficaria presa na velha: sai tudo, e a próxima visita guarda só a nova.
    .catch((error) => error.name === 'QuotaExceededError' && retire())
    .catch(() => {})
    .finally(() => (checking = null));
  return checking;
}
async function update() {
  const reply = await fetch(at(LIST), { cache: 'no-store' });
  // Se nem a página inicial responde, é o servidor que está mal, e não a hora de sair.
  if (reply.status === 404) return (await fetch(at(''), { cache: 'no-store' })).ok && retire();
  if (!reply.ok) return;
  const { version, files } = await reply.json();
  const { current, ready } = await readState();
  if ((version === current || version === ready) && (await whole(version))) return;
  await alone(() => writeState({ coming: version })); // a faxina não pode levar a caixa dela, nem se a conexão cair no meio
  const [next, old] = [await caches.open(boxOf(version)), await whole(current)];
  const before = old && (await (await old.match(at(LIST))).json());
  const wanted = Object.entries(files);
  // Poucos por vez: no celular, cento e tantos pedidos juntos atrasariam a página que a pessoa está abrindo.
  const worker = async () => {
    for (let item = wanted.pop(); item; item = wanted.pop()) {
      const [path, print] = item;
      if (await next.match(at(path))) continue; // já tinha chegado, antes de a conexão cair
      const kept = before?.files[path] === print && (await old.match(at(path)));
      if (kept) {
        await next.put(at(path), kept);
        continue;
      }
      const got = await fetch(at(path), { cache: 'no-cache' });
      if (!got.ok) throw new Error(`${path}: ${got.status}`);
      const body = await got.clone().arrayBuffer();
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', body))].map((b) => b.toString(16).padStart(2, '0')).join('');
      if (!hash.startsWith(print)) throw new Error(`${path}: não é o desta versão`); // o site mudou no meio: fica para a próxima
      await next.put(at(path), await clean(got));
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  await next.put(at(LIST), new Response(JSON.stringify({ version, files })));
  await alone(() => writeState({ ready: version, coming: null }));
}

async function retire() {
  state = null;
  for (const name of await caches.keys()) if (name.startsWith('caderno-')) await caches.delete(name);
  await registration.unregister();
}

/**
 * Uma página vai abrir na aba `id`. É aqui, antes do primeiro arquivo dela, que a versão nova entra. As outras abas continuam na
 * delas: um módulo que elas ainda vão pedir tem de ser da mesma versão dos que já estão lá.
 */
async function open(id) {
  const { current, ready, coming, tabs } = await readState();
  const version = (await whole(ready)) ? ready : (await whole(current)) ? current : null;
  if (!version) return null;
  const alive = new Set((await clients.matchAll({ type: 'window', includeUncontrolled: true })).map((tab) => tab.id));
  const next = { ...Object.fromEntries(Object.entries(tabs).filter(([tab]) => alive.has(tab))), ...(id && { [id]: version }) };
  // A faxina vem antes de anotar: com o aparelho cheio, é ela que abre espaço para a anotação.
  const inUse = new Set([STATE, boxOf(version), boxOf(coming), ...Object.values(next).map(boxOf)]);
  for (const name of await caches.keys()) if (name.startsWith('caderno-') && !inUse.has(name)) await caches.delete(name);
  try {
    await writeState({ current: version, ready: null, tabs: next });
  } catch {
    // Sem onde anotar, esta aba vem inteira da rede. `null` diz isso aos arquivos que ela ainda vai pedir.
    state = { ...(await readState()), tabs: { ...tabs, [id]: null } };
    return null;
  }
  return version;
}

async function answer(event) {
  const opening = event.request.mode === 'navigate';
  if (opening) event.waitUntil(turn.then(check, check));
  const { current, tabs } = await readState();
  const version = opening ? await alone(() => open(event.resultingClientId)) : event.clientId in tabs ? tabs[event.clientId] : current;
  const path = fileOf(event.request.url);
  const kept = path && (await (await whole(version))?.match(at(path)));
  return kept || fetch(event.request);
}

addEventListener('install', (event) => {
  skipWaiting();
  event.waitUntil(check());
});
addEventListener('activate', (event) => event.waitUntil(clients.claim()));
addEventListener('fetch', (event) => {
  const { method, url } = event.request;
  if (method !== 'GET' || new URL(url).origin !== location.origin || url === at(LIST)) return;
  event.respondWith(answer(event).catch(() => fetch(event.request)));
});
