# Deployment gates

Automated inspection is blocked by Management API HTTP 401, Invalid access token. Windows DPAPI retrieval passed and the token format and whitespace checks passed. No live schema comparison has completed. Summary counts supplied by the owner are not evidence of matching definitions.

## Local migration review

- Foundation must never be replayed. Missing migration history must be created/reconciled only after comparing every application object. Record the existing foundation version as applied, without executing its statements.
- The engine migration drops a specifically named unique constraint. Verify that exact constraint exists. Its replacement allows several reasons for a single scheduled instant. Reverting to the old constraint could fail after jobs have been generated.
- Engine columns and indexes are additive, but applying the migration twice fails. Check object existence and migration history before deployment.
- Cron starts in-app notifications immediately, even with WHATSAPP_ENABLED=false. Approval must explicitly include this activation.
- Status migration creates an auth.users trigger. Verify privileges, existing triggers and phone-change behavior in staging before production.
- Delivery logs currently cascade when a subscription is deleted. Backups must include existing logs if their retention is required.
- Consent withdrawal cannot recall an external message already submitted. Concurrent withdrawal/claim races still require testing before enabling delivery.

## Backup and recovery plan

Before approved deployment, capture a consistent schema-and-data backup including auth, application tables and migration history using a supported database backup/export connection. Encrypt local backup files, keep them outside Git, verify file integrity and restore into an isolated database. Metadata inspection output is not a backup. Do not assume the current project plan provides recoverable managed backups.

If deployment fails, keep WHATSAPP_ENABLED=false, stop the named Cron job and disable worker invocation. Preserve new tables and logs while investigating. Prefer a reviewed forward fix. Do not automatically drop columns, reinstate the old uniqueness constraint or restore over production. A restore can discard writes made after the backup and requires a separate explicit decision.

## Consolidated approval scope once gates pass

Present the live comparison report, exact migration hashes, backup verification, migration-history metadata repair, pg_cron/pg_net activation, the three pending migrations, disabled Edge Function deployments and Cron activation together. Obtain approval before any production write. Read-only credentials cannot perform this deployment; scoped write authorization will be needed at that stage. Keep real SMS and WhatsApp delivery outside this approval.

After approval, verify schema, ledger, Cron execution, authenticated RPC permissions, disabled worker behavior and signed webhook rejection. No real WhatsApp send is required for those checks. Cross-account application testing still requires two authorized accounts and must not be inferred from administrative queries.
