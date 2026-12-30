// Usado só pelos testes: uma conta de mentira no lugar do Supabase. Troca o `fetch` da página antes de tudo, então a biblioteca
// de verdade roda inteira, e nada sai do computador. O "servidor" mora no localStorage, para valer entre páginas e recargas:
//   teste:conta = { users: { email: { id, rows, versions } }, code, fail, log }
// `fail`: 'offline' (sem rede), 'down' (500), 'often' (429), 'signedout' (a sessão deixou de valer), 'size' (não coube),
// 'filter' (um filtro de rede responde 403 com uma página). `only`: só esta função do banco responde.
(() => {
  const KEY = 'teste:conta';
  const HOST = 'supabase.co';
  const real = window.fetch.bind(window);
  const load = () => ({ users: {}, code: '12345678', fail: '', log: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') });
  const save = (s) => localStorage.setItem(KEY, JSON.stringify(s));
  const answer = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'x-supabase-api-version': '2024-01-01' } });
  const session = (email, id) => ({ access_token: `passe.${id}`, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `renova.${id}`, user: { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} } });

  function rpc(server, name, args, user) {
    const now = new Date().toISOString();
    if (name === 'pull') return { now, epoch: user.epoch ?? 'primeira', revs: Object.fromEntries(Object.values(user.rows).map((r) => [r.key, r.rev])), rows: Object.values(user.rows).filter((r) => r.rev !== (args.revs[r.key] ?? 0)) };
    if (name === 'push') {
      if (server.fail === 'size') return { ok: false, reason: 'size' };
      if (args.epoch !== (user.epoch ?? 'primeira')) return { ok: false, reason: 'epoch' };
      const old = user.rows[args.key];
      if ((old?.rev ?? 0) !== args.rev) return { ok: false, row: old ?? null };
      user.rows[args.key] = { key: args.key, text: args.text, rev: args.rev + 1, format: args.format, at: now, by: [...(old?.by ?? []), args.id].slice(-300) };
      return { ok: true, rev: args.rev + 1 };
    }
    if (name === 'days') return (user.days ?? []).map(({ day, rows }) => ({ day, keys: rows.map((r) => r.key) }));
    if (name === 'as_of') return user.days.find((d) => d.day === args.day)?.rows ?? [];
    if (name === 'delete_account') return delete server.users[Object.keys(server.users).find((email) => server.users[email] === user)];
    throw new Error(`a conta de mentira não tem ${name}`);
  }

  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (!url.host.endsWith(HOST)) return real(input, init);
    let server = load();
    const body = init.body ? JSON.parse(init.body) : {};
    server.log.push(url.pathname);
    save(server);
    await new Promise((resolve) => setTimeout(resolve, server.wait ?? 5));
    server = load(); // o teste pode ter mudado a conta enquanto o pedido viajava, e gravar o que se leu antes desfaria a mudança
    if (server.fail === 'offline') throw new TypeError('Failed to fetch');
    if (server.fail === 'filter') return new Response('<html>bloqueado</html>', { status: 403, headers: { 'Content-Type': 'text/html' } });
    if (server.only && url.pathname.includes('/rpc/') && !url.pathname.endsWith(server.only)) throw new TypeError('Failed to fetch');
    if (server.fail === 'down') return answer(500, { message: 'caiu' });
    const path = url.pathname.replace('/auth/v1/', '');
    if (path === 'otp') {
      if (server.fail === 'often') return answer(429, { code: 'over_email_send_rate_limit', message: 'devagar' });
      if (body.create_user) server.users[body.email] ??= { id: `novo-${body.email}`, rows: {} }; // com o cadastro aberto, pedir para criar cria
      save(server);
      return server.users[body.email] ? answer(200, {}) : answer(422, { code: 'otp_disabled', message: 'Signups not allowed for otp' });
    }
    if (path === 'verify') return body.token === server.code ? answer(200, session(body.email, server.users[body.email].id)) : answer(403, { code: 'otp_expired', message: 'Token has expired or is invalid' });
    if (path === 'logout') return new Response(null, { status: 204 });
    if (path.startsWith('token')) return answer(400, { code: 'refresh_token_not_found', message: 'não existe' });
    const id = new Headers(init.headers).get('Authorization')?.split('passe.')[1];
    const user = Object.values(server.users).find((u) => u.id === id);
    if (!user || server.fail === 'signedout') return answer(403, { code: '28000', message: 'conta excluída' });
    const reply = rpc(server, url.pathname.split('/').pop(), body, user);
    save(server);
    return answer(200, reply);
  };
})();
