# Gmail deployment

The Gmail function is deployed on gjwlfmgxxlqvhmxadspl. Use http://localhost:8443 and the exact callback http://localhost:8443/gmail-callback.html. The web OAuth client uses gmail.readonly. Keep the current test audience until verification for public use.

The function validates origin and user bearer token with Supabase Auth before handling requests. OAuth state is single use, expires after ten minutes and uses PKCE. Only the service role can access gmail_private. Tokens are encrypted with AES-GCM and owner-bound additional data. Preserve GMAIL_KEY_BASE64 and its encrypted recovery copy. Never put it, GMAIL_CLIENT_SECRET or the service key in frontend settings. APP_ORIGIN and GMAIL_CLIENT_ID are also configured server-side.

In Settings, connect Gmail, consent, scan and review only the entries supported by the source. Imports require explicit selection. A unique per-owner source import key guards repeated writes. Disconnect revokes the grant before removing stored access. Live consent, scan, confirmed persistence and disconnection still need user verification.

The approved Gmail SQL was applied directly. Do not replay it or the foundation. The application and Auth restore and migration test preserved all 37 existing tables. The full platform restore remains unverified because native Windows PostgreSQL lacks supabase_vault. Neither Gmail SQL nor its function uses Vault. If a deployment issue appears, stop imports and preserve the encrypted table and key while fixing forward.
