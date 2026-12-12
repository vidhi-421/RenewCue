# Production checkpoint

Project gjwlfmgxxlqvhmxadspl. All five migration versions are recorded. Do not replay them. The foundation and Gmail versions were reconciled without executing their SQL. The reminder engine and status migrations ran before scheduling. The before/after fingerprints of user IDs, subscription rows and preference rows matched.

Gmail, autopay, whatsapp-webhook and delete-account are deployed. WHATSAPP_ENABLED=false and ACCOUNT_DELETION_ENABLED=false. Worker and unsigned webhook requests returned 403. Disabled deletion returned 503. Keep the Vault worker dispatch token absent. No live message was sent.

pg_cron and pg_net are active. The single renewcue-minute schedule completed three consecutive runs with three reminder jobs, no WhatsApp jobs and no duplicate notification job IDs. Cron runs server-side. If automation must stop, use select cron.unschedule('renewcue-minute') with authorization. Preserve logs, user data and scheduled records. Any restore or deletion needs separate approval.

## Remaining checks

- Real Google consent is outstanding. Use Settings, Connected accounts, Connect Gmail, then Scan Gmail. Confirm only a genuine reviewed item. Compare aggregate import counts after refresh and rescan, then disconnect and verify removal of the grant. See GMAIL.md.
- Legacy Windows PowerShell blocked the token replacement script before input. Use the installed PowerShell 7 host under its existing policy on the next authorized attempt. Do not change machine policy. Validate only the replacement test token and refresh dashboard evidence only after the operator confirms it. Never put credentials in arguments or Git. Obtain explicit one-message approval before sending.
- The local consent-webhook test exercised unconfirmed phone denial, opt-in, opt-out, cancellation of pending work, signed synthetic events, replay and out-of-order persistence using isolated PostgreSQL. Live provider verification, webhook secrets, approved templates, delivery and recipient confirmation remain separate. Keep dispatch disabled.
- Live destructive account deletion and cross-account tests require controlled disposable accounts. Prior isolated tests covered ownership and cascade behavior. Full platform Vault restoration was not needed for the tested application scope.

## Non-WhatsApp follow-up

Gmail scanning and price review are implemented locally. Two new migrations, a dedicated scanner secret pair and gmail redeployment await production authorization. See GMAIL.md. The live preflight had no grants or imports, no new scanner objects and three pending in-app jobs with no sent jobs. The local Reminders view now reads notifications with owner RLS. Settings saves in-app preferences, lead time and timezone.

Local checks passed for signed-in consent boundaries, grant-bound cleanup, encrypted queues, automated refresh with fixtures, comparative pricing, four forecast windows, and three distinct in-app alerts after two ticks. The deletion handler used fixture Auth and Google endpoints plus disposable PostgreSQL rows, preserving the control account. No live user was deleted. Live Google consent, confirmed import, disconnect and scheduled mailbox access remain outstanding.
