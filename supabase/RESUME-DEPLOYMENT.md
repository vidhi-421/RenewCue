# Deployment checkpoint

The 12 December backup attempt below was superseded. PostgreSQL 17.12 tools and the existing CLI session pooler with the granted postgres role produced a full logical dump and password-free roles backup. The archive passed Windows DPAPI round-trip and SHA-256 checks. The isolated public and auth restore passed. Full platform restoration requires a compatible Vault runtime.

All 614 compared foundation definitions and grants matched the restored and live database before Gmail. The Gmail migration and function deployment completed. RLS, client denial, service access, unique index and unchanged subscription and enabled preference counts passed. Live preflight returned 200, unauthenticated POST 401 and foreign origin 403. See GMAIL.md for pending consent. Migration history remains separate. Do not rerun the foundation or Gmail SQL. No other production rollout is included in this checkpoint.

## Previous notes for reference only
# Resume checkpoint

## Backup attempt: 12 December 2026

Resumed from 317709f, which followed 0a069e9. Existing uncommitted Meta changes were preserved. No new login or credential setup was attempted.

The existing CLI's `db dump --linked --project-ref gjwlfmgxxlqvhmxadspl` stalled at `Initialising login role...` and was cancelled without a success result. No verified backup or isolated restore was obtained. PostgreSQL tools and Docker were not found on PATH or in their standard installation locations. The CLI needed execution outside the sandbox because its telemetry file is outside the workspace; this was a local filesystem restriction, not evidence of failed authorization.

Production deployment remains blocked on a supported backup connection and an isolated PostgreSQL restore environment. Do not treat this attempt as a completed backup or retry login on that basis. No Gmail migration, function deployment, or secret configuration was performed; real Gmail authorization and discovery remain untested. Keep WhatsApp disabled. Resume at the backup gate below, preserving existing authorization and encrypted credentials.

Confirmed by the owner: gjwlfmgxxlqvhmxadspl is the only project. Gmail has not been deployed elsewhere. The CLI authorization works. Do not repeat login, credential entry or completed tests.

Saved Google credentials remain Windows-encrypted outside the repository. Preserve them and existing Meta configuration. WHATSAPP_ENABLED must remain false. Uncommitted Meta guard changes are intentionally preserved separately.

## 1. Backup before production writes

The last backup listing returned no usable restore timestamps. Do not treat WALG=true as proof of recoverability.

Obtain a consistent database backup through an available supported Supabase backup/export or pg_dump connection. Include application schema/data, auth relationships, grants, policies, functions, triggers and any existing migration ledger. Store encrypted outside Git. Verify the backup hash and restore into an isolated database; compare row counts and constraints. Never restore into production as a test. If access or tooling is missing, request only the necessary backup authorization. No purchases are authorized.

## 2. Compare and reconcile

Reuse saved inspection evidence. Complete the outstanding definition-level comparison of the live foundation with 20261207000100_renewcue_foundation.sql. Summary counts are insufficient. Check duplicate subscription (user_id, source->>'importKey') pairs before adding the Gmail unique index. Stop on drift or duplicates; do not delete user records to make deployment pass.

After verified backup and comparison, record foundation version 20261207000100 as applied using the supported migration-history repair operation. Never execute the foundation again. Preview the exact pending versions before applying anything. The absent ledger does not mean the foundation is absent.

## 3. Gmail-only scope already approved, subject to safety gates

Apply only the corrected 20261209000100_gmail.sql. It creates RLS-protected encrypted credential storage and the per-owner import-key unique index. It no longer changes reminder preferences or WhatsApp logs. Record that exact version in migration history. Do not use an unrestricted db push that includes unrelated pending migrations.

Set server secrets GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET from saved DPAPI values without logging them. Set APP_ORIGIN=http://localhost:8443. Generate GMAIL_KEY_BASE64 as 32 cryptographically random bytes encoded in base64, preserve an encrypted backup, and never overwrite an existing encryption key without a rotation plan. The function uses platform SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.

Deploy only gmail using the existing CLI functions deploy gmail --project-ref gjwlfmgxxlqvhmxadspl --no-verify-jwt. The handler validates Supabase Auth and request origin itself. Preserve Google redirect http://localhost:8443/gmail-callback.html. Verify unauthorized requests fail before using a real account. Then complete the user's Google consent, scan actual emails, inspect evidence, confirm one authorized import and repeat the same import to verify duplicate rejection. Do not invent missing fields or report fixture tests as live success.

## 4. Additional production approval required

Request one consolidated approval for missing reminder/status migrations, pg_cron and pg_net activation, disabled worker/webhook/deletion deployments and Cron activation. This is separate from the Gmail-only approval.

Apply the engine 20261208000100 and status 20261208000300 migrations in dependency order. Activate schedule 20261208000200 last, despite its earlier filename. Record applied versions accurately. Preserve reminder preferences. Keep renewcue_worker_token absent from Vault and WHATSAPP_ENABLED=false. Configure renewcue_project_ref only for the confirmed project. Cron can create in-app notifications even when external delivery is disabled, so activation needs explicit approval.

Verify exactly one renewcue-minute job, two successful executions and no duplicates. Keep ACCOUNT_DELETION_ENABLED=false until disposable-account cascade cleanup is verified. Never delete the owner's real account for testing. Website hosting is excluded.

## 5. Rollback and remaining work

If deployment fails, stop the named Cron job and keep dispatch disabled. Preserve new data and investigate a forward fix. Do not automatically drop tables/columns or overwrite production from backup. Restoring can discard writes after the backup and requires explicit approval.

Outstanding live evidence: recoverable backup, definition-level schema comparison, real Gmail authorization/discovery/import confirmation, two-account isolation, deletion cleanup and deployed Cron behavior. OCR accuracy, cancellation guidance and Ask Cue checks remain separately tracked. No new tests or production operations were run while saving this checkpoint.

