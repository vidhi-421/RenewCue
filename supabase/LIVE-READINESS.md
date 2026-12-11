# Live backend readiness

Project checked through the existing authenticated CLI: gjwlfmgxxlqvhmxadspl.

Observed live results:

- public.gmail_private absent.
- renewcue_private.whatsapp_events absent.
- renewcue_private.tick() absent.
- cron.job absent.
- supabase_migrations.schema_migrations absent.
- supabase_vault installed; pg_cron and pg_net absent.
- Edge Functions list empty.
- Backup listing reports WALG true, PITR false and earliest/latest timestamps both zero. This is not evidence of a usable verified restore point.

These observations conflict with the reported completed Gmail deployment. Confirm the project/environment before deploying; do not repeat Gmail configuration or rotate credentials.

No application migration or Edge Function was deployed during this inspection. The CLI printed 'Initialising login role' for its query; it may manage its own connection role. The SQL submitted was read-only.

## Required gates

1. Resolve project identity and verify a recoverable backup before any approved production changes.
2. Compare the live foundation definitions and grants, then reconcile its missing ledger entry without rerunning the foundation.
3. Submit the engine/status migrations, required extensions, disabled Edge Functions and Cron activation as one approval scope. Defer Gmail unless explicitly included again after resolving the discrepancy.
4. Keep WHATSAPP_ENABLED=false and the worker dispatch secret absent. Cron activation still changes database records and needs approval.
5. Verify two scheduled ticks, deduplication and logs with no external message delivery.
6. Account deletion must be tested with a disposable authorized account, never an existing real account. Real OCR accuracy and two-account isolation require their own evidence.

Previously verified local tests need not be rerun unless relevant code changes. No new live delivery, OCR, deletion or cross-account success is claimed.
