begin;
create table renewcue_private.whatsapp_events (
 message_id text not null, status text not null check(status in ('sent','delivered','read','failed')),
 occurred_at timestamptz not null, primary key(message_id,status)
);
revoke all on renewcue_private.whatsapp_events from public,anon,authenticated;
alter table public.reminder_jobs add column delivery_status text;
create function public.whatsapp_status(mid text, status_value text, event_time timestamptz)
returns void language plpgsql security definer set search_path='' as $$
begin
 if length(mid)>512 or event_time>now()+interval '5 minutes' then raise exception 'Invalid event'; end if;
 insert into renewcue_private.whatsapp_events values(mid,status_value,event_time) on conflict do nothing;
 update public.reminder_jobs j set delivery_status=e.status from (
 select status from renewcue_private.whatsapp_events where message_id=mid
 order by case status when 'read' then 4 when 'delivered' then 3 when 'failed' then 2 else 1 end desc limit 1
 ) e where j.provider_id=mid;
end $$;
create function renewcue_private.sync_delivery() returns trigger language plpgsql set search_path='' as $$
begin
 select status into new.delivery_status from renewcue_private.whatsapp_events where message_id=new.provider_id
 order by case status when 'read' then 4 when 'delivered' then 3 when 'failed' then 2 else 1 end desc limit 1;
 return new;
end $$;
create trigger sync_delivery before update of provider_id on public.reminder_jobs
for each row execute function renewcue_private.sync_delivery();
create function public.whatsapp_consent(agree boolean) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); phone text; confirmed timestamptz;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 if agree then
 select '+'||ltrim(u.phone,'+'),u.phone_confirmed_at into phone,confirmed from auth.users u where id=uid;
 if confirmed is null or phone is null then raise exception 'Verified phone required'; end if;
 insert into public.phone_verifications(user_id,phone_e164,verified_at,consented_at)
 values(uid,phone,confirmed,now()) on conflict(user_id) do update
 set phone_e164=excluded.phone_e164,verified_at=excluded.verified_at,consented_at=excluded.consented_at;
 else
 update public.phone_verifications set consented_at=null where user_id=uid;
 update public.user_preferences set whatsapp_enabled=false where user_id=uid;
 update public.reminder_jobs set state='cancelled' where user_id=uid and channel='whatsapp' and state='pending';
 end if;
end $$;
revoke all on function public.whatsapp_status(text,text,timestamptz),public.whatsapp_consent(boolean) from public,anon,authenticated;
grant execute on function public.whatsapp_status(text,text,timestamptz) to service_role;
grant execute on function public.whatsapp_consent(boolean) to authenticated;
create function renewcue_private.revoke_changed_phone() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.phone is distinct from old.phone then
 update public.phone_verifications set verified_at=null,consented_at=null where user_id=new.id;
 end if;
 return new;
end $$;
create trigger renewcue_phone_change after update of phone on auth.users for each row execute function renewcue_private.revoke_changed_phone();
commit;
