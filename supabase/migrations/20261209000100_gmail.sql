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
update public.user_preferences set email_enabled=false,in_app_enabled=false where email_enabled or in_app_enabled;
alter table public.user_preferences add constraint whatsapp_only check(not email_enabled and not in_app_enabled);
create function renewcue_private.remove_message_events() returns trigger language plpgsql security definer set search_path='' as $
begin
 delete from renewcue_private.whatsapp_events where message_id=old.provider_id;
 return old;
end $;
create trigger remove_message_events after delete on public.reminder_jobs for each row when (old.provider_id is not null) execute function renewcue_private.remove_message_events();
commit;
