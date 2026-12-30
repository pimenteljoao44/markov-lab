-- O banco da conta. Guarda, por pessoa, o mesmo que o caderno grava no aparelho: uma linha por chave, com o texto como veio.
-- O servidor não olha dentro do texto: quem sabe juntar é js/platform/sync/merge.js, no aparelho.
--
-- As tabelas ficam num esquema que a API não enxerga. O navegador só alcança as funções lá do fim, e em todas elas a pessoa
-- é quem a sessão diz que é (auth.uid()), nunca um parâmetro.

-- Projeto novo nasce dando tudo a todos: tabela e função criadas daqui em diante precisam de permissão por escrito.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

create schema caderno;
revoke all on schema caderno from public, anon, authenticated;

-- O que se aceita, e até que tamanho. Chave que não está aqui não entra: a conta não é depósito.
-- Os tetos vêm do código: 14 explicações de 4.000 letras, 65 campos de entrega de 6.000.
create table caderno.keys (
  key text primary key,
  max_bytes int not null check (max_bytes > 0)
);
insert into caderno.keys (key, max_bytes) values
  ('trilha:v1', 262144), ('trilha:review', 262144), ('trilha:log', 16384), ('trilha:work', 1048576),
  ('trilha:outras', 524288), ('raciocinio:v1', 65536),
  ('markovlab:v3', 262144), ('markovlab:course', 8192),
  ('llmlab:v1', 8192), ('llmlab:caderno', 8192), ('vectorlab:v1', 8192), ('vectorlab:caderno', 8192),
  ('gradlab:v1', 8192), ('gradlab:caderno', 8192),
  ('envelopes:v1', 8192), ('mesa:v1', 8192), ('mesa:folha', 65536), ('busca:v1', 8192), ('agente:v1', 8192), ('permissao:v1', 8192);

-- Um caderno por conta. `epoch` diz aos aparelhos que a conta voltou no tempo: troque-o sempre que restaurar um backup
-- (update caderno.notebooks set epoch = gen_random_uuid()), senão eles tomam o que falta por apagado.
create table caderno.notebooks (
  user_id uuid primary key references auth.users on delete cascade,
  epoch uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);

create table caderno.progress (
  user_id uuid not null references caderno.notebooks on delete cascade,
  key text not null references caderno.keys,
  text text not null,
  rev bigint not null check (rev > 0),
  format int not null check (format > 0),
  at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Como cada chave estava antes da primeira mudança do dia, por 14 dias. É para a pessoa recuperar o que sumiu, e não é
-- backup: está no mesmo banco. Só se acrescenta e se lê. Nada aqui grava por cima do caderno: quem traz um dia de volta é o
-- aparelho, juntando-o com o de agora (`recover`, em js/platform/sync/engine.js).
create table caderno.versions (
  user_id uuid not null references caderno.notebooks on delete cascade,
  key text not null references caderno.keys,
  day date not null,
  text text not null,
  format int not null,
  primary key (user_id, day, key)
);

-- Segunda tranca. Ninguém tem permissão nelas, e mesmo que um dia alguém dê, sem política nenhuma linha aparece.
alter table caderno.keys enable row level security;
alter table caderno.notebooks enable row level security;
alter table caderno.progress enable row level security;
alter table caderno.versions enable row level security;

create function caderno.today() returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

-- De quem é esta sessão. Sem sessão, ou com a conta já excluída, para aqui: o passe de acesso ainda vale por uma hora depois
-- de a conta sumir, e não pode recriar nada.
create function caderno.me() returns uuid language plpgsql set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then
    raise exception 'sem sessão' using errcode = '28000';
  end if;
  insert into caderno.notebooks (user_id) select u.id from auth.users u where u.id = me on conflict do nothing;
  if not exists (select 1 from caderno.notebooks n where n.user_id = me) then
    raise exception 'conta excluída' using errcode = '28000';
  end if;
  return me;
end $$;

create function caderno.row_json(p caderno.progress) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('key', p.key, 'text', p.text, 'rev', p.rev, 'format', p.format, 'at', p.at)
$$;

-- Guarda como a chave estava, uma vez por dia. Quando guarda, joga fora o que passou de 14 dias e, se a conta passar de 4 MB
-- de versões, os dias mais velhos. Dias inteiros: um dia com parte das chaves enganaria quem o recupera.
create function caderno.keep_day(p caderno.progress) returns void language plpgsql set search_path = '' as $$
begin
  insert into caderno.versions (user_id, key, day, text, format)
    values (p.user_id, p.key, caderno.today(), p.text, p.format)
    on conflict do nothing;
  if not found then
    return;
  end if;
  delete from caderno.versions v where v.user_id = p.user_id and (v.day < caderno.today() - 14 or v.day < (
    select min(s.day) from (
      select x.day, sum(sum(octet_length(x.text))) over (order by x.day desc) as so_far
      from caderno.versions x where x.user_id = p.user_id group by x.day) s
    where s.so_far <= 4194304));
end $$;

-- ── o que o navegador alcança

-- O que mudou desde as revisões que o aparelho conhece.
create function public.pull(revs jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := caderno.me();
begin
  return jsonb_build_object(
    'now', clock_timestamp(),
    'epoch', (select n.epoch from caderno.notebooks n where n.user_id = me),
    'revs', coalesce((select jsonb_object_agg(p.key, p.rev) from caderno.progress p where p.user_id = me), '{}'),
    'rows', coalesce((
      select jsonb_agg(caderno.row_json(p) order by p.key) from caderno.progress p
      where p.user_id = me and p.rev::text is distinct from coalesce(revs ->> p.key, '0')), '[]'));
end $$;

-- Grava uma chave, se ninguém gravou antes. `rev` é a revisão que o aparelho juntou: se já não é a de agora, devolve a de agora.
create function public.push(key text, text text, rev bigint, format int) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := caderno.me();
  old caderno.progress;
  room int := (select k.max_bytes from caderno.keys k where k.key = push.key);
begin
  if room is null then
    return jsonb_build_object('ok', false, 'reason', 'key');
  end if;
  if push.text is null or push.format is null or octet_length(push.text) > room then
    return jsonb_build_object('ok', false, 'reason', 'size');
  end if;
  -- Um texto que não se lê travaria a sincronização de todos os aparelhos da pessoa.
  begin
    perform push.text::json;
  exception when others then
    return jsonb_build_object('ok', false, 'reason', 'text');
  end;
  -- Uma gravação por vez em cada caderno: dois aparelhos ao mesmo tempo fazem fila, e não se atropelam.
  perform 1 from caderno.notebooks n where n.user_id = me for update;
  select * into old from caderno.progress p where p.user_id = me and p.key = push.key;
  if coalesce(old.rev, 0) <> coalesce(push.rev, 0) then
    return jsonb_build_object('ok', false, 'row', case when old.rev is null then null else caderno.row_json(old) end);
  end if;
  if old.format > push.format then
    return jsonb_build_object('ok', false, 'reason', 'format');
  end if;
  if old.rev is not null then
    perform caderno.keep_day(old);
  end if;
  insert into caderno.progress as p (user_id, key, text, rev, format, at)
    values (me, push.key, push.text, coalesce(old.rev, 0) + 1, push.format, clock_timestamp())
    on conflict (user_id, key) do update set text = excluded.text, rev = excluded.rev, format = excluded.format, at = excluded.at;
  return jsonb_build_object('ok', true, 'rev', coalesce(old.rev, 0) + 1);
end $$;

-- Os dias que se pode recuperar, e o que mudou em cada um.
create function public.days() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := caderno.me();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('day', d.day, 'keys', d.keys) order by d.day desc)
    from (select v.day, jsonb_agg(v.key order by v.key) as keys from caderno.versions v where v.user_id = me group by v.day) d), '[]');
end $$;

-- O caderno como estava quando o dia começou: de cada chave, como era antes da primeira mudança daquele dia em diante. A que
-- não vem é porque não mudou desde então, e a de agora já serve.
create function public.as_of(day date) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := caderno.me();
begin
  return coalesce((
    select jsonb_agg(jsonb_build_object('key', v.key, 'text', v.text, 'format', v.format) order by v.key)
    from (select distinct on (x.key) x.key, x.text, x.format from caderno.versions x
      where x.user_id = me and x.day >= as_of.day order by x.key, x.day) v), '[]');
end $$;

-- Exclui a conta e tudo que é dela. Só com um código digitado nos últimos dez minutos: quem achar um computador aberto não
-- apaga o caderno de ninguém.
create function public.delete_account() returns boolean language plpgsql security definer set search_path = '' as $$
declare
  me uuid := caderno.me();
  proved bigint := (select max((m ->> 'timestamp')::bigint) from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]')) m where m ->> 'method' = 'otp');
begin
  if proved is null or proved < extract(epoch from now()) - 600 then
    raise exception 'peça um código novo' using errcode = '28000';
  end if;
  delete from auth.users u where u.id = me;
  return true;
end $$;

revoke all on all functions in schema caderno from public, anon, authenticated;
revoke all on all tables in schema caderno from public, anon, authenticated;
revoke all on function public.pull(jsonb), public.push(text, text, bigint, int), public.days(), public.as_of(date), public.delete_account() from public, anon;
grant execute on function public.pull(jsonb), public.push(text, text, bigint, int), public.days(), public.as_of(date), public.delete_account() to authenticated;
