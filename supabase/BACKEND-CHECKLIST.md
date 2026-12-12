# RenewCue backend handoff

See RESUME-DEPLOYMENT.md for the verified live state. Do not replay this checklist on production. The existing encrypted application backup was reused. No Gmail grants existed at rollout.

## Live project

Only gjwlfmgxxlqvhmxadspl is in scope. Preserve the existing foundation and 20261209000100_gmail.sql. Both are present. Never run them again or push the entire migration directory. Gmail is deployed, configured and protected by a server-side user check. See GMAIL.md. Consent and live mailbox testing remain outstanding.

PostgreSQL 17.12 and CLI session pooler access worked with the existing login and its granted postgres role. The pre-Gmail logical archive and password-free role backup are encrypted outside Git under the original Windows account. The isolated public/auth restore used the local administrator as membership grantor. It preserved all 37 tables through the Gmail migration. All 614 compared definitions and grants matched. Full platform restoration requires a compatible supabase_vault runtime. This does not affect the tested Gmail recovery scope.

## Completed rollout sequence for reference only

1. Refresh the encrypted backup before the next rollout, including new Gmail rows. Preserve the Windows-encrypted Gmail encryption key separately. Review schema drift, existing jobs, extension availability and migration history. With the verified versions still present and missing from history, use CLI migration repair --status applied for 20261207000100 and 20261209000100 only. Verify the resulting history. Do not run a general db push.
2. Apply 20261208000100_reminder_engine.sql then 20261208000300_whatsapp_status.sql individually. Verify service-only RPC grants, the Auth phone-change trigger and RLS. Record each successful version once. The scheduling migration must run last despite its filename.
3. Deploy autopay, whatsapp-webhook and delete-account separately using their JavaScript entrypoints. Each validates its own worker secret, Meta signature or Auth identity. Keep WHATSAPP_ENABLED=false and ACCOUNT_DELETION_ENABLED=false. Confirm missing credentials and unsigned requests fail closed. Before enabling account deletion verify disposable account cleanup including revocation, linked delivery events and isolation.
4. Enable pg_cron and pg_net after approval. Vault is already installed. Confirm no renewcue_worker_token exists in Vault, no existing renewcue-minute job exists and no duplicate pending records are present. Apply 20261208000200_schedule_reminders.sql once. Record the version. In-app notifications can be created even with external delivery off. Check cron.job_run_details for two successful executions and inspect duplicate counts. This job runs without the website.
5. Stop the schedule with select cron.unschedule('renewcue-minute') if necessary. Keep dispatch disabled. Use forward corrections to preserve writes. Any data restore or removal of live objects needs explicit review.

## Verification boundaries

The rollback-only isolation drill on restored PostgreSQL passed owner separation, same-owner duplicate denial, different-owner reuse, three distinct renewal/trial/cutoff notifications after two ticks, Kolkata timing, and test user deletion with Gmail and subscription cascades. Live Cron passed three consecutive runs. Two real accounts, delivery and deletion remain unverified.

Prior tests cover forecasts, custom billing intervals, price comparison, retry decisions and signed webhook rejection. TypeScript, build and import evidence checks pass. Main bundle exceeds 500 kB. Real screenshot OCR accuracy, live Gmail scan, confirmed import and disconnect, live Ask Cue and cancellation guidance remain separate checks. Do not send messages or activate production WhatsApp without explicit authorization.
