begin;
-- Only a current OAuth grant can own a queue. Deleting the grant clears consent and evidence.
create table public.gmail_scans (
  owner_id uuid primary key,
  kind text not null default 'grant' check(kind='grant'),
  foreign key(owner_id,kind) references public.gmail_private(owner_id,kind) on delete cascade,
  consented_at timestamptz not null default now(),
  due_at timestamptz not null default now(),
  scanned_at timestamptz,
  lease uuid,
  failed boolean not null default false,
  inbox jsonb
);
alter table public.gmail_scans enable row level security;
revoke all on public.gmail_scans from public,anon,authenticated;
grant select,insert,update,delete on public.gmail_scans to service_role;
create index gmail_scans_due on public.gmail_scans(due_at);
create function public.claim_gmail_scan() returns jsonb
language sql security invoker set search_path='' as $$
  update public.gmail_scans s set lease=gen_random_uuid(),due_at=now()+interval '10 minutes'
  where owner_id=(select owner_id from public.gmail_scans where due_at<=now()
    order by due_at limit 1 for update skip locked)
  returning to_jsonb(s)
$$;
revoke all on function public.claim_gmail_scan() from public,anon,authenticated;
grant execute on function public.claim_gmail_scan() to service_role;
-- A reconnected grant must never inherit earlier consent.
create function renewcue_private.clear_gmail_scan() returns trigger
language plpgsql set search_path='' as $$
begin
  delete from public.gmail_scans where owner_id=new.owner_id;
  return new;
end $$;
create trigger reset_mail_consent after update of encrypted on public.gmail_private
for each row when (new.kind='grant') execute function renewcue_private.clear_gmail_scan();
revoke all on function renewcue_private.clear_gmail_scan() from public,anon,authenticated;
commit;
