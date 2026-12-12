# Gmail deployment

The Gmail function is deployed on gjwlfmgxxlqvhmxadspl. Use http://localhost:8443 and the exact callback http://localhost:8443/gmail-callback.html. The web OAuth client uses gmail.readonly. Keep the current test audience until verification for public use.

The function validates origin and user bearer token with Supabase Auth before handling requests. OAuth state is single use, expires after ten minutes and uses PKCE. Only the service role can access gmail_private. Tokens are encrypted with AES-GCM and owner-bound additional data. Preserve GMAIL_KEY_BASE64 and its encrypted recovery copy. Never put it, GMAIL_CLIENT_SECRET or the service key in frontend settings. APP_ORIGIN and GMAIL_CLIENT_ID are also configured server-side.

In Settings, connect Gmail, consent, scan and review only the entries supported by the source. Imports require explicit selection. A unique per-owner source import key guards repeated writes. Disconnect revokes the grant before removing stored access. Live consent, scan, confirmed persistence and disconnection still need user verification.

The approved Gmail SQL was applied directly. Do not replay it or the foundation. The application and Auth restore and migration test preserved all 37 existing tables. The full platform restore remains unverified because native Windows PostgreSQL lacks supabase_vault. Neither Gmail SQL nor its function uses Vault. If a deployment issue appears, stop imports and preserve the encrypted table and key while fixing forward.

## Background scanning rollout (deployed, retain for reference only)

The live manual Gmail deployment and original migration stay in place. Do not replay earlier versions or change the reminder job. The new scheduler uses the installed Cron, pg_net and Vault extensions. It needs no platform restore.

1. Check for existing gmail_scans, claim_gmail_scan, renewcue-gmail and matching secret names. Apply only 20261212000100_gmail_scans.sql. Verify client denial and service-role access. Record that version once.
2. Provision a dedicated high-entropy scanner credential as GMAIL_SCAN_TOKEN on Edge and renewcue_gmail_scan_token in Vault. Keep the existing OAuth credentials and encryption key. Never send the scanner credential to a browser, store it in Git or embed it in the Cron command. Deploy only gmail using its configured JavaScript entrypoint. Check worker rejection without valid credentials.
3. Apply 20261212000200_schedule_gmail.sql and record it once. Confirm one active renewcue-gmail job and successful runs. The five-minute job calls the function only when work is due. It claims one account per invocation. A successful pass waits an hour, additional pages wait five minutes and a crashed lease expires after ten minutes. Large backlogs can delay scans. To pause scanning unschedule only renewcue-gmail.
4. In Settings, explicitly opt in after connecting Gmail. Background checks cover new messages from consent onward. Review candidates when opening Connected accounts. Inbox evidence is encrypted, bounded to 50 records, filtered to 30 days and pruned when processing scans. Disabling scans deletes the queue. Replacing the grant also clears prior consent. Review saves require user confirmation. Price changes need a matched sender domain, unambiguous comparable recurring subscription, old and new amounts in one currency and a matching frequency. The browser compares these with current account records. This conservative parser can miss legitimate mail, including forwarded notices and unsupported formats.
5. Verify a real scan, grant removal, duplicate protection and user-confirmed persistence with an authorized mailbox. Never infer successful mailbox access from a successful empty Cron run.
