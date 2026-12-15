# Final release handoff update

Read [START_HERE.md](START_HERE.md) first. The uploaded environment contained credentials and they were excluded from this release. Rotate database password, both API keys and session secret. Run the new read-only `npm run preflight -- --ai`, then build and deploy from your own authenticated laptop. See [FINAL_AUDIT.md](FINAL_AUDIT.md) for independently checked results and blockers. The entries below are the previous developer’s historical report.

# ShifaCare handoff, 15 December 2026

**Exact next action** - Rotate the Supabase database password. A malformed URL appeared in local diagnostic output during setup. Update only the encoded password in the ignored DATABASE_URL in .env.local and any separate deployment override. Restart Next and run npm.cmd run verify -- http://127.0.0.1:3000. No AI key was printed. Keep all private values out of logs, source control and browser bundles.

## Current installation

- The production Next app at http://127.0.0.1:3000 now connects to Supabase with verified TLS. The empty hosted project received the private shifa schema, five accounts and three demo visits. Do not install it again or reset it to run tests. The original .local/pg database is no longer the runtime database.
- Start a built app with npm.cmd run start -- -H 127.0.0.1 -p 3000. Use npm.cmd ci then npm.cmd run build on a fresh checkout. The ignored .env.local holds the connection, session secret, fixed clinic clock and provider credentials. See .env.example and README.md.
- Primary Gemini gemini-3.5-flash-lite (6.5 s), secondary OpenRouter openrouter/free (8.5 s), then labeled deterministic mode and manual controls. Both model outputs must pass the structured intent schema. Confirmation and scheduling remain server-controlled.
- The disposable suite reads TEST_DATABASE_URL from .env.test.local on loopback port 55440. If the QA cluster is stopped, run the following from the project root in PowerShell.

~~~powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D .local\qa-pg -l .local\qa-postgres.log -o "-p 55440 -h 127.0.0.1" start
~~~

## Judge audit and provider checkpoint

- Corrected emergency handling, false privacy matches, appointment switches, explicit dates, time parsing, narrow-screen conflict visibility and keyboard accessibility. See QA_REPORT.md for scoring evidence, remaining limitations and screenshot links.
- Typecheck and build passed. npm.cmd test -- --judge --browser --live-ai passed 31 integration groups, 19 additional prompt checks, 21 doctor/day cases, SQL contention and duplicate rejection, persistence after restart, and browser checks including 11 axe scans. The two real Gemini requests produced correct English and Roman Urdu move reviews. Omit --live-ai for routine regression runs.
- Controlled Gemini failures reached OpenRouter. Both providers failing reached basic mode. No model calls were observed for explicit decisions, manual booking controls, emergency guard or reset. Earlier live OpenRouter results were mixed. Do not assume consistent quota or latency.
- All five Supabase sign-ins, dashboards and sign-outs passed using the local production server. Hosted reception loaded three visits and a refresh took 5.27 seconds. All destructive, concurrency and restart tests ran against isolated local PostgreSQL.
- Prevented overlapping reception polls. Typecheck, production build and the full offline judge and browser run passed again. A 5.5 second delayed response updated reception without a second poll.
- Outstanding work includes password rotation, Vercel authentication, public deployment, real device/network verification, team information, public GitHub and video links, and submission. Vercel CLI was logged out. After rotation and sign-in use npm.cmd run deploy before the deadline, then npm.cmd run verify -- https://YOUR-PRODUCTION-DOMAIN and repeat the judging flow. No public hosting or score has been verified.

## Earlier milestones

The following notes describe previous configurations and are retained for history only.

## ShifaCare checkpoint 0
Read the official pack. Initialized a blank repository. Installed PostgreSQL 18 is available for isolated local verification. Next action is database setup and authentication, then engine, AI, dashboards and tests. No tests yet. External Supabase URL, provider key and authenticated Vercel account missing. See .env.example. No known defects assessed yet.

## Checkpoint 1
Created schema, seed, auth and session endpoint. Local PostgreSQL 18 in .local/pg on 127.0.0.1:55439 uses ignored .env.local. npm run db:setup passed. Verified five users and three correct booked visits by SQL. Typecheck awaiting compiler install. Next implement availability, ownership and transactional proposals.

## Checkpoint 2
Implemented the central demo clock, schedule lookup, alternatives, locked confirmation with conflict recovery, patient-scoped dashboard, reception history and exclusive reset. Dependency installation and npm run typecheck passed. Integration coverage is pending. Next connect intent extraction and conversation memory.

## Checkpoint 3
Chat route streams actual progress and persists messages, choices, proposals and follow-up state. Added strict AI adapters, offline parser, emergency and privacy handling. Typecheck passed. Next build UI and HTTP integration tests. No live AI credentials available.

## Checkpoint 4
Initial production build passed. All 25 integration groups passed against a disposable database and production Next HTTP server using offline parsing. Includes real contention, reset, sessions, expiry, privacy and official judge flows. UI implementation in progress. Live API, hosted database and deployment remain unverified.

## Checkpoint 5
Three responsive screens built with custom Islamabad illustration, doctor portraits, suggested prompts, manual booking, confirmation, filters and automatic updates. npm run typecheck, npm run build and npm test -- --browser passed with local Chrome and 25 HTTP groups. Screenshots under ignored tmp/. Next harden fallback and provider edge cases, polish display, prepare deployment and finish documentation.

## Checkpoint 6
29 HTTP test groups and Chrome passed after strengthening date parsing and adding mock-provider error, failover and model authorization tests. Contested reschedule preserves original. Production npm audit found no known vulnerabilities. Next finish Vercel setup, local run and handoff. Hosted credentials still missing.

## Checkpoint 7
Rebuilt with Asia/Karachi formatting, explicit progress feedback and late-response protection. Typecheck, production build, all 29 HTTP groups and browser automation passed. Installed Vercel CLI via npm exec. whoami reports logged out. Deployment stopped at the placeholder Supabase URI. No cloud changes. A foreground Next server is running on 127.0.0.1:3000. npm run verify passed on all five accounts. Next finalize documentation and check credentials again.
