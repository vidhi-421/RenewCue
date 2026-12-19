begin;
-- Only the Edge Function may check or consume this operator-funded attempt.
-- A null job is always a preview. A changed candidate must never be substituted.
create function public.manual_kapso_test(account_id uuid, recipient text, requested_job uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare candidate uuid; claimed jsonb;
begin
  perform 1 from renewcue_private.send_allowance a
    join public.phone_verifications v on v.user_id=a.owner_id and v.phone_e164=a.phone
    where a.owner_id=account_id and a.phone=recipient and a.remaining=1
      and v.consented_at is not null and v.verified_at is not null
    for update of v,a;
  if not found then return null; end if;
  select q.id into candidate from public.reminder_jobs q
    join renewcue_private.plan p on
      (p.user_id,p.id,p.kind,p.due,p.deadline,p.reason)=
      (q.user_id,q.subscription_id,q.channel,q.scheduled_at,q.deadline,q.reason)
    where q.user_id=account_id and p.phone_e164=recipient and q.channel='whatsapp'
      and q.reason in ('renewal','trial','cutoff') and q.state='pending'
      and q.scheduled_at<=now() and q.deadline>now() and q.attempts=0
    order by q.scheduled_at,q.id limit 1 for update of q;
  if candidate is null then return null; end if;
  if requested_job is null then return jsonb_build_object('job',candidate); end if;
  if requested_job<>candidate then return null; end if;
  claimed:=public.claim_kapso(recipient);
  if (claimed->>'job')::uuid is distinct from candidate then
    raise exception 'Reminder changed';
  end if;
  return claimed;
end $$;
revoke all on function public.manual_kapso_test(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.manual_kapso_test(uuid,text,uuid) to service_role;
commit;
