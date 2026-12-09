# Local WhatsApp sandbox

Production stays WHATSAPP_ENABLED=false. No deployment, database writes, queue claims or production credentials are needed. The local script uses the same Meta transport as autopay. Run Windows PowerShell from the repository root.

    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 Dummy
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 Save
    powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/meta-test.ps1 Check

Save prompts privately for META_ACCESS_TOKEN, META_PHONE_NUMBER_ID, META_WABA_ID and META_TEST_RECIPIENT (verified international number with +). These are logical input names. No shell environment exports or .env files are required. Save replaces the previous local test values and runs Check. Windows DPAPI encrypts the four values for the signed-in Windows user in %LOCALAPPDATA%\RenewCue-Meta-Test.dpapi. Other software under that account can decrypt them. Delete this file after testing. Never share it. The Node process receives plaintext only through stdin. GRAPH_VERSION is pinned to v24.0 locally.

Check reads WABA phone_numbers using whatsapp_business_management and requires a matching SANDBOX sender. It cannot establish recipient eligibility or whatsapp_business_messaging permission. A missing mode, expired token or insufficient permissions blocks sending.

Only after approval, the Send mode checks again, requests explicit confirmation for one hello_world en_US template to the masked recipient, and creates an exclusive .attempt file before submission. Leave that file in place even on timeout. Never retry an ambiguous result. A returned message ID indicates submission only. Delivery requires matching signed status events or recipient confirmation. Do not connect test events to production.

## Existing server variables

Autopay reads WHATSAPP_ENABLED, WORKER_TOKEN, GRAPH_VERSION, META_PHONE_NUMBER_ID, META_ACCESS_TOKEN and META_TEMPLATES. The signed webhook reads META_APP_SECRET, META_VERIFY_TOKEN, META_WABA_ID and META_PHONE_NUMBER_ID. Both use SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Never use VITE_ prefixes.

whatsapp-templates.json contains draft utility copy. Obtain Meta approval for each name and language before using its name/code in META_TEMPLATES. Check the language classification for Romanized Hindi. The first three reasons use service and localized deadline with zone. Price increases use service, old amount, new amount and effective date. No price event is scheduled by the existing schema. A manually corrected price is not evidence of a future provider increase.
