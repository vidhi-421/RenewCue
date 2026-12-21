begin;
-- Owner-visible outcomes contain neither the nonce nor another account's identity.
alter table renewcue_private.wa_settings add column link_error text;
create table renewcue_private.wa_dates(
  user_id uuid not null, subscription_id uuid not null,
  reason text not null check(reason in ('renewal','trial','cutoff')),
  deadline timestamptz not null, due timestamptz not null check(due<deadline),
  primary key(user_id,subscription_id,reason),
  foreign key(user_id,subscription_id) references public.subscriptions(user_id,id) on delete cascade
);
revoke all on renewcue_private.wa_dates from public,anon,authenticated,service_role;

-- An override is valid for only this event. Other channels retain their own due date.
alter view renewcue_private.plan rename to channel_plan;
create view renewcue_private.plan as
select p.id,p.user_id,p.name,p.amount,p.currency,p.send_time,p.lang,p.lead,p.reason,
  p.day,p.at_time,p.tz,p.kind,p.phone_e164,p.deadline,coalesce(d.due,p.due) as due
from renewcue_private.channel_plan p left join renewcue_private.wa_dates d
on p.kind='whatsapp' and (d.user_id,d.subscription_id,d.reason,d.deadline)=(p.user_id,p.id,p.reason,p.deadline);
revoke all on renewcue_private.plan from public,anon,authenticated;

create function public.wa_receive(sender text,challenge text) returns text
language plpgsql security definer set search_path='' as $$
declare
  uid uuid; ticket uuid; conflicting uuid; result text;
  old_phone public.phone_verifications; funds renewcue_private.wa_funds;
  verified timestamptz; c renewcue_private.wa_challenges;
begin
  if sender is null or sender !~ '^[+][1-9][0-9]{7,14}$' then return 'invalid'; end if;
  perform pg_advisory_xact_lock(hashtextextended(sender,43));
  if challenge is null then
    delete from renewcue_private.wa_challenges where phone=sender;
    update public.phone_verifications set consented_at=null where phone_e164=sender;
    return 'stopped';
  end if;
  select user_id into uid from renewcue_private.wa_challenges where digest=challenge;
  if uid is null then return 'unknown_or_replayed'; end if;
  perform pg_advisory_xact_lock(hashtextextended(uid::text,42));
  select * into c from renewcue_private.wa_challenges where user_id=uid and digest=challenge for update;
  if not found then return 'unknown_or_replayed'; end if;
  ticket:=c.request_id;
  if c.issued<=clock_timestamp()-interval '10 minutes' then result:='expired';
  elsif c.phone<>sender then result:='sender_mismatch';
  else
    select user_id into conflicting from public.phone_verifications
      where phone_e164=sender and user_id<>uid and verified_at is not null for update;
    if conflicting is not null and not exists(
      select from renewcue_private.send_allowance a
        where a.owner_id=conflicting and a.phone=sender and a.remaining=0
        and not exists(select from renewcue_private.wa_settings w where w.user_id=conflicting and w.inbound_at is not null)
        and not exists(select from renewcue_private.wa_funds f where f.user_id=conflicting)
    ) then result:='already_linked'; end if;
  end if;
  if result is not null then
    if result<>'sender_mismatch' then
      delete from renewcue_private.wa_challenges where user_id=uid and request_id=ticket;
    end if;
    insert into renewcue_private.wa_settings(user_id,link_error) values(uid,result)
      on conflict(user_id) do update set link_error=excluded.link_error;
    return result;
  end if;

  delete from renewcue_private.wa_challenges where user_id=uid and request_id=ticket;
  if conflicting is not null then
    -- Only the unfunded legacy fixture can be retired. Never move account data.
    update public.phone_verifications set verified_at=null,consented_at=null
      where user_id=conflicting and phone_e164=sender;
    update renewcue_private.send_allowance set owner_id=null,phone=null where owner_id=conflicting;
  end if;
  select * into old_phone from public.phone_verifications where user_id=uid for update;
  if old_phone.consented_at is not null and exists (
    select from renewcue_private.wa_settings where user_id=uid and inbound_at=old_phone.verified_at
  ) then
    -- Lock the unused balance before wa_revoke invalidates the old mapping.
    select * into funds from renewcue_private.wa_funds
      where user_id=uid and phone=old_phone.phone_e164 and verified_at=old_phone.verified_at
        and mode='automatic' and expires>clock_timestamp() and remaining>0 and micro_usd>=unit_cost
        and (phone=sender or starts_with(sender,transfer_prefix)) for update;
  elsif old_phone.phone_e164 is distinct from sender then
    -- A new owner must not inherit service selections from a legacy account.
    update public.subscriptions set whatsapp_enabled=false where user_id=uid and whatsapp_enabled;
  end if;

  verified:=clock_timestamp();
  insert into public.phone_verifications(user_id,phone_e164,verified_at,consented_at)
    values(uid,sender,verified,verified) on conflict(user_id) do update set
    phone_e164=excluded.phone_e164,verified_at=excluded.verified_at,consented_at=excluded.consented_at;
  insert into renewcue_private.wa_settings(user_id,inbound_at,confirmation_id) values(uid,verified,ticket)
    on conflict(user_id) do update set inbound_at=excluded.inbound_at,revoked_at=null,confirmation_id=ticket;

  if funds.user_id is not null then
    insert into renewcue_private.wa_funds
      (user_id,phone,verified_at,remaining,micro_usd,unit_cost,expires,mode,transfer_prefix)
    values(uid,sender,verified,funds.remaining,funds.micro_usd,funds.unit_cost,funds.expires,funds.mode,funds.transfer_prefix);
  end if;
  update renewcue_private.wa_settings set link_error=null where user_id=uid;
  return 'connected';
end $$;

-- Existing webhook instances can finish requests during the rollout.
create or replace function public.wa_inbound(sender text,challenge text) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform public.wa_receive(sender,challenge);
end $$;

create function public.wa_control(account_id uuid,operation text,payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  info jsonb; target uuid; event record; requested timestamp; due_time timestamptz;
begin
  if operation='schedule' then
    perform pg_advisory_xact_lock(hashtextextended(account_id::text,42));
    target:=(payload->>'job')::uuid;
    select q.subscription_id,q.reason,q.deadline,p.tz into event from public.reminder_jobs q
      join renewcue_private.plan p on
        (p.user_id,p.id,p.kind,p.reason,p.deadline,p.due)=(q.user_id,q.subscription_id,q.channel,q.reason,q.deadline,q.scheduled_at)
      join public.phone_verifications v on v.user_id=q.user_id and v.phone_e164=p.phone_e164
      join renewcue_private.wa_settings w on w.user_id=v.user_id and w.inbound_at=v.verified_at
      where q.id=target and q.user_id=account_id and q.channel='whatsapp' and q.state='pending'
        and q.attempts=0 and v.consented_at is not null
      for update of q,v;
    if not found then return '{"error":"changed"}'; end if;
    if payload->'when'='null'::jsonb then
      delete from renewcue_private.wa_dates where user_id=account_id
        and subscription_id=event.subscription_id and reason=event.reason;
    else
      begin
        requested:=(payload->>'when')::timestamp;
      exception when invalid_datetime_format or datetime_field_overflow then
        return '{"error":"invalid_time"}';
      end;
      due_time:=requested at time zone event.tz;
      if due_time is null or due_time<=clock_timestamp() or due_time>=event.deadline or
        due_time at time zone event.tz<>requested then return '{"error":"invalid_time"}'; end if;
      insert into renewcue_private.wa_dates values(account_id,event.subscription_id,event.reason,event.deadline,due_time)
        on conflict(user_id,subscription_id,reason) do update set deadline=excluded.deadline,due=excluded.due;
    end if;
    return '{"state":"saved"}';
  end if;
  info:=public.wa_manage(account_id,operation,payload);
  if (operation='begin' and info->>'state'='pending') or operation in ('cancel','disconnect') then
    update renewcue_private.wa_settings set link_error=null where user_id=account_id;
  end if;
  if operation='disconnect' then delete from renewcue_private.wa_dates where user_id=account_id; end if;
  if operation<>'status' then return info; end if;
  return info||jsonb_build_object(
    'issue',(select link_error from renewcue_private.wa_settings where user_id=account_id),
    'expires',(select issued+interval '10 minutes' from renewcue_private.wa_challenges where user_id=account_id),
    'times',coalesce((select jsonb_object_agg(q.id,jsonb_build_object('zone',p.tz,'custom',d.due is not null))
       from public.reminder_jobs q join renewcue_private.plan p on
       (p.user_id,p.id,p.kind,p.reason,p.deadline,p.due)=(q.user_id,q.subscription_id,q.channel,q.reason,q.deadline,q.scheduled_at)
       left join renewcue_private.wa_dates d on
       (d.user_id,d.subscription_id,d.reason,d.deadline)=(q.user_id,q.subscription_id,q.reason,q.deadline)
       where q.user_id=account_id and q.channel='whatsapp' and q.state='pending'),'{}'::jsonb));
end $$;
revoke all on function public.wa_control(uuid,text,jsonb), public.wa_receive(text,text) from public,anon,authenticated;
grant execute on function public.wa_control(uuid,text,jsonb), public.wa_receive(text,text) to service_role;
commit;
