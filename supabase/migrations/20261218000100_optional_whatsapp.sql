begin;
-- Keep the existing schedule, leases, retry history and signed status handler.
create function renewcue_private.sync_channel() returns trigger language plpgsql security definer set search_path='' as $$
declare enabled boolean:=new.consented_at is not null and new.verified_at is not null;
begin
 if enabled and new.phone_e164 !~ '^\+[1-9][0-9]{7,14}$' then raise exception 'Invalid verified number'; end if;
 update public.user_preferences set whatsapp_enabled=enabled where user_id=new.user_id;
 if not enabled then
   update public.subscriptions set whatsapp_enabled=false where user_id=new.user_id and whatsapp_enabled;
   update public.reminder_jobs set state='cancelled' where user_id=new.user_id and channel='whatsapp' and state='pending';
 end if;
 return new;
end $$;
create trigger sync_channel after insert or update of verified_at,consented_at on public.phone_verifications
for each row execute function renewcue_private.sync_channel();

alter table public.reminder_jobs drop constraint reminder_jobs_reason_check,
 add constraint reminder_jobs_reason_check check(reason in ('trial','renewal','cutoff','price'));
create table renewcue_private.price_alert (
 id uuid primary key references public.subscriptions(id) on delete cascade,
 due timestamptz not null, amount numeric not null
);
create function renewcue_private.price_alert_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from renewcue_private.price_alert where id=new.id;
 if new.amount>old.amount and new.whatsapp_enabled and old.whatsapp_enabled
 and new.status='active' and old.status='active' and new.plan='paid' and old.plan='paid'
 and new.currency=old.currency and new.name=old.name and new.frequency=old.frequency
 and new.source->>'payment'='recurring' and old.source->>'payment'='recurring'
 and new.source->'customInterval' is not distinct from old.source->'customInterval'
 and exists(select from public.phone_verifications v where v.user_id=new.user_id and v.consented_at is not null and v.verified_at is not null)
 then insert into renewcue_private.price_alert values(new.id,now(),new.amount); end if;
 return new;
end $$;
create trigger price_alert_changed after update on public.subscriptions for each row
 when (new.amount is distinct from old.amount or new.status is distinct from old.status or new.whatsapp_enabled is distinct from old.whatsapp_enabled or new.frequency is distinct from old.frequency or new.currency is distinct from old.currency or new.plan is distinct from old.plan or new.name is distinct from old.name or new.source->'customInterval' is distinct from old.source->'customInterval' or new.source->>'payment' is distinct from old.source->>'payment')
 execute function renewcue_private.price_alert_changed();

alter view renewcue_private.plan rename to dated_plan;
create view renewcue_private.plan as
 select * from renewcue_private.dated_plan
 union all
 select s.id,s.user_id,s.name,s.amount,s.currency,s.send_time,'english',1,
 'price',(a.due at time zone u.timezone)::date,null::time,u.timezone,'whatsapp',v.phone_e164,
 a.due+interval '24 hours',a.due
 from renewcue_private.price_alert a join public.subscriptions s on s.id=a.id
 join public.profiles u using(user_id) join public.user_preferences p using(user_id)
 join public.phone_verifications v using(user_id)
 where s.status='active' and s.whatsapp_enabled and p.whatsapp_enabled and v.verified_at is not null
 and v.consented_at is not null and s.amount=a.amount and a.due+interval '24 hours'>now();

-- Outbound allowance is zero until explicitly funded in message units by the operator.
create table renewcue_private.send_allowance(singleton boolean primary key check(singleton),remaining integer not null check(remaining>=0));
insert into renewcue_private.send_allowance values(true,0);
create function public.claim_kapso(recipient text) returns jsonb language plpgsql security definer set search_path='' as $$
declare item record; token uuid:=gen_random_uuid();
begin
 if not exists(select from renewcue_private.send_allowance where remaining>0 for update) then return null; end if;
 select q.id as job,p.phone_e164 as phone,p.name,p.lang,p.reason,p.day,p.at_time,p.tz into item
 from public.reminder_jobs q join renewcue_private.plan p
 on (p.id,p.kind,p.due,p.deadline,p.reason)=(q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
 where q.channel='whatsapp' and q.state='pending' and q.scheduled_at<=now()
 and (recipient is null or p.phone_e164=recipient)
 and (q.retry_at is null or q.retry_at<=now()) and q.attempts<5
 order by q.scheduled_at limit 1 for update of q skip locked;
 if not found then return null; end if;
 update renewcue_private.send_allowance set remaining=remaining-1 where singleton;
 update public.reminder_jobs set state='processing',lease=token,lease_until=now()+interval '2 minutes',
 attempts=attempts+1 where id=item.job;
 return to_jsonb(item)||jsonb_build_object('lease',token);
end $$;
revoke all on function public.claim_kapso(text) from public,anon,authenticated;
grant execute on function public.claim_kapso(text) to service_role;
commit;
