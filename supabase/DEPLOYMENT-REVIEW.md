# Deployment review

Production remains unchanged. WHATSAPP_ENABLED must remain false.

## Read-only preflight

Run in the renew project SQL Editor and retain the results privately:

```sql
select version, name from supabase_migrations.schema_migrations order by version;
select count(*) subscriptions, count(distinct user_id) owners from public.subscriptions;
select tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname='public' order by tablename,policyname;
select grantee,table_name,privilege_type from information_schema.role_table_grants
where table_schema='public' and grantee in ('anon','authenticated')
order by table_name,grantee,privilege_type;
select extname from pg_extension where extname in ('pg_cron','pg_net','supabase_vault');
```

Counts alone cannot prove cross-account isolation. Actual authenticated requests from two accounts remain required. Never share session tokens.

## Execution order for approval

1. Compare the live foundation schema, constraints, grants and policies with 20261207000100_renewcue_foundation.sql. Stop on differences.
2. If the foundation matches and its version is absent, use the README migration repair command. This records history without executing foundation SQL.
3. Enable Cron, pg_net and Vault. Check the two pending migration files against the actual live schema.
4. Execute the entire contents of 20261208000100_reminder_engine.sql once in SQL Editor.
5. Execute the entire contents of 20261208000200_schedule_reminders.sql once in SQL Editor.
6. Record each manually applied version using migration repair --status applied --linked, only after confirming its objects exist. Recheck migration list. Never run db push while an applied file remains unrecorded.
7. Keep the worker disabled and do not create renewcue_worker_token in Vault until production delivery is authorized.

The Cron migration has not been executed against a Cron-enabled database. Edge runtime deployment remains untested. Engine tests use disposable PGlite; worker tests use mocked HTTP.

## Remaining implementation

The Meta signature helper validates raw request bytes using Web Crypto. An HTTP webhook handler, idempotent persistent status updates, timestamp ordering and handling status events arriving before the send response still need implementation. Do not configure a Meta callback yet.

Phone verification requires an authenticated challenge endpoint, rate limiting, expiring hashed codes, attempt limits and a configured delivery provider. A successful OTP must be tied to the current account and exact phone number. Consent must be recorded separately. Do not mark phone_verifications verified based on frontend input.
