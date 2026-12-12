-- Eseguire nel progetto Supabase privato di Quaderno.
create schema if not exists quaderno_private;
revoke all on schema quaderno_private from public, anon, authenticated;

create table if not exists quaderno_private.members (
  owner uuid primary key references auth.users(id) on delete cascade
);

create table if not exists quaderno_private.documents (
  owner uuid primary key references quaderno_private.members(owner) on delete cascade,
  state jsonb not null,
  revision integer not null check (revision > 0)
);

alter table quaderno_private.members enable row level security;
alter table quaderno_private.documents enable row level security;
revoke all on all tables in schema quaderno_private from public, anon, authenticated;

create or replace function public.quaderno_read() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  person uuid := auth.uid();
  stored quaderno_private.documents;
begin
  if person is null or not exists (select 1 from quaderno_private.members m where m.owner = person) then
    raise insufficient_privilege;
  end if;
  select d.* into stored from quaderno_private.documents d where d.owner = person;
  return jsonb_build_object('revision', coalesce(stored.revision, 0), 'state', coalesce(stored.state, '{}'::jsonb));
end;
$$;

create or replace function public.quaderno_save(expected_revision integer, new_state jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  person uuid := auth.uid();
  next_revision integer;
begin
  if person is null or not exists (select 1 from quaderno_private.members m where m.owner = person) then
    raise insufficient_privilege;
  end if;
  if expected_revision is null or expected_revision < 0 or new_state is null or jsonb_typeof(new_state) <> 'object' or octet_length(new_state::text) > 4000000 then
    raise data_exception using message = 'Dati del quaderno non validi';
  end if;
  if expected_revision = 0 then
    insert into quaderno_private.documents(owner,state,revision) values (person,new_state,1)
    on conflict (owner) do nothing returning revision into next_revision;
  else
    update quaderno_private.documents d set state = new_state, revision = d.revision + 1
    where d.owner = person and d.revision = expected_revision returning d.revision into next_revision;
  end if;
  if next_revision is null then
    raise serialization_failure using message = 'Versione del quaderno cambiata';
  end if;
  return next_revision;
end;
$$;

revoke all on function public.quaderno_read() from public, anon, authenticated;
revoke all on function public.quaderno_save(integer,jsonb) from public, anon, authenticated;
grant execute on function public.quaderno_read() to authenticated;
grant execute on function public.quaderno_save(integer,jsonb) to authenticated;
