# Production checkpoint

Project gjwlfmgxxlqvhmxadspl. All five migration versions are recorded. Do not replay them. The foundation and Gmail versions were reconciled without executing their SQL. The reminder engine and status migrations ran before scheduling. The before/after fingerprints of user IDs, subscription rows and preference rows matched.

Gmail, autopay, whatsapp-webhook and delete-account are deployed. WHATSAPP_ENABLED=false and ACCOUNT_DELETION_ENABLED=false. Worker and unsigned webhook requests returned 403. Disabled deletion returned 503. Keep the Vault worker dispatch token absent. No live message was sent.

pg_cron and pg_net are active. The single renewcue-minute schedule completed three consecutive runs with three reminder jobs, no WhatsApp jobs and no duplicate notification job IDs. Cron runs server-side. If automation must stop, use select cron.unschedule('renewcue-minute') with authorization. Preserve logs, user data and scheduled records. Any restore or deletion needs separate approval.

## Remaining checks

- Real Google consent is outstanding. Use Settings, Connected accounts, Connect Gmail, then Scan Gmail. Confirm only a genuine reviewed item. Compare aggregate import counts after refresh and rescan, then disconnect and verify removal of the grant. See GMAIL.md.
- Legacy Windows PowerShell blocked the token replacement script before input. Use the installed PowerShell 7 host under its existing policy on the next authorized attempt. Do not change machine policy. Validate only the replacement test token and refresh dashboard evidence only after the operator confirms it. Never put credentials in arguments or Git. Obtain explicit one-message approval before sending.
- The local consent-webhook test exercised unconfirmed phone denial, opt-in, opt-out, cancellation of pending work, signed synthetic events, replay and out-of-order persistence using isolated PostgreSQL. Live provider verification, webhook secrets, approved templates, delivery and recipient confirmation remain separate. Keep dispatch disabled.
- Live destructive account deletion and cross-account tests require controlled disposable accounts. Prior isolated tests covered ownership and cascade behavior. Full platform Vault restoration was not needed for the tested application scope.

## Non-WhatsApp checkpoint, 12 December 2026

Both Gmail migrations and the Gmail function are deployed. Do not replay them. Production recorded 51 successful scheduler checks with no failures and 312 successful reminder runs. No mailbox grants, scans, imports or notifications were present. Three pending in-app jobs were not overdue. The five-minute scheduler checks for due workers. Successful complete mailbox scans have a one-hour interval.

Application and Auth restore passed in isolation. Full Vault recovery remains unverified on Windows. Local fixtures covered encrypted queues, refresh, opt-out, owner isolation, deletion with a control account, three unique alert types, price evidence and four forecast windows. No production account was deleted.

Pending release changes include additional price decrease search terms in the Gmail function and browser renewal review and conflicting price rejection. Confirm Google redirect registration for each origin before testing. A consenting mailbox is required for real scans, refresh, confirmed import, replay, opt-out and disconnect checks. Verify live notification receipts when due. Production deletion remains disabled.
