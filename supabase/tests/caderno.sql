-- Prova do banco: duas contas de mentira, uma tentando alcançar a outra. Roda inteira numa transação que se desfaz no fim,
-- então pode rodar no banco de verdade: cole no editor de SQL do painel. Passou se a última linha disser "tudo certo".
begin;

create temp table ana (id uuid) on commit drop;
create temp table bia (id uuid) on commit drop;
insert into ana values (gen_random_uuid());
insert into bia values (gen_random_uuid());
insert into auth.users (id, instance_id, aud, role, email) select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@example.com' from ana;
insert into auth.users (id, instance_id, aud, role, email) select id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bia@example.com' from bia;

create function pg_temp.assert(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FALHOU: %', what; end if;
end $$;
-- Roda um comando como o navegador rodaria, e devolve o resultado ou o erro.
create function pg_temp.as_user(who uuid, command text, otp_age int default null, method text default 'otp') returns jsonb language plpgsql as $$
declare answer jsonb;
begin
  perform set_config('request.jwt.claims', case when who is null then '' else jsonb_build_object('sub', who, 'role', 'authenticated',
    'amr', case when otp_age is null then '[]'::jsonb else jsonb_build_array(jsonb_build_object('method', method, 'timestamp', extract(epoch from now())::bigint - otp_age)) end)::text end, true);
  execute format('set local role %I', case when who is null then 'anon' else 'authenticated' end);
  begin
    execute command into answer;
  exception when others then
    answer := jsonb_build_object('error', sqlstate, 'message', sqlerrm);
  end;
  reset role;
  return answer;
end $$;

create function pg_temp.all_of(who uuid) returns text language sql as $$
  select md5(coalesce((select string_agg(p::text, '|' order by p.key) from caderno.progress p where p.user_id = who), '') || coalesce((select string_agg(v::text, '|' order by v.day, v.key) from caderno.versions v where v.user_id = who), '')
    || (select n::text from caderno.notebooks n where n.user_id = who))
$$;

do $$
declare
  a uuid := (select id from ana);
  b uuid := (select id from bia);
  r jsonb;
  e text;
  t text;
  bia text;
begin
  -- ── o caminho comum
  r := pg_temp.as_user(a, 'select public.pull()');
  perform pg_temp.assert(r -> 'rows' = '[]' and r -> 'revs' = '{}' and r ? 'epoch' and r ? 'now', 'conta nova: ' || r::text);
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{"checks":["a"]}', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r = '{"ok":true,"rev":1}', 'primeiro envio: ' || r::text);
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{"checks":["a","b"]}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r = '{"ok":true,"rev":2}', 'segundo envio: ' || r::text);
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{"checks":["velho"]}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r ->> 'ok' = 'false' and r -> 'row' ->> 'rev' = '2' and r -> 'row' ->> 'text' = '{"checks":["a","b"]}', 'revisão velha devolve a de agora: ' || r::text);
  r := pg_temp.as_user(a, $q$select public.push('trilha:log', '{}', 5, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r ->> 'ok' = 'false' and r -> 'row' = 'null', 'chave que sumiu da conta: ' || r::text);
  r := pg_temp.as_user(a, $q$select public.pull('{"trilha:v1": 2}')$q$);
  perform pg_temp.assert(r -> 'rows' = '[]' and r -> 'revs' = '{"trilha:v1": 2}', 'só o que mudou: ' || r::text);
  r := pg_temp.as_user(a, $q$select public.pull('{"trilha:v1": 1}')$q$);
  perform pg_temp.assert(jsonb_array_length(r -> 'rows') = 1, 'revisão diferente volta: ' || r::text);
  -- De quem é cada revisão, a mais nova no fim, e só as últimas trezentas: é por aí que um aparelho sabe se o envio dele chegou.
  for i in 0..304 loop
    r := pg_temp.as_user(a, format('select public.push(%L, %L, %s, 1, %L, (public.pull() ->> ''epoch'')::uuid)', 'gradlab:v1', '{}', i, 'envio-' || (i + 1)));
  end loop;
  r := pg_temp.as_user(a, 'select public.pull()');
  select x -> 'by' into r from jsonb_array_elements(r -> 'rows') x where x ->> 'key' = 'gradlab:v1';
  perform pg_temp.assert(jsonb_array_length(r) = 300 and r ->> 0 = 'envio-6' and r ->> -1 = 'envio-305', 'etiquetas: ' || r::text);
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('trilha:log', '{}', 0, 1, null, (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'size' and pg_temp.as_user(a, $q$select public.push('trilha:log', '{}', 0, 1, repeat('x', 41), (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'size', 'etiqueta ausente ou grande demais');
  delete from caderno.progress where user_id = a and key = 'gradlab:v1';
  delete from caderno.versions where user_id = a and key = 'gradlab:v1';
  -- A linha que volta na recusa é a mesma da busca, inteira: é com ela que o aparelho junta. E cada gravação tem a sua hora.
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r -> 'row' = (select x from jsonb_array_elements(pg_temp.as_user(a, 'select public.pull()') -> 'rows') x where x ->> 'key' = 'trilha:v1'), 'a linha da recusa: ' || r::text);
  e := r -> 'row' ->> 'at';
  r := pg_temp.as_user(a, $q$select public.push('llmlab:v1', '{}', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  select x ->> 'at' into e from jsonb_array_elements(pg_temp.as_user(a, 'select public.pull()') -> 'rows') x where x ->> 'key' = 'llmlab:v1';
  r := pg_temp.as_user(a, $q$select public.push('llmlab:v1', '{"n":1}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert((select (x ->> 'at')::timestamptz > e::timestamptz from jsonb_array_elements(pg_temp.as_user(a, 'select public.pull()') -> 'rows') x where x ->> 'key' = 'llmlab:v1'), 'a hora anda a cada gravação');
  delete from caderno.versions where user_id = a and key = 'llmlab:v1';
  -- Um envio de outra época não entra, mesmo com a revisão certa.
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('trilha:v1', '{}', 2, 1, 'e', gen_random_uuid())$q$) ->> 'reason' = 'epoch' and pg_temp.as_user(a, $q$select public.push('trilha:v1', '{}', 2, 1, 'e', null)$q$) ->> 'reason' = 'epoch', 'envio de outra época');
  -- O texto volta letra por letra: espaço, ordem, emoji, e o caractere nulo que o JSON escreve por extenso.
  t := E'{"z":1, "a":"ação 🙂 \\u0000 fim"}';
  r := pg_temp.as_user(a, format('select public.push(%L, %L, 0, 1, %L, (public.pull() ->> ''epoch'')::uuid)', 'mesa:folha', t, 'e'));
  r := pg_temp.as_user(a, 'select public.pull()');
  perform pg_temp.assert((select x ->> 'text' from jsonb_array_elements(r -> 'rows') x where x ->> 'key' = 'mesa:folha') = t, 'texto igual: ' || r::text);

  e := r ->> 'epoch';
  r := pg_temp.as_user(a, 'select public.pull()');
  perform pg_temp.assert(r ->> 'epoch' = e, 'a conta não voltou no tempo: a época é a mesma');

  -- ── o que não entra
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('trilha:log', 'lixo', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'text', 'texto que não se lê');
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('outra:coisa', 'x', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'key', 'chave desconhecida');
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('trilha:log', repeat('x', 16385), 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'size', 'grande demais');
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('trilha:log', null, 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'size', 'sem texto');
  r := pg_temp.as_user(a, $q$select public.push('agente:v1', '{"novo":1}', 0, 2, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(pg_temp.as_user(a, $q$select public.push('agente:v1', '{}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$) ->> 'reason' = 'format', 'aparelho com o site velho não grava por cima');

  -- ── Bia tenta alcançar Ana
  r := pg_temp.as_user(b, 'select public.pull()');
  perform pg_temp.assert(r -> 'rows' = '[]' and r -> 'revs' = '{}', 'Bia vê o caderno de Ana: ' || r::text);
  r := pg_temp.as_user(b, $q$select public.push('trilha:v1', '{"checks":["de bia"]}', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r ->> 'ok' = 'true', 'Bia tem o dela: ' || r::text);
  r := pg_temp.as_user(a, 'select public.pull()');
  perform pg_temp.assert(r::text not like '%de bia%', 'e Ana não vê o de Bia');
  insert into caderno.versions (user_id, key, day, text, format) select b, k, caderno.today() - i, repeat('b', 900000), 1 from unnest(array[1, 2, 3, 20]) i, unnest(array['trilha:v1', 'trilha:work']) k;
  bia := pg_temp.all_of(b);
  foreach e in array array['notebooks', 'progress', 'versions', 'keys'] loop
    foreach t in array array['select to_jsonb(count(*)) from caderno.%s', 'delete from caderno.%s where true returning to_jsonb(1)', 'update caderno.%1$s set %2$s = %2$s where true returning to_jsonb(1)'] loop
      r := pg_temp.as_user(b, format(t, e, case e when 'keys' then 'key' else 'user_id' end));
      perform pg_temp.assert(r ->> 'error' = '42501', format('Bia direto na tabela %s: %s', e, r));
      r := pg_temp.as_user(null, format(t, e, case e when 'keys' then 'key' else 'user_id' end));
      perform pg_temp.assert(r ->> 'error' = '42501', format('sem conta, na tabela %s: %s', e, r));
    end loop;
  end loop;
  foreach t in array array['select to_jsonb(caderno.me())', 'select to_jsonb(caderno.today())'] loop
    perform pg_temp.assert(pg_temp.as_user(b, t) ->> 'error' = '42501', 'função de dentro: ' || t);
  end loop;
  perform pg_temp.assert(not exists (select 1 from pg_class c where c.relnamespace = 'caderno'::regnamespace and c.relkind = 'r' and not c.relrowsecurity), 'tabela sem a segunda tranca');
  -- Sem conta, nenhuma função responde. Toda função nova em public entra aqui sozinha.
  for t in select format('select to_jsonb(public.%I(%s))', p.proname, (select string_agg(format('null::%s', format_type(x, null)), ', ') from unnest(p.proargtypes) x)) from pg_proc p where p.pronamespace = 'public'::regnamespace loop
    perform pg_temp.assert(pg_temp.as_user(null, t) ->> 'error' = '42501', 'sem conta: ' || t);
  end loop;

  -- ── recuperar um dia
  update caderno.versions set day = caderno.today() - 3 where user_id = a and key = 'trilha:v1'; -- o que havia há três dias
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{"checks":["c"]}', 2, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{"checks":["d"]}', 3, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  r := pg_temp.as_user(a, $q$select public.push('agente:v1', '{"novo":2}', 1, 2, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  r := pg_temp.as_user(a, 'select public.days()');
  perform pg_temp.assert(r = jsonb_build_array(jsonb_build_object('day', caderno.today(), 'keys', '["agente:v1","trilha:v1"]'::jsonb), jsonb_build_object('day', caderno.today() - 3, 'keys', '["trilha:v1"]'::jsonb)), 'dias, do mais novo ao mais velho: ' || r::text);
  -- Do mesmo dia vale a primeira versão, e não a última: é como o dia começou.
  r := pg_temp.as_user(a, format('select public.as_of(%L)', caderno.today()));
  perform pg_temp.assert(r = '[{"key":"agente:v1","text":"{\"novo\":1}","format":2},{"key":"trilha:v1","text":"{\"checks\":[\"a\",\"b\"]}","format":1}]', 'começo de hoje: ' || r::text);
  foreach e in array array['3', '2'] loop -- dia sem mudança vale o seguinte que teve
    r := pg_temp.as_user(a, format('select public.as_of(%L)', caderno.today() - e::int));
    perform pg_temp.assert(r -> 0 ->> 'text' = '{"novo":1}' and r -> 1 ->> 'text' = case e when '3' then '{"checks":["a"]}' else '{"checks":["a","b"]}' end, e || ' dias atrás: ' || r::text);
  end loop;
  perform pg_temp.assert(pg_temp.as_user(a, 'select public.as_of(null)') = '[]' and pg_temp.as_user(a, format('select public.as_of(%L)', caderno.today() + 1)) = '[]', 'dia nenhum');
  r := pg_temp.as_user(a, 'select public.pull()');
  perform pg_temp.assert(r -> 'revs' ->> 'trilha:v1' = '4' and r::text like '%{\\"checks\\":[\\"d\\"]}%', 'olhar o passado não muda o presente: ' || r::text);

  -- As velhas saem: por idade, e os dias inteiros mais velhos quando a conta passa de 4 MB de versões.
  update caderno.versions set day = caderno.today() - 15 where user_id = a and day = caderno.today() - 3;
  insert into caderno.versions (user_id, key, day, text, format) values (a, 'mesa:v1', caderno.today() - 14, '{}', 1);
  r := pg_temp.as_user(a, $q$select public.push('mesa:folha', '{}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert((select min(v.day) from caderno.versions v where v.user_id = a) = caderno.today() - 14, 'a de 14 dias fica, e a de 15 sai');
  insert into caderno.versions (user_id, key, day, text, format) select a, k, caderno.today() - i, repeat('x', 500000), 1 from generate_series(1, 6) i, unnest(array['trilha:work', 'trilha:outras']) k;
  r := pg_temp.as_user(a, $q$select public.push('trilha:log', '{}', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  r := pg_temp.as_user(a, $q$select public.push('trilha:log', '{"days":[]}', 1, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert((select array_agg(d.day order by d.day) = array[caderno.today() - 4, caderno.today() - 3, caderno.today() - 2, caderno.today() - 1, caderno.today()] and bool_and(d.n >= 2)
    from (select v.day, count(*) n from caderno.versions v where v.user_id = a group by v.day) d), 'teto de versões: ' || pg_temp.as_user(a, 'select public.days()')::text);
  perform pg_temp.assert(bia = pg_temp.all_of(b), 'nada do que Ana fez mexeu no que é de Bia');

  -- ── excluir a conta
  perform pg_temp.assert(pg_temp.as_user(a, 'select to_jsonb(public.delete_account())') ->> 'message' = 'peça um código novo', 'sem código recente');
  perform pg_temp.assert(pg_temp.as_user(a, 'select to_jsonb(public.delete_account())', 3600) ->> 'message' = 'peça um código novo', 'código de uma hora atrás');
  perform pg_temp.assert(pg_temp.as_user(a, 'select to_jsonb(public.delete_account())', 30, 'token_refresh') ->> 'message' = 'peça um código novo', 'só o código prova: sessão renovada não basta');
  r := pg_temp.as_user(a, 'select to_jsonb(public.delete_account())', 30);
  perform pg_temp.assert(r = 'true', 'com código novo: ' || r::text);
  perform pg_temp.assert(not exists (select 1 from auth.users where id = a) and not exists (select 1 from caderno.progress where user_id = a) and not exists (select 1 from caderno.versions where user_id = a), 'some tudo');
  -- O passe de acesso ainda vale por uma hora: não pode recriar nada.
  r := pg_temp.as_user(a, $q$select public.push('trilha:v1', '{}', 0, 1, 'e', (public.pull() ->> 'epoch')::uuid)$q$);
  perform pg_temp.assert(r ->> 'message' = 'conta excluída' and not exists (select 1 from caderno.notebooks where user_id = a), 'passe de conta excluída: ' || r::text);
  perform pg_temp.assert(bia = pg_temp.all_of(b), 'e o de Bia continua');
end $$;

select 'tudo certo' as resultado;
rollback;
