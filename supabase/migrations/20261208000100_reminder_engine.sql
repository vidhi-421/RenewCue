begin;

create schema if not exists renewcue_private;
revoke all on schema renewcue_private from public, anon, authenticated;

alter table public.reminder_jobs
  add column deadline timestamptz,
  add column reason text check (reason in ('cutoff','renewal','trial')),
  add column lease uuid,
  add column lease_until timestamptz,
  add column attempts integer not null default 0,
  add column provider_id text;
alter table public.reminder_jobs drop constraint reminder_jobs_user_id_subscription_id_scheduled_at_channel_key,
  add unique nulls not distinct(user_id,subscription_id,scheduled_at,channel,reason,deadline);
alter table public.reminder_deliveries add column failure_code text;
create unique index reminder_provider_id on public.reminder_jobs(provider_id) where provider_id is not null;
create index reminder_due_queue on public.reminder_jobs(channel, scheduled_at, retry_at) where state='pending';

-- Derive dates in local civil time before converting to UTC. Date-only cutoffs
-- stop at the start of that day so a late reminder cannot promise time to act.
create view renewcue_private.plan as
with anchors as (
  select s.id, s.user_id, s.name, s.amount, s.currency, s.send_time,
    coalesce(s.language,p.language) as lang, coalesce(s.lead_days,p.lead_days) as lead,
    a.reason,a.day,a.at_time,zone.name as tz, channel.kind, v.phone_e164
  from public.subscriptions s
  join public.profiles u using(user_id)
  join public.user_preferences p using(user_id)
  left join public.phone_verifications v using(user_id)
  cross join lateral (
    select * from (values
      (1,'cutoff',s.cutoff_date,s.cutoff_time,s.cutoff_timezone),
      (2,'trial',s.trial_end_date,s.trial_end_time,s.trial_end_timezone),
      (3,'renewal',s.next_charge_date,s.next_charge_time,s.next_charge_timezone)
    ) d(priority,reason,day,at_time,zone_id)
    where day is not null and (reason <> 'trial' or s.plan='trial')
    order by priority
  ) a
  join pg_catalog.pg_timezone_names zone on zone.name =
    case when a.at_time is null then u.timezone else a.zone_id end
  cross join lateral (values
    ('in_app',p.in_app_enabled),
    ('whatsapp',p.whatsapp_enabled and s.whatsapp_enabled and v.verified_at is not null and v.consented_at is not null)
  ) channel(kind,enabled)
  where channel.enabled and s.status='active'
    and coalesce(s.source->>'payment','unknown') not in ('once','prepaid','coins')
), times as (
  select *, (day + coalesce(at_time,time '00:00')) at time zone tz as deadline,
    ((day - lead::int) + coalesce(at_time,send_time)) at time zone tz as due
  from anchors
)
select * from times where deadline > now() and due < deadline;

create function renewcue_private.tick() returns void
language plpgsql set search_path = '' as $$
declare j record;
begin
  if not pg_try_advisory_xact_lock(12261208) then return; end if;
  -- Ambiguous external requests are never retried automatically.
  with expired as (
    update public.reminder_jobs set state='failed',lease=null,lease_until=null
    where state='processing' and lease_until < now() and channel='whatsapp'
    returning user_id,id,attempts
  )
  insert into public.reminder_deliveries(user_id,job_id,attempt,outcome,failure_code)
    select user_id,id,attempts,'failed','unknown_after_timeout' from expired;

  update public.reminder_jobs q set state='cancelled'
  where q.channel in ('in_app','whatsapp') and q.state='pending'
    and not exists (select from renewcue_private.plan p where
      (p.user_id,p.id,p.kind,p.due,p.deadline,p.reason) =
      (q.user_id,q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason));

  insert into public.reminder_jobs as q(user_id,subscription_id,scheduled_at,deadline,reason,language,channel)
    select user_id,id,due,deadline,reason,lang,kind from renewcue_private.plan p
    where not exists (select from public.reminder_jobs old where old.subscription_id=p.id
      and old.channel=p.kind and old.deadline=p.deadline and old.reason=p.reason
      and old.state in ('processing','sent','failed'))
    on conflict(user_id,subscription_id,scheduled_at,channel,reason,deadline) do update
      set state='pending', language=excluded.language, deadline=excluded.deadline, reason=excluded.reason
      where q.state='cancelled' or (q.state='pending' and q.language<>excluded.language);

  for j in select q.id,q.user_id,p.name,p.lang,p.reason,p.day,p.at_time,p.tz
    from public.reminder_jobs q join renewcue_private.plan p
      on (p.id,p.kind,p.due,p.deadline,p.reason)=(q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
    where q.channel='in_app' and q.state='pending' and q.scheduled_at<=now()
    order by q.scheduled_at limit 200 for update of q skip locked
  loop
    insert into public.notifications(user_id,job_id,message) values(j.user_id,j.id,
      j.name || ' · ' || case when j.lang='hinglish' then
        case j.reason when 'cutoff' then 'Isse pehle cancel karein' when 'trial' then 'Trial khatam hoga' else 'Agla AutoPay charge' end
      else case j.reason when 'cutoff' then 'Cancel before' when 'trial' then 'Trial ends' else 'Upcoming renewal' end end
      || ' · ' || j.day::text || coalesce(' ' || j.at_time::text,'') || ' (' || j.tz || ')');
    insert into public.reminder_deliveries(user_id,job_id,attempt,outcome) values(j.user_id,j.id,1,'delivered');
    update public.reminder_jobs set state='sent',attempts=1 where id=j.id;
  end loop;
end $$;

create function public.claim_autopay() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare item record; token uuid := gen_random_uuid();
begin
  select q.id as job,p.phone_e164 as phone,p.name,p.currency,p.amount,p.lang,p.reason,
    p.day,p.at_time,p.tz into item
  from public.reminder_jobs q join renewcue_private.plan p
    on (p.id,p.kind,p.due,p.deadline,p.reason)=(q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
  where q.channel='whatsapp' and q.state='pending' and q.scheduled_at<=now()
    and (q.retry_at is null or q.retry_at<=now()) and q.attempts<5
  order by q.scheduled_at limit 1 for update of q skip locked;
  if not found then return null; end if;
  update public.reminder_jobs set state='processing',lease=token,lease_until=now()+interval '2 minutes',
    attempts=attempts+1 where id=item.job;
  return to_jsonb(item)||jsonb_build_object('lease',token);
end $$;

create function public.finish_autopay(token uuid, message_id text, failure text, retryable boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.reminder_jobs%rowtype; next_try timestamptz;
begin
  select * into j from public.reminder_jobs where lease=token and state='processing' for update;
  if not found then return; end if;
  if message_id is null and retryable and j.attempts<5 then
    next_try := now()+make_interval(mins=>1 << (j.attempts-1));
    if next_try>=j.deadline then next_try:=null; end if;
  end if;
  insert into public.reminder_deliveries(user_id,job_id,attempt,outcome,failure_code)
    values(j.user_id,j.id,j.attempts,case when message_id is null then 'failed' else 'accepted' end,failure);
  update public.reminder_jobs set lease=null,lease_until=null,retry_at=next_try,provider_id=message_id,
    state=case when message_id is not null then 'sent' when next_try is not null then 'pending' else 'failed' end
    where id=j.id;
end $$;
revoke execute on function public.claim_autopay(), public.finish_autopay(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.claim_autopay(), public.finish_autopay(uuid,text,text,boolean) to service_role;
revoke execute on function renewcue_private.tick() from public,anon,authenticated;
commit;
