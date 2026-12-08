-- Requires Cron, pg_net and Vault. Run as postgres.
select cron.schedule('renewcue-minute','* * * * *',$job$
select renewcue_private.tick();
select net.http_post(
  url := 'https://gjwlfmgxxlqvhmxadspl.supabase.co/functions/v1/autopay',
  headers := jsonb_build_object('Content-Type','application/json','x-worker-token',decrypted_secret),
  body := '{}'::jsonb, timeout_milliseconds := 50000
) from vault.decrypted_secrets
where name='renewcue_worker_token' and length(decrypted_secret)>=32
and exists (select from public.reminder_jobs where channel='whatsapp' and state='pending'
  and scheduled_at<=now() and deadline>now() and coalesce(retry_at,scheduled_at)<=now());
$job$);
