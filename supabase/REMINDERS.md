# Reminder rollout

Keep production disabled until account isolation and migration history are verified. Follow the root README reconciliation steps. Compare the live foundation including grants and policies first. Never replay the foundation. Stop on drift. Enable Cron, pg_net and Vault in Supabase. Review `npx.cmd supabase db push --linked --dry-run` and require only 20261208000100 and 20261208000200 pending. Apply those two in order only after approval. The scheduler targets gjwlfmgxxlqvhmxadspl. Change the URL before using staging.

Cron runs every minute. Check cron.job_run_details and public.reminder_jobs, reminder_deliveries and notifications. Pause with `select cron.unschedule('renewcue-minute');`. Jobs use explicit dates only. Exact times use the event zone and date-only events use profile time and send_time. Invalid zones skip scheduling. A missed window can catch up before the deadline. Delivery logs cascade on subscription deletion.

## WhatsApp Cloud API

1. In Meta Business Manager link the WhatsApp Business Account and registered sender to a WhatsApp-enabled app. Complete any required verification and billing. Assign a system user access to these assets and generate a server token with whatsapp_business_messaging. Use whatsapp_business_management separately for template management if needed.
2. Obtain approved utility templates for each event and language. Use two positional body parameters, service name then date with optional time and zone. No header or buttons with variables. Use the actual approved language codes. Example META_TEMPLATES value (replace every example with approved values, including Hinglish locale):
```json
{
 "renewal_english":{"name":"renewal_en","code":"en_US"},
 "trial_english":{"name":"trial_en","code":"en_US"},
 "cutoff_english":{"name":"cutoff_en","code":"en_US"},
 "renewal_hinglish":{"name":"renewal_hi","code":"hi"},
 "trial_hinglish":{"name":"trial_hi","code":"hi"},
 "cutoff_hinglish":{"name":"cutoff_hi","code":"hi"}
}
```
3. Set Edge Function secrets WORKER_TOKEN (random 32 bytes encoded as hex), META_PHONE_NUMBER_ID (numeric sender ID), META_ACCESS_TOKEN, GRAPH_VERSION (supported vNN.N from Meta), META_TEMPLATES and WHATSAPP_ENABLED=false. Never use VITE_ variables. Requires built-in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
4. Deploy with `npx.cmd supabase functions deploy autopay --project-ref gjwlfmgxxlqvhmxadspl --no-verify-jwt`. This endpoint authenticates exclusively by x-worker-token. Restrict access to Vault and pg_net request data. Only after explicit approval, verified phone ownership, recorded WhatsApp consent and both opt-ins, store the matching WORKER_TOKEN in Vault as renewcue_worker_token and enable WHATSAPP_ENABLED=true. Review pending jobs before enabling. Disable by setting false and removing the Vault entry.
5. Two claims per invocation. Rate limits retry in 1/2/4/8 minutes before deadline. Investigate ambiguous outcomes before manual retries. Accepted is not delivered. Signed Meta status webhooks and the phone verification flow remain separate rollout work.

## Local checks

Run node supabase/tests/worker.mjs with Node 24. Run engine.mjs from the repository root with @electric-sql/pglite resolvable beside the script. It creates a disposable database with test roles. Neither test contacts production.
