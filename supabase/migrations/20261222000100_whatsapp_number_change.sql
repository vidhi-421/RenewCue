begin;

-- NULL is non-transferable. Only the operator can approve a region covered
-- by the funded maximum utility rate. A manual test always stays number-bound.
alter table renewcue_private.wa_funds add column transfer_prefix text
  check (transfer_prefix is null or (mode='automatic'
    and transfer_prefix ~ '^[+][1-9][0-9]{0,6}$' and starts_with(phone,transfer_prefix)));

create or replace function public.wa_inbound(sender text,challenge text) returns void
language plpgsql security definer set search_path='' as $$
declare
  uid uuid;
  ticket uuid;
  old_phone public.phone_verifications;
  funds renewcue_private.wa_funds;
  verified timestamptz;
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
    and issued>clock_timestamp()-interval '10 minutes' returning request_id into ticket;
  if not found or exists(select from public.phone_verifications where phone_e164=sender
      and user_id<>uid and verified_at is not null) then return; end if;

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
end $$;
revoke all on function public.wa_inbound(text,text) from public,anon,authenticated;
grant execute on function public.wa_inbound(text,text) to service_role;
commit;
