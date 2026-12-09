# Gmail implementation checkpoint

The shared Gmail helper is not a deployed integration. Local tests use explicit fixtures and establish no real connectivity.

Implemented primitives include authorization URL generation with random state and S256 PKCE, callback validation, token exchange, refresh, owner-bound AES-GCM encryption and bounded message listing. The caller must persist and atomically consume the state before exchange. The helper alone does not prevent callback replay.

Remaining code includes authenticated HTTP routes, state persistence, encrypted credential persistence, refresh concurrency, disconnect/revocation, message MIME decoding, evidence-based extraction, persistent per-owner/message deduplication, atomic review confirmation and existing-interface wiring. Do not deploy these helpers as a complete integration.

## Google configuration for the eventual implementation

1. Select a Google Cloud project and enable Gmail API.
2. Configure Google Auth Platform branding, support email, audience and test users. Use Testing while developing.
3. Create an OAuth client of type Web application. Reserve the exact redirect URI https://gjwlfmgxxlqvhmxadspl.supabase.co/functions/v1/gmail/callback for the planned handler. It does not exist yet.
4. Request only https://www.googleapis.com/auth/gmail.readonly. It is a restricted scope. Review Google's verification requirements before public release, including any applicable assessment for server-side restricted data handling. Do not purchase services now.
5. Eventually store GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI and a random 32-byte GMAIL_TOKEN_ENCRYPTION_KEY as server secrets. Never put these in VITE variables or Git. Preserve encryption keys securely for decryption and planned rotation.
6. Authorize only designated test accounts until real callback, refresh, revocation and isolation tests pass. Testing-mode authorization limitations must be evaluated before relying on unattended imports.

Sources: https://developers.google.com/identity/protocols/oauth2/web-server and https://developers.google.com/workspace/gmail/api/auth/scopes

The existing email parser still assumes some dates and conflates service-name matches with duplicate messages. It must be corrected before using live Gmail messages. User confirmation is required before creating a subscription. Email content and links must remain untrusted.
