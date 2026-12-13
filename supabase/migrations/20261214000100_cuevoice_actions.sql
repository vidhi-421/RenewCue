begin;
create table public.cuevoice_actions (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 payload jsonb not null,
 expected jsonb,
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
 if auth.uid() is null or jsonb_typeof(p_payload) is distinct from 'object' or p_payload->>'action' is null or
    p_payload->>'action' not in ('price','cycle','renewal','reminder','gmail','create') then
   raise exception 'Invalid action';
 end if;
 if p_payload->>'action'='reminder' and (jsonb_typeof(p_payload->'value') is distinct from 'number' or p_payload->>'value' not in ('1','3','7')) then raise exception 'Invalid reminder';end if;
 if p_payload->>'action' in ('cycle','renewal') and jsonb_typeof(p_payload->'value') is distinct from 'string' then raise exception 'Invalid value';end if;
 if p_payload->>'action'='create' and (jsonb_typeof(p_payload->'value'->'amount') is distinct from 'number' or coalesce(p_payload->'value'->>'frequency','') not in ('weekly','monthly','quarterly','yearly')) then raise exception 'Invalid creation';end if;
 if p_payload->>'action' not in ('gmail','create') and not exists(select 1 from public.subscriptions where id=(p_payload->>'id')::uuid and user_id=auth.uid()) then
   raise exception 'Subscription unavailable';
 end if;
 insert into public.cuevoice_actions(user_id,payload,expected) values(auth.uid(),p_payload,(select to_jsonb(s) from public.subscriptions s where s.id=(p_payload->>'id')::uuid and s.user_id=auth.uid())) returning * into item;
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
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if item.payload->>'action'='create' then
   value=item.payload->'value';
   if jsonb_typeof(value) is distinct from 'object' or length(trim(value->>'name')) not between 1 and 70
      or (value->>'amount')::numeric<=0 or value->>'timezone' is null then raise exception 'Invalid subscription';end if;
   if exists(select 1 from public.subscriptions where user_id=auth.uid() and lower(trim(name))=lower(trim(value->>'name'))) then raise exception 'Subscription exists';end if;
   insert into public.subscriptions(user_id,name,plan,amount,currency,frequency,status,source,send_time,next_charge_date,next_charge_timezone)
   values(auth.uid(),value->>'name','paid',(value->>'amount')::numeric,value->>'currency',value->>'frequency','active',
     jsonb_build_object('kind','manual','payment','recurring','importKey','cuevoice:'||lower(trim(value->>'name')),'history','[]'::jsonb),
     '09:00',(value->>'date')::date,value->>'timezone') returning * into target;
   value=jsonb_build_object('saved',true,'subscription_id',target.id);
   update public.cuevoice_actions set result=value where id=item.id;
   return value;
 end if;
 if item.payload->>'action'='gmail' then
   if jsonb_typeof(item.payload->'value') is distinct from 'boolean' then raise exception 'Invalid preference';end if;
   if (item.payload->>'value')::boolean then
     insert into public.gmail_scans(owner_id) values(auth.uid()) on conflict(owner_id) do nothing;
   else delete from public.gmail_scans where owner_id=auth.uid();
   end if;
   value=jsonb_build_object('saved',true,'enabled',(item.payload->>'value')::boolean);
   update public.cuevoice_actions set result=value where id=item.id;
   return value;
 end if;
 select * into target from public.subscriptions where id=(item.payload->>'id')::uuid and user_id=auth.uid() for update;
 if not found then raise exception 'Subscription unavailable'; end if;
 if to_jsonb(target) is distinct from item.expected then raise exception 'Subscription changed';end if;
 value=item.payload->'value';
 case item.payload->>'action'
 when 'price' then
   if jsonb_typeof(value) is distinct from 'number' or (value::text)::numeric<=0 then raise exception 'Invalid price';end if;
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
 update public.subscriptions set source=jsonb_set(source,'{history}',
   jsonb_build_array(jsonb_build_object('id','cuevoice:'||item.id,'at',current_date,'text',
   case when item.payload->>'action'='price' then 'Price changed from '||target.currency||' '||coalesce(target.amount::text,'unknown')||' to '||target.currency||' '||(item.payload->>'value')||case when target.amount is not null and target.amount<>(item.payload->>'value')::numeric then ' · '||case when (item.payload->>'value')::numeric>target.amount then 'Increase' else 'Decrease' end||' of '||target.currency||' '||abs((item.payload->>'value')::numeric-target.amount)::text else '' end
   else 'Confirmed voice change: '||(item.payload->>'action') end)) || coalesce(source->'history','[]'::jsonb))
 where id=target.id;
 update public.cuevoice_actions set result=jsonb_build_object('saved',true,'subscription_id',target.id) where id=item.id returning result into value;
 return value;
end $$;
revoke all on function public.prepare_cuevoice_action(jsonb),public.execute_cuevoice_action(uuid) from public,anon;
grant execute on function public.prepare_cuevoice_action(jsonb),public.execute_cuevoice_action(uuid) to authenticated;
commit;
