-- One account-wide ledger. Amounts are millionths of INR. No allowance by default.
create table public.cuevoice_budget (
  singleton boolean primary key default true check (singleton),
  expires_at timestamptz not null default '-infinity',
  remaining bigint not null default 0 check (remaining >= 0),
  request_cap bigint not null default 0 check (request_cap >= 0),
  daily_cap bigint not null default 0 check (daily_cap >= 0),
  llm_daily_cap bigint not null default 0 check (llm_daily_cap >= 0),
  day_utc date,
  spent bigint not null default 0,
  llm_spent bigint not null default 0,
  last_call timestamptz
);
alter table public.cuevoice_budget enable row level security;
revoke all on public.cuevoice_budget from public, anon, authenticated;
insert into public.cuevoice_budget default values;

create function public.reserve_cuevoice(p_cost bigint,p_llm boolean)
returns integer language plpgsql security definer set search_path='' as $$
declare
  b public.cuevoice_budget%rowtype;
  t timestamptz;
  d date;
begin
  select * into strict b from public.cuevoice_budget where singleton for update;
  t:=clock_timestamp();
  d:=(t at time zone 'UTC')::date;
  if b.day_utc is distinct from d then b.spent:=0; b.llm_spent:=0; end if;
  if p_cost is null or p_cost<=0 or p_llm is null or t>=b.expires_at
     or p_cost>b.remaining or p_cost>b.request_cap or p_cost>b.daily_cap-b.spent
     or (p_llm and p_cost>b.llm_daily_cap-b.llm_spent) then return -1; end if;
  if t<b.last_call+interval '1 second' then
    return ceil(1000*extract(epoch from b.last_call+interval '1 second'-t))::integer;
  end if;
  update public.cuevoice_budget set last_call=t,day_utc=d,remaining=b.remaining-p_cost,
    spent=b.spent+p_cost,llm_spent=b.llm_spent+case when p_llm then p_cost else 0 end
    where singleton;
  return 0;
end $$;
revoke all on function public.reserve_cuevoice(bigint,boolean) from public, anon, authenticated;
grant execute on function public.reserve_cuevoice(bigint,boolean) to service_role;
