-- Candidata da verificare su staging di Landing Sellers. Applica solo lì.
-- L'account tecnico non deve avere un profilo commerciale o privilegi amministrativi.
create schema if not exists quaderno_read_private;
revoke all on schema quaderno_read_private from public, anon, authenticated;
create table if not exists quaderno_read_private.access (
  reader uuid primary key references auth.users(id) on delete cascade,
  seller uuid not null references public.profili(id) on delete cascade,
  check (reader <> seller)
);
alter table quaderno_read_private.access enable row level security;
revoke all on quaderno_read_private.access from public, anon, authenticated;

create or replace function public.quaderno_sellers_quote_snapshot() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  linked_seller uuid;
  snapshot jsonb;
begin
  select a.seller into linked_seller from quaderno_read_private.access a where a.reader = auth.uid();
  if linked_seller is null then raise insufficient_privilege; end if;

  with own as (
    select 'quota:' || pp.id::text as id, pp.quota_effettiva as amount, pp.ricevuta_il as received_at, p.vendita_id, p.incassato_da, p.data_pagamento
    from public.pagamento_partecipanti pp join public.pagamenti p on p.id = pp.pagamento_id
    where pp.profilo_id = linked_seller and p.stato = 'incassato' and pp.quota_effettiva > 0
    union all
    select 'rete:' || q.id::text, q.importo, q.ricevuta_il, p.vendita_id, p.incassato_da, p.data_pagamento
    from public.pagamento_quote_rete q join public.pagamenti p on p.id = q.pagamento_id
    where q.a_profilo_id = linked_seller and p.stato = 'incassato' and q.importo > 0
  ), dated as (
    select own.id, own.amount, coalesce(c.nome,'Sito Landing') as project,
      case when own.incassato_da = linked_seller or own.received_at is not null then 'actual' else 'planned' end as status,
      case when own.incassato_da is distinct from linked_seller and own.received_at is not null
        then (own.received_at at time zone 'Europe/Rome')::date else own.data_pagamento end as cash_day
    from own join public.vendite v on v.id = own.vendita_id and v.stato = 'attiva'
    left join public.clienti c on c.id = v.cliente_id
  ), scoped as (
    select * from dated where cash_day is null or cash_day >= date '2027-01-01' or status = 'planned'
  )
  select jsonb_build_object(
    'complete', count(*) filter (where cash_day is null) = 0 and count(*) <= 10000,
    'items', coalesce(jsonb_agg(jsonb_build_object('id',id,'title',left('Quota · '||project,140),'project',left(project,140),'date',cash_day,'status',status,'cents',round(amount*100)::bigint) order by cash_day,id) filter (where cash_day is not null),'[]'::jsonb)
  ) into snapshot from scoped;
  return snapshot;
end;
$$;
revoke all on function public.quaderno_sellers_quote_snapshot() from public, anon, authenticated;
grant execute on function public.quaderno_sellers_quote_snapshot() to authenticated;
