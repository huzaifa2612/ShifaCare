# ShifaCare Family Clinic, Islamabad

A fictional patient booking assistant built for Infinity Hack ’26 at COMSATS University Lahore.

**Final release handoff:** see [START_HERE.md](START_HERE.md) for the quickest deployment path and [FINAL_AUDIT.md](FINAL_AUDIT.md) for independent verification limits.

| Submission detail | Status |
| --- | --- |
| Team ID and name | Pending team details |
| Members and university | Pending team details |
| Public demo | Pending Vercel deployment |
| Demo video | Pending recording on the live site |
| Repository | Source ready, public URL pending |

## Try the demo

Select an account on the sign-in page or enter its email and the shared demo password `Demo123!`.

| Account | Role or starting appointment |
| --- | --- |
| reception@shifacare.example | Reception administrator |
| bilal@shifacare.example | Bilal Hassan with Dr. Nadia Rehman on Thursday 17 December 2026 at 11:00 |
| usama@shifacare.example | Usama Tariq with Dr. Kashif Mir on Wednesday 16 December 2026 at 16:00 |
| rabia@shifacare.example | Rabia Anwar for her child with Dr. Amna Farooq on Thursday 17 December 2026 at 11:00 |
| hira@shifacare.example | Hira Siddiqui, no visits |

1. Use **Reset demo data** in reception before a new judging run. This removes all visits, conversations, proposals and audit history across devices, then restores the three starting visits in one transaction. Login and startup preserve existing data.
2. In a separate browser profile, sign in as Bilal. Try “I'm busy the day after tomorrow. Can we move my visit to Friday, same time?” or “Parson busy hoon, Friday kar do.”
3. Compare the proposed date with **My appointments**. The old date remains until **Confirm** or an explicit yes. **Cancel** on the review card discards the proposal.
4. Check the live reception table and history. The table refreshes every five seconds when visible. Filter the doctor's visits by date.
5. As Hira, request the same doctor on Friday at 11. Choose an alternative or type “11:30 is fine”, then confirm.
6. Try “Kal dentist ki appointment book kar do” or use **Browse slots**. A visit’s **Reschedule** and **Cancel** controls also work without a model.

## Stack and trust boundaries

Next.js App Router, TypeScript, React, Tailwind CSS, Lucide, locally bundled fonts, PostgreSQL via `pg`, Zod, Gemini and OpenRouter. Production targets Supabase PostgreSQL and Vercel's Node runtime.

- The clinic clock in [lib/clock.ts](lib/clock.ts) defaults to Tuesday 15 December 2026 at 09:00 in Asia/Karachi. Booking decisions use that clock. Session and proposal expiry and history timestamps use elapsed real time. The original seed dates remain fixed when you change the demo clock.
- [db/001_clinic.sql](db/001_clinic.sql) defines the private `shifa` schema with row-level security. The server uses the schema owner. Table access is never exposed to the browser. The installer uses per-user salts and scrypt password hashes. Random session tokens live in HttpOnly SameSite cookies, secure in production. PostgreSQL stores only their keyed digests. Logout revokes the session.
- The server scopes each request to the authenticated user. Model inputs contain the current message and limited context for that user's request. No database credentials, SQL tools or other patients’ records enter the prompt. The [Gemini adapter](https://ai.google.dev/gemini-api/docs/openai) requests structured intent fields. A missing key, timeout, HTTP error or unusable structured response triggers [OpenRouter](https://openrouter.ai/docs/guides/features/structured-outputs). Zod rejects extra keys. The server generates all factual responses. The model cannot grant consent.
- [lib/engine.ts](lib/engine.ts) reads the clinic schedules, checks 30-minute slots and computes actual alternatives. Every write requires a current patient-owned proposal. A 15-minute expiry, ownership check, row locks, single-use state and a partial unique index on booked doctor/time prevent replay and conflicts. A failed reschedule retains the previous visit. Change history commits with each successful mutation. Reset uses an exclusive PostgreSQL advisory lock.
- Emergency messages direct patients to [Islamabad's 1122 emergency service](https://www.mci.gov.pk/Welcome/dir/2) or the nearest emergency department. The assistant does not diagnose or prescribe.

## Local installation

Use Node 24, npm and an empty PostgreSQL database. In Windows PowerShell use `npm.cmd` and `npx.cmd` if script execution is restricted.

1. Run `npm ci`. Copy `.env.example` to `.env.local`. Set `DATABASE_URL` to your own database and add a fresh `SESSION_SECRET`. Generate it with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`.
2. Run `npm run db:setup` once. It installs the migration, accounts and [seed](db/seed.sql) in a transaction. It refuses to replace an existing schema. Do not run this on each deployment.
3. Run `npm run dev` and open [localhost](http://localhost:3000). For a production build, run `npm run build` and `npm start`.

| Variable | Purpose |
| --- | --- |
| DATABASE_URL | Server-only PostgreSQL connection string. Use a dedicated database. |
| SESSION_SECRET | Random secret of at least 32 characters. |
| CLINIC_TODAY, CLINIC_TIME | ISO calendar date and 24-hour local time, default 2026-12-15 and 09:00. |
| GEMINI_API_KEY, GEMINI_MODEL | Primary provider with `gemini-3.5-flash-lite`. Set both in the server's ignored `.env.local`. |
| OPENROUTER_API_KEY, OPENROUTER_MODEL | Secondary provider with [openrouter/free](https://openrouter.ai/openrouter/free). Set both in `.env.local`. |
| TEST_DATABASE_URL | Optional localhost connection with CREATEDB for isolated tests. |

## Production deployment

1. Reuse the already initialized dedicated Supabase project if available; otherwise make a new one. Copy the [transaction pooler](https://supabase.com/docs/guides/database/connecting-to-postgres/serverless-drivers) URI from **Connect**. Use the full `postgres.PROJECT` user, URL-encoded password and pooler hostname. Keep TLS verification enabled.
2. Configure the Supabase pooler URI and both providers in the ignored `.env.local`. The database client uses the [Supabase CA](https://supabase.com/docs/guides/platform/ssl-enforcement) and verifies the hostname. Only the password component of the URI should be percent-encoded. Optional `.env.deploy` overrides the database and session configuration for deployment. Its template database placeholder falls back to the local pooler setting. The deployment script prefers API credentials from `.env.local`.
3. Run `npx vercel login` then `npm run deploy`. If you have multiple teams, set `VERCEL_SCOPE` to the chosen team slug. The script detects the schema, seeds only a fresh one, links a dedicated project named from a hash of the Supabase project user and sends production variables through [Vercel CLI stdin](https://vercel.com/docs/cli/env). It replaces matching production variables in that project and runs [production deployment](https://vercel.com/docs/cli/deploy). Do this before the contest deadline.
4. Use the production domain. Turn off deployment protection for the demo if public access is blocked. Run `npm run verify -- https://YOUR-PRODUCTION-DOMAIN` to check landing access, all logins, dashboards and logout without mutating visits. Test in a private window and on mobile data. Check for Gemini attribution on an ordinary free-text request.
5. Fill in the submission table. Record the workflow on the deployed app in three minutes or less. Verify the public video, repository and live links before submitting.

## Verification and limits

- Run `npm run typecheck`, `npm run build`, then `npm test`. The suite creates a randomly named local test database, starts the built server on a free loopback port, and drops only that generated database. It refuses remote test connections. Provider tests intercept calls with controlled JSON, invalid output and outages.
- Run `npm test -- --browser` with Chrome installed for the same tests plus desktop and narrow-screen flows. Screenshots are ignored under `tmp/`. Set `BROWSER_CHANNEL=msedge` to use Edge.
- This is a public demonstration with shared fictional accounts, including a reset-capable admin. Do not enter personal health information. Anyone with a demo login can access that fictional account's history.
- Include `--judge` to run the schedule matrix, forced write race, restart test and Chrome accessibility checks. The suite accepts a local `TEST_DATABASE_URL` in `.env.test.local`. Add `--live-ai` only when you want two real prompts with fictional data. That check requires both API keys and expects Gemini to handle both requests.
- Gemini has a 6.5 second timeout and OpenRouter has 8.5 seconds. Basic mode is the final fallback for common phrasing. The manual path works independently. Alternative search looks ahead up to 60 days. The chat view displays the most recent 60 messages.
- Public deployment, ongoing model quota and physical mobile access still need verification. See [QA_REPORT.md](QA_REPORT.md).
