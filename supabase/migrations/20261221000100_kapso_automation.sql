begin;
-- No automatic conversion of the single-recipient test allowance.
revoke execute on function public.manual_kapso_test(uuid,text,uuid), public.claim_kapso(text) from service_role;
update renewcue_private.send_allowance set remaining=0;
create unique index verified_whatsapp_owner on public.phone_verifications(phone_e164) where verified_at is not null;

create table renewcue_private.wa_settings (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  renewal boolean not null default true, trial boolean not null default true, cutoff boolean not null default true,
  lead smallint check(lead in (1,3,7)), send_at time,
  inbound_at timestamptz, revoked_at timestamptz, confirmation_id uuid
);
create table renewcue_private.wa_challenges (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  phone text not null check(phone ~ '^[+][1-9][0-9]{7,14}$'),
  digest text unique not null check(digest ~ '^[0-9a-f]{64}$'),
  issued timestamptz not null default now(), request_id uuid not null default gen_random_uuid()
);
create table renewcue_private.wa_pool (
  singleton boolean primary key check(singleton),
  remaining int not null default 0 check(remaining between 0 and 2000),
  micro_usd bigint not null default 0 check(micro_usd>=0),
  expires timestamptz not null default now() check(isfinite(expires))
);
insert into renewcue_private.wa_pool(singleton) values(true);
-- Operator-only, finite reservations priced for the verified destination. No refill on retry.
create table renewcue_private.wa_funds (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  phone text not null, verified_at timestamptz not null,
  remaining int not null check(remaining between 0 and 30),
  micro_usd bigint not null check(micro_usd>=0),
  unit_cost int not null check(unit_cost>0),
  expires timestamptz not null check(isfinite(expires)),
  mode text not null check(mode in ('test','automatic')),
  check(mode<>'test' or remaining<=1)
);
revoke all on renewcue_private.wa_settings, renewcue_private.wa_challenges,
  renewcue_private.wa_pool,renewcue_private.wa_funds from public,anon,authenticated,service_role;

-- In-app schedules stay unchanged. Null overrides preserve each service's own lead and time.
alter view renewcue_private.plan rename to service_plan;
create view renewcue_private.plan as
select p.id,p.user_id,p.name,p.amount,p.currency,p.send_time,p.lang,p.lead,
  p.reason,p.day,p.at_time,p.tz,p.kind,p.phone_e164,p.deadline,
  case when p.kind='whatsapp' and (w.lead is not null or w.send_at is not null)
    then ((p.day-coalesce(w.lead,p.lead)::int)+coalesce(w.send_at,p.at_time,p.send_time)) at time zone p.tz
    else p.due end as due
from renewcue_private.service_plan p
left join renewcue_private.wa_settings w on w.user_id=p.user_id
where p.kind<>'whatsapp' or
  (case p.reason when 'renewal' then coalesce(w.renewal,true) when 'trial' then coalesce(w.trial,true)
    when 'cutoff' then coalesce(w.cutoff,true) else false end);
revoke all on renewcue_private.plan from public,anon,authenticated;

create function renewcue_private.wa_revoke() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  delete from renewcue_private.wa_funds where user_id=old.user_id;
  delete from renewcue_private.wa_challenges where user_id=old.user_id or phone=old.phone_e164;
  update renewcue_private.wa_settings set revoked_at=now() where user_id=old.user_id;
  return null;
end $$;
revoke all on function renewcue_private.wa_revoke() from public,anon,authenticated;
create trigger wa_off after update on public.phone_verifications for each row
  when (new.consented_at is null or new.verified_at is distinct from old.verified_at or new.phone_e164<>old.phone_e164)
  execute function renewcue_private.wa_revoke();
create trigger wa_removed after delete on public.phone_verifications
  for each row execute function renewcue_private.wa_revoke();

-- No client can directly opt back in, including through an old cached client.
create or replace function public.whatsapp_consent(agree boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or agree is distinct from false then raise exception 'Inbound verification required'; end if;
  update public.phone_verifications set consented_at=null where user_id=auth.uid();
  delete from renewcue_private.wa_challenges where user_id=auth.uid();
end $$;

-- The Edge Function derives account_id from Auth, never the request body.
create function public.wa_manage(account_id uuid,operation text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.phone_verifications; w renewcue_private.wa_settings; f renewcue_private.wa_funds;
  active boolean; due_id uuid; ticket uuid;
begin
  if account_id is null then raise exception 'Missing account'; end if;
  perform pg_advisory_xact_lock(hashtextextended(account_id::text,42));
  if operation='begin' then
    if payload->'consent' is distinct from 'true'::jsonb then raise exception 'Consent required'; end if;
    if exists(select from renewcue_private.wa_challenges where user_id=account_id and issued>now()-interval '45 seconds')
      then return '{"state":"cooldown"}'; end if;
    delete from renewcue_private.wa_challenges where issued<=now()-interval '10 minutes';
    insert into renewcue_private.wa_challenges(user_id,phone,digest)
      values(account_id,payload->>'phone',payload->>'digest') on conflict(user_id) do update
      set phone=excluded.phone,digest=excluded.digest,issued=now(),request_id=excluded.request_id
      returning request_id into ticket;
    return jsonb_build_object('state','pending','ticket',ticket);
  elsif operation='cancel' or operation='disconnect' then
    delete from renewcue_private.wa_challenges where user_id=account_id;
    if operation='disconnect' then
      update public.phone_verifications set consented_at=null where user_id=account_id;
      delete from public.phone_verifications where user_id=account_id;
    end if;
  elsif operation='preferences' then
    if not exists(select from public.phone_verifications where user_id=account_id
      and verified_at is not null and consented_at is not null for update) then raise exception 'Not connected'; end if;
    update renewcue_private.wa_settings set renewal=(payload->>'renewal')::boolean,
      trial=(payload->>'trial')::boolean,cutoff=(payload->>'cutoff')::boolean,
      lead=(payload->>'lead')::smallint,send_at=(payload->>'time')::time where user_id=account_id;
    if not found then raise exception 'Confirm ownership first'; end if;
  elsif operation<>'status' then raise exception 'Unknown operation';
  end if;
  select * into v from public.phone_verifications where user_id=account_id;
  select * into w from renewcue_private.wa_settings where user_id=account_id;
  active:=v.verified_at is not null and v.consented_at is not null and w.inbound_at=v.verified_at;
  if active then
    select u.* into f from renewcue_private.wa_funds u cross join renewcue_private.wa_pool g
      where u.user_id=account_id and u.phone=v.phone_e164 and u.verified_at=v.verified_at
      and least(u.remaining,g.remaining)>0 and least(u.expires,g.expires)>now()
      and least(u.micro_usd,g.micro_usd)>=u.unit_cost;
    if f.mode='test' then
      select q.id into due_id from public.reminder_jobs q join renewcue_private.plan p
      on (p.user_id,p.id,p.kind,p.due,p.deadline,p.reason)=(q.user_id,q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
      where q.user_id=account_id and q.channel='whatsapp' and q.state='pending' and q.attempts=0
      and q.scheduled_at<=now() and q.deadline>now() order by q.scheduled_at,q.id limit 1;
    end if;
  end if;
  return jsonb_build_object('connected',coalesce(active,false),'digits',right(v.phone_e164,4),
    'confirmation',w.confirmation_id,
    'pending',exists(select from renewcue_private.wa_challenges where user_id=account_id and issued>now()-interval '10 minutes'),
    'mode',f.mode,'job',due_id,'remaining',f.remaining,'renewal',coalesce(w.renewal,true),
    'trial',coalesce(w.trial,true),'cutoff',coalesce(w.cutoff,true),'lead',w.lead,'time',to_char(w.send_at,'HH24:MI'));
end $$;

-- Consume a challenge only when both the signed WhatsApp sender and nonce match.
create function public.wa_inbound(sender text,challenge text) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid; previous text; ticket uuid;
begin
  if sender is null or sender !~ '^[+][1-9][0-9]{7,14}$' then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(sender,43));
  if challenge is null then
    delete from renewcue_private.wa_challenges where phone=sender;
    update public.phone_verifications set consented_at=null where phone_e164=sender;
    return;
  end if;
  select user_id into uid from renewcue_private.wa_challenges where digest=challenge and phone=sender;
  if uid is null then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,42));
  delete from renewcue_private.wa_challenges where user_id=uid and phone=sender and digest=challenge
    and issued>now()-interval '10 minutes' returning request_id into ticket;
  if not found or exists(select from public.phone_verifications where phone_e164=sender
      and user_id<>uid and verified_at is not null) then return; end if;
  select phone_e164 into previous from public.phone_verifications where user_id=uid for update;
  if previous is distinct from sender then
    update public.phone_verifications set consented_at=null where user_id=uid;
    update public.subscriptions set whatsapp_enabled=false where user_id=uid and whatsapp_enabled;
  end if;
  insert into public.phone_verifications(user_id,phone_e164,verified_at,consented_at)
    values(uid,sender,now(),now()) on conflict(user_id) do update set
    phone_e164=excluded.phone_e164,verified_at=excluded.verified_at,consented_at=excluded.consented_at;
  insert into renewcue_private.wa_settings(user_id,inbound_at,confirmation_id) values(uid,now(),ticket)
    on conflict(user_id) do update set inbound_at=excluded.inbound_at,revoked_at=null,confirmation_id=ticket;
end $$;

-- Manual requests bind the exact account and due job. Cron has neither.
-- Serialize reservations on the shared prepaid pool and lock the matching owner too.
create function public.wa_claim(account_id uuid,requested_job uuid,reserve boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare g renewcue_private.wa_pool; item record; token uuid:=gen_random_uuid();
begin
  if reserve is null or (account_id is null)<>(requested_job is null) then return null; end if;
  select * into g from renewcue_private.wa_pool where singleton and remaining>0
    and expires>clock_timestamp() for update;
  if not found then return null; end if;
  select q.id as job,p.phone_e164 as phone,p.name,p.lang,p.reason,p.day,p.at_time,p.tz,
    f.unit_cost,f.user_id into item
    from public.reminder_jobs q join renewcue_private.plan p on
      (p.user_id,p.id,p.kind,p.due,p.deadline,p.reason)=
      (q.user_id,q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
    join public.subscriptions s on s.id=q.subscription_id and s.user_id=q.user_id
    join public.phone_verifications v on v.user_id=q.user_id and v.phone_e164=p.phone_e164
    join renewcue_private.wa_settings w on w.user_id=q.user_id and w.inbound_at=v.verified_at
    join renewcue_private.wa_funds f on f.user_id=q.user_id and f.phone=p.phone_e164 and f.verified_at=v.verified_at
    where v.consented_at is not null and f.remaining>0 and f.expires>clock_timestamp()
      and least(g.micro_usd,f.micro_usd)>=f.unit_cost
      and ((account_id is not null and q.user_id=account_id and q.id=requested_job and f.mode='test')
        or (account_id is null and f.mode='automatic' and s.source->>'testMarker' is null))
      and q.channel='whatsapp' and q.state='pending' and q.attempts=0 and q.provider_id is null
      and q.scheduled_at<=now() and q.deadline>clock_timestamp() and p.lang in ('english','hinglish')
      and not exists(select from public.reminder_jobs prior where prior.subscription_id=q.subscription_id
        and prior.channel=q.channel and prior.deadline=q.deadline and prior.reason=q.reason and prior.attempts>0)
    order by q.scheduled_at,q.id limit 1 for update of q,s,v,w,f skip locked;
  if not found then return null; end if;
  if not reserve then return '{"due":true}'; end if;
  update renewcue_private.wa_pool set remaining=remaining-1,micro_usd=micro_usd-item.unit_cost where singleton;
  update renewcue_private.wa_funds set remaining=remaining-1,micro_usd=micro_usd-unit_cost where user_id=item.user_id;
  update public.reminder_jobs set state='processing',lease=token,
    lease_until=now()+interval '2 minutes',attempts=attempts+1 where id=item.job;
  return (to_jsonb(item)-'unit_cost'-'user_id')||jsonb_build_object('lease',token);
end $$;
revoke all on function public.wa_claim(uuid,uuid,boolean),public.wa_manage(uuid,text,jsonb),
  public.wa_inbound(text,text) from public,anon,authenticated;
grant execute on function public.wa_claim(uuid,uuid,boolean),public.wa_manage(uuid,text,jsonb),
  public.wa_inbound(text,text) to service_role;
commit;
