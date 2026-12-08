# Pending deployment

Keep WHATSAPP_ENABLED=false. Migration 20261208000300 follows the engine migration. No production changes have been made.

The webhook uses META_APP_SECRET, META_VERIFY_TOKEN, META_WABA_ID and META_PHONE_NUMBER_ID. Deploy only after migration approval. The HTTP handler checks signatures before parsing. Status events are deduplicated by message ID and status, retain events arriving before the send response, and prioritize read/delivered over earlier statuses.

Phone verification uses Supabase Auth's phone-change OTP flow. Configure an SMS provider, phone confirmation, OTP expiry and rate limits before enabling this feature. Authenticated clients update their phone, verify the phone_change OTP, then call whatsapp_consent(true) only after explicit consent. The RPC reads verified phone evidence from auth.users. whatsapp_consent(false) withdraws consent and cancels queued sends. Phone changes invalidate previous consent. No frontend phone workflow has been added.

Pending tests include HTTP integration, real SMS verification and concurrent opt-out during an in-flight send. An already submitted message cannot be recalled. Local tests cover migration execution, replay deduplication and RPC authorization. Production is not yet ready.
