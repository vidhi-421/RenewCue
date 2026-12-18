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
