# RenewCue

Stay ahead of AutoPay charges, avoid unwanted deductions, and save money with timely, automated WhatsApp reminders.

**Project status** · The subscription dashboard is available in demo mode. Automated WhatsApp delivery and Gmail sync are in development.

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
| Subscriptions | Add and edit trials and paid plans, search, sort, track status and choose custom logos. Changes live in browser memory and clear on refresh. | Account-backed subscription history and logo storage |
| Spending | Monthly estimates for known prices, grouped by currency | Persistent reporting |
| Accounts | Supabase email registration, confirmation, login, recovery and onboarding are wired into the app. Live verification of the latest password and onboarding fixes is pending. | Complete end-to-end account testing |
| Reminders | Preview English or Hinglish messages and calculate reminders 1, 3 or 7 days ahead. A known cancellation cutoff takes priority. | Scheduled delivery, retries and receipts |
| WhatsApp | Demo preview and database tables for consent, phone verification, jobs and deliveries | Provider setup, verified opt-in and automated messages |
| Email | Paste a billing email or upload an EML file and review extracted details | Gmail OAuth, mailbox sync and transactional reminder emails |

## Architecture

React 19 and TypeScript power the interface. Vite builds the app and Tailwind CSS 4 supplies the styling. Supabase provides Auth and PostgreSQL with row-level security.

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

## Roadmap

The next milestones are live account verification, persistent subscription records and two-account isolation tests. Scheduled reminder jobs will follow, with duplicate prevention and suppression for paused or cancelled services. WhatsApp delivery requires provider credentials and user consent. Gmail access will require a separate authorization flow.

Service logos are bundled locally. See [asset sources and licenses](public/brands/SOURCES.txt).
