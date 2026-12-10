# RenewCue backend handoff

## Current non-integration verification

Local production build and TypeScript pass. Focused tests pass for calendar forecasts, custom interval codec persistence, price comparison, account deletion rejection, disposable-database RLS isolation and reminder scheduling/deduplication/retries. These results do not establish live schema compatibility or deployed runtime success. Main build chunk exceeds 500 kB, a performance warning.

Production deployment is blocked pending approval and live schema comparison. Do not repeat Management API authentication attempts. Preserve the existing foundation and all user data. The migration 20261209000100_gmail.sql currently contains invalid single-dollar function delimiters and disables email/in-app preferences. Do not apply it. Gmail and WhatsApp are excluded from current work; their older instructions below are archival, not activation instructions.

Account deletion remains disabled pending staging success and verified cascade cleanup. Its cleanup currently depends on gmail_private and remote grant revocation, so it cannot be claimed deployment-ready without that schema and failure-path validation. Do not remove this dependency by skipping cleanup.

Before any approved production writes, take an encrypted consistent schema/data backup outside Git and verify restoration in isolation. Compare columns, constraints, grants, RLS, triggers and functions. Reconcile only the missing foundation ledger entry, never replay foundation SQL. Review migration hashes and conflicts together before approval.

Cron activation requires pg_cron, pg_net and Vault. Apply the engine only after schema comparison; schedule last. Keep WHATSAPP_ENABLED=false and renewcue_worker_token absent. The job still generates in-app notifications when preferences permit. Inspect cron.job_run_details after two scheduled ticks and confirm no duplicate jobs/notifications. Actual Cron execution remains untested because the local disposable database lacks these extensions.

Rollback starts by unscheduling renewcue-minute and keeping external delivery disabled. Preserve new logs/tables while investigating; use reviewed forward fixes. Restoring a backup or dropping columns can lose subsequent writes and requires explicit approval. UI hosting is out of scope.

Outstanding verification includes live subscription/custom interval/price history/OCR persistence, real two-account isolation, OCR duplicate uniqueness, trial UI, Ask Cue and cancellation links. Existing local tests do not replace those checks.

No production changes have been executed. WHATSAPP_ENABLED=false. Keep ACCOUNT_DELETION_ENABLED=false until deletion tests pass on staging.

1. Compare migration history and schema with NEXT-STEPS.md. Back up first. Never replay the existing foundation. In staging apply missing engine, WhatsApp status, then 20261209000100_gmail.sql before enabling the schedule. The Gmail migration also disables email and in-app delivery preferences and removes linked WhatsApp event records when jobs are deleted. Review the preference change before applying. If using ordered migrations, defer Cron activation until all schema checks pass.
2. Configure Supabase Auth site URL and allow the exact frontend origin with trailing slash for signup and password recovery. Enable confirmed email and configure authenticated SMTP for Auth only. Test confirmation and reset links. No reminder emails.
3. Set Edge secrets APP_ORIGIN (HTTPS origin without trailing slash), GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET and GMAIL_KEY_BASE64 (32 random bytes encoded in base64, backed up privately). Register APP_ORIGIN/gmail-callback.html as the Google web redirect with Gmail read-only access. Serve that static file directly, preserve popup opener access and exclude OAuth query strings from logs. Never put server credentials in VITE variables.
4. Deploy gmail and delete-account with Supabase CLI functions deploy, using --no-verify-jwt only with the included Auth user checks. Both use platform SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Verify two-account isolation, revoked grants, replay rejection, duplicate imports, account deletion and cascades in staging. Enable deletion only after verification. Gmail scans run on demand in batches of ten. OCR loads English data and worker assets on demand. Test CSP and real screenshots before release.
5. Follow META-TEST.md for autopay and whatsapp-webhook secrets. Deploy with their own worker-token/signature verification. Keep the worker Vault secret absent and production delivery disabled. No SMS provider. Real WhatsApp-only enrollment and approved templates remain prerequisites. Enable pg_cron, pg_net and Vault, check the schedule project URL and apply schedule migration once after review. Confirm a single renewcue-minute job. Stop with select cron.unschedule('renewcue-minute'); if needed.
6. Local diagnostic stopped before HTTP because the saved WABA ID failed the 5–25 digit check. To replace only that value locally run powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 FixWaba. This does not send or validate online. Keep the existing token unless Meta reports expiry.

## Delivery gate
Before scheduling, verify pg_cron, pg_net and Vault on staging. The scheduler requires Vault renewcue_project_ref matching the current 20-character Supabase project reference. Keep renewcue_worker_token absent and WHATSAPP_ENABLED=false. Without both Vault entries the minute job can plan reminders but cannot dispatch HTTP. Verify exactly one job with select jobid,active from cron.job where jobname='renewcue-minute'. Never point staging at production. A LIVE sender is ineligible for sandbox testing.
