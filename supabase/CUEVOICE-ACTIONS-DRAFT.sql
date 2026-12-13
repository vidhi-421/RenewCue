begin;
create table public.cuevoice_actions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 payload jsonb not null,
 expires_at timestamptz not null default now()+interval '2 minutes',
 result jsonb
);
alter table public.cuevoice_actions enable row level security;
create policy own_actions on public.cuevoice_actions for all to authenticated
 using(user_id=auth.uid()) with check(user_id=auth.uid());
revoke all on public.cuevoice_actions from public,anon,authenticated;
grant select on public.cuevoice_actions to authenticated;
create function public.prepare_cuevoice_action(p_payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item public.cuevoice_actions;
begin
 if auth.uid() is null or jsonb_typeof(p_payload)<>'object' or
    p_payload->>'action' not in ('price','cycle','renewal','reminder') then
   raise exception 'Invalid action';
 end if;
 if not exists(select 1 from public.subscriptions where id=(p_payload->>'id')::uuid and user_id=auth.uid()) then
   raise exception 'Subscription unavailable';
 end if;
 insert into public.cuevoice_actions(user_id,payload) values(auth.uid(),p_payload) returning * into item;
 return jsonb_build_object('id',item.id,'payload',item.payload,'expires_at',item.expires_at);
end $$;
create function public.execute_cuevoice_action(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare item public.cuevoice_actions; target public.subscriptions; value jsonb;
begin
 select * into item from public.cuevoice_actions where id=p_id and user_id=auth.uid() for update;
 if not found then raise exception 'Confirmation unavailable'; end if;
 if item.result is not null then return item.result; end if;
 if item.expires_at<now() then raise exception 'Confirmation expired'; end if;
 select * into target from public.subscriptions where id=(item.payload->>'id')::uuid and user_id=auth.uid() for update;
 if not found then raise exception 'Subscription unavailable'; end if;
 value=item.payload->'value';
 case item.payload->>'action'
 when 'price' then
   if jsonb_typeof(value)<>'number' or (value::text)::numeric<=0 then raise exception 'Invalid price';end if;
   update public.subscriptions set amount=(value::text)::numeric where id=target.id;
 when 'cycle' then
   update public.subscriptions set frequency=value#>>'{}',source=source-'customInterval' where id=target.id;
 when 'renewal' then
   if target.next_charge_timezone is null or value#>>'{}' !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid renewal';end if;
   update public.subscriptions set next_charge_date=(value#>>'{}')::date where id=target.id;
 when 'reminder' then
   update public.subscriptions set lead_days=(value::text)::smallint where id=target.id;
 else raise exception 'Unsupported action';
 end case;
 update public.cuevoice_actions set result=jsonb_build_object('saved',true,'subscription_id',target.id) where id=item.id returning result into value;
 return value;
end $$;
revoke all on function public.prepare_cuevoice_action(jsonb),public.execute_cuevoice_action(uuid) from public,anon;
grant execute on function public.prepare_cuevoice_action(jsonb),public.execute_cuevoice_action(uuid) to authenticated;
commit;
