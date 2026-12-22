# RenewCue

Stay ahead of AutoPay charges, avoid unwanted deductions, and save money with timely, automated WhatsApp reminders.

**EchoVerse 2026** · The guest dashboard opens with fictional subscriptions. Visitors can explore forecasts, renewals and savings without connecting an account. Private subscriptions, linked mailboxes and WhatsApp preferences require RenewCue sign-in.

**Serverpod Cloud deployment target** · [renewcue.serverpod.space](https://renewcue.serverpod.space/) (public rollout pending verification).

## Why RenewCue

A trial can end on Friday while the deadline to cancel falls on Thursday. A reminder based only on the billing date can arrive too late. RenewCue puts the cancellation cutoff, next charge and planned reminder side by side so people can decide whether to keep a service. Cancellation happens with the provider.

## Dashboard

The screenshots use the fictional demo profile and its fixed calendar date.

![Desktop dashboard showing separate rupee and dollar totals and six subscription cards](docs/images/dashboard.png)

<details>
<summary>Mobile dashboard</summary>

<img src="docs/images/mobile.png" width="390" alt="Mobile overview with a trial, cancellation cutoff and planned reminder">

</details>

## Features and current limits

| Area | Available today | In development |
| --- | --- | --- |
| Subscriptions | Add and edit trials and paid plans, search, sort, track status and choose custom logos. Signed-in accounts now load and save subscriptions through Supabase. Demo changes clear on refresh. | Live persistence verification. Custom icons and owner-editable history currently use subscription source metadata. |
| Spending | Monthly estimates for known prices, grouped by currency | Persistent reporting |
| Accounts | Live email confirmation, profile creation, timezone and preferences persistence, and logout verified. Signed-in users can change their password in Settings. | Complete password recovery and repeat-login validation, configure production SMTP |
| Reminders | Supabase schedules renewal, trial and cancellation alerts independently of the browser. | Receipt depends on the selected delivery channel. |
| WhatsApp | Signed inbound number confirmation, consent, delivery history and opt-out | Automated delivery requires an authorized allowance. |
| Email | Review imported billing emails or connect Gmail for opt-in scans. | Google must allow the OAuth client, account and callback. |

## Architecture

React 19 and TypeScript power the interface. Vite builds the app and Tailwind CSS 4 supplies the styling. Supabase provides Auth and PostgreSQL with row-level security.

The [Serverpod gateway](deploy/renewcue_server) serves only the generated web directory. It has no database or application endpoints. The browser uses the existing Supabase publishable key. Provider secrets and background workers stay in Supabase. The ChatGPT Sites deployment is independent.

Build with `npm run build:serverpod` using the public Supabase settings below. In `deploy/renewcue_server`, run `dart pub get --enforce-lockfile`, then `dart run bin/main.dart` for a local preview on port 8082. Use `serverpod cloud deploy --wet-run --show-files` to inspect the upload before deploying to the linked project. The production build leaves Gnani disabled.

From the repository root, run `node deploy/check-serverpod.mjs --local` against the preview or omit `--local` to check the public release. The check requires Playwright Core and Chromium and compares the served HTML, Gmail callback, JavaScript and CSS with the local build.

Before accepting private sign-ins, verify control of the host. Append `https://renewcue.serverpod.space/` to Supabase Auth redirects and retain earlier entries. Register `https://renewcue.serverpod.space` and `https://renewcue.serverpod.space/gmail-callback.html` on the existing Google web client. Keep the exact browser origin in the Edge Function allowlist.

- [Application shell](src/App.tsx) and [store](src/store.tsx) handle navigation, session events and the separate demo experience.
- [Account service](src/lib/services/account.ts) reads and writes profiles and preferences through the [typed Supabase client](src/lib/supabase.ts).
- [Reminder rules](src/lib/reminders.ts), [email parsing](src/lib/parser.ts) and [Ask Cue](src/lib/cue.ts) run locally.
- [Database migrations](supabase/migrations) define the ten application tables, ownership policies, grants and relationships.

## Run locally

Use Node.js 22 and pnpm 10.34.3 as specified in [.mise.toml](.mise.toml). From PowerShell, run the following commands for a fresh checkout.

```powershell
git clone https://github.com/vidhi-421/RenewCue.git
cd RenewCue
pnpm.cmd install --frozen-lockfile
Copy-Item .env.example .env.local
```

### Configure Supabase

1. In the Supabase dashboard, copy the project URL and publishable key into `.env.local` as `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. Both are required at startup, including for demo access. Vite exposes these values to browsers. Keep privileged keys and provider secrets server-side.
2. The client validates the original RenewCue project URL. For an independent deployment, update the URL check in [supabase.ts](src/lib/supabase.ts) to match your own project before starting.
3. On a **fresh database**, run the [foundation SQL](supabase/migrations/20261207000100_renewcue_foundation.sql) once in the SQL Editor. The original RenewCue database already has this schema. Check migration history before using CLI deployments on an existing database.
4. Enable email/password sign-in and email confirmation in Supabase Auth. In **Authentication → URL Configuration**, allow `http://localhost:3000/` for local confirmation and recovery. Add the deployed origin when hosting the app.

```powershell
pnpm.cmd dev --host localhost --port 3000 --strictPort
```

Open [localhost:3000](http://localhost:3000) and choose **Try the demo** to explore the dashboard. Restart Vite after changing environment values.

### Verify a build

```powershell
pnpm.cmd exec tsc --noEmit
pnpm.cmd build
```

## Provider setup

### Authentication email

1. In Resend, add a sending domain you control. Publish the DNS records shown under Domains and wait for verification. Create a restricted sending key for this domain.
2. In Supabase, open Authentication → Emails → SMTP Settings. Enable custom SMTP. Use sender name RenewCue and a sender address on the verified domain. Set host `smtp.resend.com`, port `465`, username `resend` and the Resend key as the SMTP password. Save it only in Supabase.
3. Keep confirmation enabled. Disable link tracking for authentication emails. Review Authentication → Rate Limits against the provider quota. Changing hosts does not remove per-user cooldowns.
4. In URL Configuration, allow the actual app origin with trailing slash. Use `http://localhost:3000/` for development. Test one recovery link in a private browser, set a new password, sign in, reload and sign out. Check Auth logs and the Resend delivery record before requesting another link.

### Existing database

The original project received the foundation SQL manually. From the repository root, use an authenticated Supabase CLI and check the linked project and migration list first. Only if all foundation objects already exist and the remote version is absent, record the version with the repair command below. It changes migration history only.

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref gjwlfmgxxlqvhmxadspl
npx.cmd supabase migration list --linked
npx.cmd supabase migration repair 20261207000100 --status applied --linked
npx.cmd supabase migration list --linked
```

### WhatsApp Cloud API prerequisites

1. In Meta for Developers, create a business app, select the WhatsApp use case and connect the business portfolio. Under WhatsApp → API Setup, select the test sender and record the WhatsApp Business Account ID and phone number ID.
2. Add a consenting test recipient and complete Meta's verification. Leave test sending disabled until the account owner authorizes it. For production, register the business phone number, complete business verification as required and configure billing.
3. In Business Settings, assign the app and WhatsApp account to a system user. Grant messaging access with `whatsapp_business_messaging`. Use `whatsapp_business_management` only for account or template management. Keep the access token, app secret and a random webhook verification token in server-side secrets.
4. In WhatsApp Manager → Message templates, submit utility templates for renewals, trial endings and cancellation cutoffs. Submit separate priced and unpriced versions in the appropriate languages. Omit unknown deadlines and use the approved template names, parameter order and locale codes. Use an authentication template for verification codes.
5. Once an HTTPS callback is deployed, set it in WhatsApp → Configuration, verify the challenge and subscribe to the messages field for the business account. Require HMAC-SHA256 validation of the raw body using the app secret before accepting statuses. No callback is deployed by this checkout.

### Gmail prerequisites

Enable Gmail API in Google Cloud. Configure Google Auth Platform branding, audience, authorized domains and test users. Create a Web OAuth client and register the exact deployed callback after implementation. Use Gmail read-only access for message extraction. This is a restricted scope. Public distribution requires Google's applicable verification and server-side handling may require an independent security assessment. Keep the OAuth client secret and refresh-token encryption key outside the browser.

## Brand assets

The searchable catalogue in src/lib/brands.json uses bundled SVGs and app-store image URLs. Remote images request the store CDN without a referrer. Unknown services and unavailable artwork use monograms. Payment type is independent of recognition. See [asset sources and licenses](public/brands/SOURCES.txt).
