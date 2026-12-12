# Local WhatsApp sandbox

Production stays WHATSAPP_ENABLED=false. No deployment, database writes, queue claims or production credentials are needed. The local script uses the same Meta transport as autopay. Run Windows PowerShell from the repository root.

    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 Dummy
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 Save
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 Check

Save prompts privately for META_ACCESS_TOKEN, META_PHONE_NUMBER_ID, META_WABA_ID and META_TEST_RECIPIENT (verified international number with +). These are logical input names. No shell environment exports or .env files are required. Save replaces the previous local test values and runs Check. Windows DPAPI encrypts the four values for the signed-in Windows user in %LOCALAPPDATA%\RenewCue-Meta-Test.dpapi. Other software under that account can decrypt them. Delete this file after testing. Never share it. The Node process receives plaintext only through stdin. GRAPH_VERSION is pinned to v24.0 locally.

Check requires dashboard evidence under the Windows user profile, binding the exact sender, WABA and verified recipient. Evidence expires after 15 minutes. Independently verify the dashboard again before renewing evidence. The Graph lookup must return the exact sender for that account. Neither account mode nor the lookup alone confirms recipient eligibility. ReplaceToken reads one masked credential and validates the sender before replacing only the encrypted token.

Only after approval, the Send mode checks again, requests explicit confirmation for one hello_world en_US template to the masked recipient, and creates an exclusive .attempt file before submission. Leave that file in place even on timeout. Never retry an ambiguous result. A returned message ID indicates submission only. Delivery requires matching signed status events or recipient confirmation. Do not connect test events to production.

## Existing server variables

Autopay reads WHATSAPP_ENABLED, WORKER_TOKEN, GRAPH_VERSION, META_PHONE_NUMBER_ID, META_ACCESS_TOKEN and META_TEMPLATES. The signed webhook reads META_APP_SECRET, META_VERIFY_TOKEN, META_WABA_ID and META_PHONE_NUMBER_ID. Both use SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Never use VITE_ prefixes.

whatsapp-templates.json contains draft utility copy. Obtain Meta approval for each name and language before using its name/code in META_TEMPLATES. Check the language classification for Romanized Hindi. The first three reasons use service and localized deadline with zone. Price increases use service, old amount, new amount and effective date. No price event is scheduled by the existing schema. A manually corrected price is not evidence of a future provider increase.

## Documentation review of test-number classification

Meta's official Phone Numbers collection documents GET /{WABA-ID}/phone_numbers and account_mode filtering with SANDBOX and LIVE. Source https://www.postman.com/meta/whatsapp-business-platform/request/o84xigu/phone-numbers (Meta-maintained).

This establishes the endpoint and field's existence. The accessible official documentation does not establish that every Cloud API dashboard test number must return SANDBOX. The direct current phone-number field reference was inaccessible during this review. Therefore the earlier interpretation that LIVE proves this is a production sender was not established.

The guarded local test now requires independent evidence even for SANDBOX. A matching dashboard test number can report LIVE. Never infer test status from that field alone. Production dispatch uses separate settings and remains disabled.
