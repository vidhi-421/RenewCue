# Phone verification configuration

The settings form calls Supabase Auth PUT /user and POST /verify (phone_change) through the existing client. No custom OTP secrets or verification bypass are used. Consent is saved only after verification and the checkbox opt-in. Production requires the pending whatsapp_consent migration.

In Supabase Authentication configure a supported SMS provider such as Twilio with Account SID, Auth Token and an SMS-capable sender or Messaging Service SID. Keep credentials in the dashboard. Enable phone confirmation, six-digit OTPs, 300-second expiration and a minimum 60-second resend interval. Configure Auth SMS and verification rate limits before enabling the form in production. The client countdown is advisory; Auth must enforce these limits. Trial Twilio accounts may require recipient verification and country permissions.

WHATSAPP_ENABLED stays false. SMS phone verification is separate from WhatsApp reminder delivery. Live OTP, SMS receipt and expiration tests are blocked until the SMS provider is configured. The direct Auth endpoints are used to retain provider-side verification and rate limiting.

Remaining validation includes HTTP integration tests for Auth, webhook persistence and opt-out. TypeScript compilation does not establish successful OTP delivery.
