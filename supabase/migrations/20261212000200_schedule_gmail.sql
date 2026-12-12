-- Requires the matching GMAIL_SCAN_TOKEN Edge secret and renewcue_gmail_scan_token in Vault.
-- A separate job leaves the existing reminder minute job unchanged.
select cron.schedule('renewcue-gmail','*/5 * * * *',$job$
  select net.http_post(
    url := 'https://gjwlfmgxxlqvhmxadspl.supabase.co/functions/v1/gmail',
    headers := jsonb_build_object('Content-Type','application/json','x-gmail-scan-token',decrypted_secret),
    body := '{}'::jsonb, timeout_milliseconds := 50000)
  from vault.decrypted_secrets
  where name='renewcue_gmail_scan_token' and length(decrypted_secret)>=32
    and exists(select from public.gmail_scans where due_at<=now())
$job$);
