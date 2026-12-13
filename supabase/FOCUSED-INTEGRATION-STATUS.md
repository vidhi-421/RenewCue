# Focused integration status

CueVoice
Hindi speech requests can translate the deterministic response before synthesis. Numeral preservation is checked before accepting translation. This is not a guarantee of semantic translation accuracy. Local per-instance limits allow ten provider requests per minute per user. Distributed quota enforcement remains incomplete. The free-usage gate remains required because paid-overage status is unconfirmed.

Kapso
The new adapter uses the official Meta proxy, X-API-Key, approved Utility templates renewal_reminder/cutoff_reminder/trial_reminder, en for every preference, and exactly two body variables. Requires WHATSAPP_PROVIDER=kapso, KAPSO_PRODUCTION_WABA_ID, existing API key and production sender, and a separately configured KAPSO_WEBHOOK_SECRET for bare-hex signatures over raw bytes. Webhook must forward Meta format. Existing Meta configuration remains available.

WHATSAPP_ENABLED remains false. Kapso worker additionally requires KAPSO_BILLING_VERIFIED, KAPSO_CONTROLLED_TEST and one allowlisted KAPSO_TEST_RECIPIENT. These are configuration guards, not a durable monetary limit. Persistent spend caps and inbound STOP handling remain incomplete. Do not enable production sending until those safeguards and actual template/consent checks pass. New Kapso code has only mocked adapter and syntax checks and is not deployed.

Receipts
Existing browser OCR accepts PNG/JPEG/WebP, hashes uploads for duplicate identification and requires import review. Gmail search now includes invoice and receipt terms. Conservative candidate filters still require subscription evidence. PDF support and dedicated receipt extraction remain incomplete. No real receipt or Gmail invoice evidence was tested.
