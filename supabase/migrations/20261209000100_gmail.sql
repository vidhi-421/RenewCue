begin;
create table public.gmail_private (
 owner_id uuid references auth.users(id) on delete cascade,
 kind text check(kind in ('state','grant')),
 encrypted jsonb not null,
 primary key(owner_id,kind)
);
alter table public.gmail_private enable row level security;
revoke all on public.gmail_private from public, anon, authenticated;
grant select,insert,update,delete on public.gmail_private to service_role;
create unique index subscriptions_import_once on public.subscriptions(user_id,(source->>'importKey')) where source->>'importKey' is not null;
-- Gmail storage must not change existing reminder preferences or message logs.
commit;
