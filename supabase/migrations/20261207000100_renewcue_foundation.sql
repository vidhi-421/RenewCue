begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  full_name text not null check (length(btrim(full_name)) between 1 and 120),
  timezone text not null check (length(timezone) between 1 and 80),
  onboarding_completed boolean not null default false
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant all on public.profiles to service_role;
grant select on public.profiles to authenticated;
create policy read_own on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
grant insert (user_id, full_name, timezone, onboarding_completed) on public.profiles to authenticated;
create policy insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
grant update (full_name, timezone, onboarding_completed) on public.profiles to authenticated;
create policy update_own on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.user_preferences (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  language text check (language in ('english','hinglish')) not null,
  lead_days smallint check (lead_days in (1,3,7)) not null,
  email_enabled boolean not null default false,
  in_app_enabled boolean not null default false,
  whatsapp_enabled boolean not null default false
);
alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from public, anon, authenticated;
grant all on public.user_preferences to service_role;
grant select on public.user_preferences to authenticated;
create policy read_own on public.user_preferences for select to authenticated using ((select auth.uid()) = user_id);
grant insert (user_id, language, lead_days, email_enabled, in_app_enabled, whatsapp_enabled) on public.user_preferences to authenticated;
create policy insert_own on public.user_preferences for insert to authenticated with check ((select auth.uid()) = user_id);
grant update (language, lead_days, email_enabled, in_app_enabled, whatsapp_enabled) on public.user_preferences to authenticated;
create policy update_own on public.user_preferences for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  name text not null check (length(btrim(name)) between 1 and 150),
  plan text not null check (plan in ('trial','paid')),
  amount numeric(14,2) check (amount >= 0 and amount <> 'NaN'),
  currency text not null check (currency in ('INR','USD','EUR','GBP')),
  frequency text check (frequency in ('weekly','monthly','quarterly','yearly')),
  status text not null check (status in ('active','paused','cancelled')),
  trial_end_date date,
  trial_end_time time,
  trial_end_timezone text,
  next_charge_date date,
  next_charge_time time,
  next_charge_timezone text,
  cutoff_date date,
  cutoff_time time,
  cutoff_timezone text,
  provider_url text check (provider_url ~* '^https?://[^[:space:]]+$'),
  source jsonb not null check (jsonb_typeof(source) = 'object' and source ? 'kind' and
    (source->>'kind' = 'manual' or (source->>'kind' = 'email' and source ?& array['sender','received','label'])) is true),
  language text check (language in ('english','hinglish')),
  lead_days smallint check (lead_days in (1,3,7)),
  send_time time not null,
  whatsapp_enabled boolean not null default false,
  unique (user_id, id),
  check ((trial_end_date is null and trial_end_time is null and trial_end_timezone is null)
    or (trial_end_date is not null and trial_end_timezone is not null)),
  check ((next_charge_date is null and next_charge_time is null and next_charge_timezone is null)
    or (next_charge_date is not null and next_charge_timezone is not null)),
  check ((cutoff_date is null and cutoff_time is null and cutoff_timezone is null)
    or (cutoff_date is not null and cutoff_timezone is not null))
);
alter table public.subscriptions enable row level security;
revoke all on public.subscriptions from public, anon, authenticated;
grant all on public.subscriptions to service_role;
grant select on public.subscriptions to authenticated;
create policy read_own on public.subscriptions for select to authenticated using ((select auth.uid()) = user_id);
grant insert (user_id, name, plan, amount, currency, frequency, status, trial_end_date, trial_end_time, trial_end_timezone, next_charge_date, next_charge_time, next_charge_timezone, cutoff_date, cutoff_time, cutoff_timezone, provider_url, source, language, lead_days, send_time, whatsapp_enabled) on public.subscriptions to authenticated;
create policy insert_own on public.subscriptions for insert to authenticated with check ((select auth.uid()) = user_id);
grant update (name, plan, amount, currency, frequency, status, trial_end_date, trial_end_time, trial_end_timezone, next_charge_date, next_charge_time, next_charge_timezone, cutoff_date, cutoff_time, cutoff_timezone, provider_url, source, language, lead_days, send_time, whatsapp_enabled) on public.subscriptions to authenticated;
create policy update_own on public.subscriptions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant delete on public.subscriptions to authenticated;
create policy delete_own on public.subscriptions for delete to authenticated using ((select auth.uid()) = user_id);

create table public.subscription_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  subscription_id uuid not null,
  event_text text not null,
  foreign key (user_id, subscription_id) references public.subscriptions(user_id, id) on delete cascade
);
alter table public.subscription_history enable row level security;
revoke all on public.subscription_history from public, anon, authenticated;
grant all on public.subscription_history to service_role;
grant select on public.subscription_history to authenticated;
create policy read_own on public.subscription_history for select to authenticated using ((select auth.uid()) = user_id);

create table public.reminder_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  subscription_id uuid not null,
  scheduled_at timestamptz not null,
  language text check (language in ('english','hinglish')) not null,
  channel text not null check (channel in ('email','in_app','whatsapp')),
  state text not null default 'pending' check (state in ('pending','processing','sent','failed','cancelled')),
  retry_at timestamptz,
  foreign key (user_id, subscription_id) references public.subscriptions(user_id, id) on delete cascade,
  unique (user_id, id),
  unique (user_id, subscription_id, scheduled_at, channel)
);
alter table public.reminder_jobs enable row level security;
revoke all on public.reminder_jobs from public, anon, authenticated;
grant all on public.reminder_jobs to service_role;
grant select on public.reminder_jobs to authenticated;
create policy read_own on public.reminder_jobs for select to authenticated using ((select auth.uid()) = user_id);

create table public.reminder_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  job_id uuid not null,
  attempt integer not null check (attempt > 0),
  outcome text not null check (outcome in ('accepted','delivered','failed')),
  foreign key (user_id, job_id) references public.reminder_jobs(user_id, id) on delete cascade,
  unique (user_id, job_id, attempt)
);
alter table public.reminder_deliveries enable row level security;
revoke all on public.reminder_deliveries from public, anon, authenticated;
grant all on public.reminder_deliveries to service_role;
grant select on public.reminder_deliveries to authenticated;
create policy read_own on public.reminder_deliveries for select to authenticated using ((select auth.uid()) = user_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  job_id uuid not null,
  message text not null,
  is_read boolean not null default false,
  foreign key (user_id, job_id) references public.reminder_jobs(user_id, id) on delete cascade,
  unique (user_id, job_id)
);
alter table public.notifications enable row level security;
revoke all on public.notifications from public, anon, authenticated;
grant all on public.notifications to service_role;
grant select on public.notifications to authenticated;
create policy read_own on public.notifications for select to authenticated using ((select auth.uid()) = user_id);
grant update (is_read) on public.notifications to authenticated;
create policy update_own on public.notifications for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table public.email_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  state text not null default 'pending' check (state in ('pending','confirmed','dismissed'))
);
alter table public.email_reviews enable row level security;
revoke all on public.email_reviews from public, anon, authenticated;
grant all on public.email_reviews to service_role;
grant select on public.email_reviews to authenticated;
create policy read_own on public.email_reviews for select to authenticated using ((select auth.uid()) = user_id);

create table public.mailbox_connections (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  address text not null
);
alter table public.mailbox_connections enable row level security;
revoke all on public.mailbox_connections from public, anon, authenticated;
grant all on public.mailbox_connections to service_role;
grant select on public.mailbox_connections to authenticated;
create policy read_own on public.mailbox_connections for select to authenticated using ((select auth.uid()) = user_id);

create table public.phone_verifications (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  phone_e164 text not null check (phone_e164 ~ '^[+][1-9][0-9]{6,14}$'),
  verified_at timestamptz,
  consented_at timestamptz
);
alter table public.phone_verifications enable row level security;
revoke all on public.phone_verifications from public, anon, authenticated;
grant all on public.phone_verifications to service_role;
grant select on public.phone_verifications to authenticated;
create policy read_own on public.phone_verifications for select to authenticated using ((select auth.uid()) = user_id);

create index subscriptions_by_status on public.subscriptions(user_id, status);
create index history_by_service on public.subscription_history(user_id, subscription_id, created_at desc);
create index jobs_due on public.reminder_jobs(scheduled_at) where state = 'pending';
create index reviews_by_owner on public.email_reviews(user_id, state);
create index notifications_by_owner on public.notifications(user_id, created_at desc);

commit;
