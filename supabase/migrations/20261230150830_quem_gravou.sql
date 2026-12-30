-- Quem fez cada revisão. A resposta de um envio pode se perder, e o aparelho precisa saber se ele chegou: sem isso teria de
-- adivinhar, e as duas regras que tentamos ou perdiam texto, ou traziam o velho de volta. Cada envio leva uma etiqueta, e a
-- linha guarda a das últimas cem revisões, da mais velha para a mais nova.
alter table caderno.progress add column by text[] not null default '{}';

create or replace function caderno.row_json(p caderno.progress) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('key', p.key, 'text', p.text, 'rev', p.rev, 'format', p.format, 'at', p.at, 'by', p.by)
$$;

drop function public.push(text, text, bigint, int);

-- Grava uma chave, se ninguém gravou antes. `rev` é a revisão que o aparelho juntou: se já não é a de agora, devolve a de agora.
create function public.push(key text, text text, rev bigint, format int, id text) returns jsonb language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  me uuid := caderno.me();
  old caderno.progress;
  room int := (select k.max_bytes from caderno.keys k where k.key = push.key);
begin
  if room is null then
    return jsonb_build_object('ok', false, 'reason', 'key');
  end if;
  if push.text is null or push.format is null or octet_length(push.text) > room or coalesce(length(push.id), 0) not between 1 and 40 then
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
  insert into caderno.progress as p (user_id, key, text, rev, format, at, by)
    values (me, push.key, push.text, coalesce(old.rev, 0) + 1, push.format, clock_timestamp(), array[push.id])
    on conflict (user_id, key) do update set text = excluded.text, rev = excluded.rev, format = excluded.format, at = excluded.at,
      by = (p.by || push.id)[greatest(1, cardinality(p.by) - 98):];
  return jsonb_build_object('ok', true, 'rev', coalesce(old.rev, 0) + 1);
end $$;

revoke all on function public.push(text, text, bigint, int, text) from public, anon;
grant execute on function public.push(text, text, bigint, int, text) to authenticated;
