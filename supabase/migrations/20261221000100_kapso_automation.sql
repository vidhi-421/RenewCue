begin;
-- Separate, non-renewing allowance. Deploying this migration never funds a send.
alter table renewcue_private.send_allowance
  add column test_job uuid,
  add column auto_remaining integer not null default 0 check(auto_remaining between 0 and 30),
  add column auto_until timestamptz,
  add constraint auto_funding check(auto_remaining=0 or
    (remaining=0 and test_job is not null and owner_id is not null and phone is not null
      and auto_until is not null and isfinite(auto_until)));

create function renewcue_private.revoke_auto() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update renewcue_private.send_allowance set auto_remaining=0,auto_until=null
    where owner_id=old.user_id;
  return null;
end $$;
revoke all on function renewcue_private.revoke_auto() from public,anon,authenticated;
create trigger revoke_auto after update on public.phone_verifications
for each row when (new.consented_at is null or new.verified_at is null
  or new.phone_e164 is distinct from old.phone_e164)
execute function renewcue_private.revoke_auto();
create trigger remove_auto after delete on public.phone_verifications
for each row execute function renewcue_private.revoke_auto();

-- Only the service worker can claim. The test job must have a matched receipt.
create function public.automatic_kapso(account_id uuid,recipient text,take_job boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a renewcue_private.send_allowance; item record; token uuid:=gen_random_uuid();
begin
  if take_job is null or (take_job and account_id is not null) then return null; end if;
  select b.* into a from renewcue_private.send_allowance b
    join public.phone_verifications v on v.user_id=b.owner_id and v.phone_e164=b.phone
    join public.reminder_jobs t on t.id=b.test_job and t.user_id=b.owner_id
    where b.singleton and b.phone=recipient and (account_id=b.owner_id or account_id is null)
      and v.verified_at is not null and v.consented_at is not null
      and b.remaining=0 and b.auto_remaining>0 and b.auto_until>clock_timestamp()
      and t.channel='whatsapp' and t.state='sent' and t.attempts=1
      and t.delivery_status in ('delivered','read') and exists (
        select from renewcue_private.whatsapp_events e
        where e.message_id=t.provider_id and e.status in ('delivered','read'))
    for update of v,b;
  if not found then return null; end if;
  select q.id as job,p.phone_e164 as phone,p.name,p.lang,p.reason,p.day,p.at_time,p.tz into item
    from public.reminder_jobs q join renewcue_private.plan p on
      (p.user_id,p.id,p.kind,p.due,p.deadline,p.reason)=
      (q.user_id,q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
    join public.subscriptions s on s.id=q.subscription_id and s.user_id=q.user_id
    where q.user_id=a.owner_id and p.phone_e164=recipient and q.channel='whatsapp'
      and s.whatsapp_enabled and s.source->>'testMarker' is null
      and q.reason in ('trial','renewal','cutoff') and q.state='pending'
      and q.scheduled_at<=now() and q.deadline>now() and q.attempts=0
      and q.provider_id is null and p.lang in ('english','hinglish')
    order by q.scheduled_at,q.id limit 1 for update of q skip locked;
  if not take_job then
    return jsonb_build_object('remaining',a.auto_remaining,'expires',a.auto_until,'due',found);
  end if;
  if not found then return null; end if;
  -- Reserve one unit even on timeout. Never retry ambiguous acceptance.
  update renewcue_private.send_allowance set auto_remaining=auto_remaining-1
    where singleton and auto_remaining>0 and auto_until>clock_timestamp();
  if not found then return null; end if;
  update public.reminder_jobs set state='processing',lease=token,
    lease_until=now()+interval '2 minutes',attempts=attempts+1 where id=item.job;
  return to_jsonb(item)||jsonb_build_object('lease',token);
end $$;
revoke all on function public.automatic_kapso(uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.automatic_kapso(uuid,text,boolean) to service_role;
commit;
