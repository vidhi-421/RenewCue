# RenewCue deployment checkpoint

WHATSAPP_ENABLED must remain false. No production migrations or real messaging tests have been performed. Gmail OAuth and Resend remain deferred. This file consolidates the older deployment notes.

## First manual action — read-only database inspection

Open SQL Editor in renew, project gjwlfmgxxlqvhmxadspl. Run these queries and provide the results privately. They contain schema metadata and aggregate counts, not tokens or personal rows.

```sql
begin read only;
select version,name from supabase_migrations.schema_migrations order by version;
select table_name,column_name,data_type,is_nullable,column_default
from information_schema.columns where table_schema='public' order by table_name,ordinal_position;
select conrelid::regclass as relation,conname,pg_get_constraintdef(oid) as definition
from pg_constraint where connamespace='public'::regnamespace;
select tablename,indexname,indexdef from pg_indexes where schemaname='public';
select tablename,rowsecurity from pg_tables where schemaname='public';
select * from pg_policies where schemaname='public';
select grantee,table_name,privilege_type from information_schema.role_table_grants
where table_schema='public' and grantee in ('anon','authenticated','service_role');
select grantee,table_name,column_name,privilege_type from information_schema.column_privileges
where table_schema='public' and grantee in ('anon','authenticated');
select count(*) as subscriptions,count(distinct user_id) as owners from public.subscriptions;
select extname from pg_extension where extname in ('pg_cron','pg_net','supabase_vault');
rollback;
```

Counts and policy definitions cannot prove live cross-account isolation. Two independently authenticated accounts must still test reads, updates and deletes against each other's records without sharing credentials.

## Migration approval and deployment order

Compare the results with the foundation file before any changes. Never execute 20261207000100_renewcue_foundation.sql again. If its schema matches and only its ledger entry is missing, request approval for history repair. With the CLI linked to the correct project, run `npx.cmd supabase migration repair 20261207000100 --status applied --linked`, then `npx.cmd supabase migration list --linked`. Repair changes database metadata and requires approval too.

After review and explicit approval, enable Cron, pg_net and Vault and execute the complete existing files in this order, once each in SQL Editor:

1. supabase/migrations/20261208000100_reminder_engine.sql
2. supabase/migrations/20261208000200_schedule_reminders.sql
3. supabase/migrations/20261208000300_whatsapp_status.sql

Confirm their objects before marking each corresponding version applied with migration repair. Do not use db push until history is reconciled. The Cron migration starts in-app scheduling immediately, so review that activation as part of approval. Cron has not been validated on a Cron-enabled local database.

## Phone verification without a paid commitment

Supabase supports Vonage and MessageBird as alternatives to Twilio. Investigate trial eligibility, recipient restrictions and India SMS requirements directly with the provider before configuring anything. No universally free production SMS service or current free allowance has been verified. Do not upgrade or purchase services now. Keep existing email/password login while phone verification is unavailable. Email verification does not establish phone ownership.

Source: https://supabase.com/docs/guides/auth/phone-login

For a future supported provider, enter credentials only in Supabase Auth configuration. Enable phone confirmation, six-digit codes, 300-second expiry, at least 60-second resend interval and server-enforced SMS/verification rate limits. The settings form uses Auth phone_change endpoints. Live OTP expiration, replay, cooldown and delivery remain untested until an actual provider is available. Do not configure fixed test codes as evidence of real verification.

## Meta and Edge Functions

Wait for Business Portfolio eligibility. Obtain WABA ID, registered sender phone ID, app secret, webhook verification token, system-user messaging token and approved templates. Keep secrets out of Git and VITE variables.

Worker secrets: WORKER_TOKEN, META_PHONE_NUMBER_ID, META_ACCESS_TOKEN, GRAPH_VERSION, META_TEMPLATES and WHATSAPP_ENABLED=false. Webhook secrets: META_APP_SECRET, META_VERIFY_TOKEN, META_WABA_ID and META_PHONE_NUMBER_ID. Built-in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required. Template mapping and parameters are in supabase/REMINDERS.md.

After approval and migrations, deploy autopay and whatsapp-webhook with `npx.cmd supabase functions deploy FUNCTION_NAME --project-ref gjwlfmgxxlqvhmxadspl --no-verify-jwt`. Each handler performs its own authentication. Register the webhook URL ending /functions/v1/whatsapp-webhook and subscribe to messages status events. Validate signature rejection and persistent events before delivery testing.

Do not add renewcue_worker_token to Vault or set WHATSAPP_ENABLED=true until explicitly authorized. To stop Cron use `select cron.unschedule('renewcue-minute');` only with approval. A message already submitted cannot be recalled.

## Test evidence and remaining gates

Run `node supabase/tests/http.mjs` for HTTP Request/Response handler and SDK failure contracts using isolated fixtures. This is not a network-server, deployed Edge runtime or successful OTP/delivery test. Existing disposable database tests cover migration execution and status deduplication separately.

Remaining gates include live schema comparison, two-account isolation, production runtime validation, real OTP tests, successful persistent webhook integration and opt-out during concurrent delivery. Review all phone removal/re-enable paths and authenticated settings hydration before enabling production messaging. No deployment readiness claim is made.
