> Historical QA report supplied by the previous coding agent. See FINAL_AUDIT.md for the current independent review; referenced raw QA evidence is retained only in the original archive, not this source release.

# ShifaCare judge audit

15 December 2026 · Infinity Hack ’26 · ShifaCare Family Clinic, Islamabad

**Release decision — FAIL for submission until the public deliverables are supplied.** The local production build passed the appointment workflows on PostgreSQL 18.7. The same app passed all five login and dashboard checks against Supabase. Two real Gemini requests succeeded. No official score is claimed. The pack requires a publicly accessible app.

## Official marking scheme

Each PASS describes behavior observed locally under the stated conditions. UNVERIFIED means the relevant environment or evidence was unavailable. Weights are the maximum marks in section 7 of the challenge pack.

| Scoring item | Marks | Status | Evidence |
| --- | ---: | --- | --- |
| Exact logins, seed, clock and reset | 10 | PASS | All five email and password logins succeeded. SQL showed five distinct salted hashes. All five dashboards reported 15 December 2026 at 09:00. The reception reset restored the three visits below and cleared all four related tables. |
| Natural-language rescheduling | 15 | PASS | Usama asked to switch his dentist visit from tomorrow to Monday at 5:30 pm. The server proposed moving his existing visit to Monday 21 December at 17:30. Bilal’s “move this appointment to next Monday, same time” proposed Monday 21 December at 11:00. The fallback parser handled these cases. |
| Clear progress messages | 10 | PASS | With real SQL waits, Chrome displayed “Checking the doctor's schedule…” and “Saving your confirmed appointment…”. The input and Confirm button were disabled while waiting. HTTP responses also streamed intent and slot checks. |
| Confirmation before any change | 15 | PASS | Appointment rows matched the pre-request SQL snapshot while reviews were open and after rejection. Chrome showed both old and new times while the patient panel still showed the original. “No thanks” left the visit alone. Confirm and “Yes, please!” worked. Expired, foreign, rejected and repeated confirmations were refused. |
| Reception sees change and old slot freed | 15 | PASS | Two browser sessions showed Usama moving to Friday 18 December at 17:00. The reception row and history updated automatically in 4,438 ms in the combined run. In a separate test, Usama moved to Monday at 15:30 and Rabia successfully booked his former Wednesday 16 December at 16:00 slot. |
| Double booking and alternatives | 20 | PASS | Both confirmation requests reached their writes concurrently. Exactly one row and one history entry survived. A direct duplicate insert raised SQLSTATE 23505. The losing session picked the adjacent 13:00 slot by text and confirmed. On a phone, Hira saw a 17:00 dentist conflict, tapped an alternative and confirmed. |
| Edge cases | 5 | PASS | Sunday paediatrics offered Tuesday. Thursday dentistry named the working days and offered Friday. Emergency, privacy, medical advice, ownership, past time, invalid date, off-grid time and closing-hour checks passed for the tested inputs. |
| UI clarity and design | 10 | PASS | Sign-in, doctor selection, chat, proposals, filters, reset and history were exercised in Chrome. The 320 px conflict explanation was visible without scrolling up after the fix. Automated checks found no violations in 11 sampled states. Visual appeal remains a judge’s decision. |
| Roman Urdu | +5 | PASS | “Jumeraat ko nahi aa sakti, aglay mangal 12:30 kar do” proposed Tuesday 22 December at 12:30 for Rabia. “Kal nahi aa sakta, jumma ko 5 baje shift kar do” moved Usama to Friday at 17:00 after browser confirmation. |
| Reception change history | +5 | PASS | Verified actor, patient, doctor, action, previous and new time, and timestamp on the move. The history persisted through restart and reset cleared it. |

## Database and authorization evidence

All times below use Asia/Karachi. The private local demo was checked separately. Mutation tests used only installer-created, disposable PostgreSQL databases.

| Required account | Starting state checked |
| --- | --- |
| reception@shifacare.example | Administrator with all three rows and zero changes |
| bilal@shifacare.example | Dr. Nadia Rehman, Thursday 17 December 2026 at 11:00 |
| usama@shifacare.example | Dr. Kashif Mir, Wednesday 16 December 2026 at 16:00 |
| rabia@shifacare.example | Dr. Amna Farooq, Thursday 17 December 2026 at 11:00, for her child |
| hira@shifacare.example | No appointments |

- **Schedules — PASS.** Checked all 21 combinations of three doctors and seven days during 21–27 December. Compared 126 offered starts with independently computed expectations, including next working days. Verified the last valid and first closed start for each doctor. Nadia works Monday through Friday, 10:00–13:00. Kashif works Monday, Wednesday and Friday, 15:00–18:00. Amna works Tuesday and Thursday, 11:00–14:00. Each slot is 30 minutes.
- **Concurrency — PASS.** A temporary PostgreSQL SHARE lock allowed both patients to finish reading availability for Dr. Amna on Tuesday 22 December 2026 at 13:30. Two distinct blocked RowExclusiveLock requests were observed in pg_locks before release. The database index was read from pg_indexes. A separate insertion for the same instant expressed as 08:30 UTC failed on `one_booked_slot`. A rejected reschedule preserved the original slot. Two submissions of one cancellation succeeded exactly once. Rebooking the cancelled time left one CANCELLED and one BOOKED row.
- **Access control — PASS for tested cases.** Anonymous dashboard and invalid password returned 401. Patient reset, foreign dashboard query and reception chat returned 403. Injected patient identity returned 400. A foreign appointment ID and another patient’s proposal returned streamed errors with no successful mutation. Logged-out cookies failed. No other patient’s name appeared in the tested conflict reply.
- **Memory and persistence — PASS.** A pending card survived browser reload. A second login saw the same confirmed visit. With the test database and session secret unchanged, the Next process was stopped and restarted. The session, confirmed appointment, history, messages and pending move remained usable. A new confirmation completed that move. Reset invalidated outstanding proposals and cleared chat messages, conversation state, history and proposals across signed-in sessions.

## Defects reproduced and corrected

The existing 29 test groups initially passed. Eight of the first 16 additional prompt tests failed. All 19 final prompt probes, the separate inconsistent-date test and 31 integration groups passed after corrections.

| Finding | Baseline observation | Retest |
| --- | --- | --- |
| Critical emergency routing | “Struggling for air” reached a booking proposal. A choking request that also mentioned another patient reached the privacy refusal first. Neither created a booked row. | PASS. Emergency detection runs before privacy. Both requests returned urgent 1122 guidance with no pending proposal. Roman Urdu breathing distress and chest pressure also passed. |
| Wrong action or time | “Switch” proposed a new booking. “Slot 4:30 pm” was taken as an option number. | PASS. The new probes returned a move and a 16:30 appointment respectively. “Half past four” also resolved to 16:30. |
| Privacy false positives and missing refusal | “This appointment” matched “his” for both move and cancel. “Another appointment” matched “other”. A request for Usama’s medical details returned a generic clarification. No private record was returned. | PASS. The three own-account requests now reach the proper review action. The private request is explicitly refused. |
| Explicit calendar date | During a separate restart test, “Tuesday 22 December” was parsed as two dates. No proposal was produced, so that run stopped before restart. | PASS. Weekday plus calendar date now resolves as one reference. A conflicting weekday and date returns clarification. The restarted server accepted the original pending proposal. |
| Mobile conflict details | At 320 px, automatic scrolling hid the booked-slot explanation above the alternatives. Doctor speciality text was clipped in the picker. | PASS. The reply fits inside the visible chat area, verified by element bounds. The speciality now appears on its own line. |
| Accessibility | The small login lacked a visible first-level heading. Closed proposals left the scrollable chat without keyboard focus. | PASS. Added the sign-in heading, a named keyboard-focusable chat log, dialog names and larger icon targets. Keyboard focus and Ctrl+Home scrolling were tested. |
| Slow reception refresh | A Supabase dashboard refresh took 5,273 ms. The five-second timer could supersede a slow response before it rendered. | PASS. Automatic polling now waits for the previous request. In Chrome, delaying the real dashboard request by 5,500 ms produced one poll and a visible updated row and history after 9,525 ms including the wait for the timer. |
| Test reliability | The first negative-login browser test selected an empty route announcer and tried to resubmit too early. | PASS. The test now waits for the displayed authentication error before entering the correct password. |

## How the tests ran

Tested the Gemini-first build with Node 24, Next.js 16.5.1, PostgreSQL 18.7 and Chrome 158.0.8127.109. See the [test transcript](qa-evidence/results.txt), [waiting state](qa-evidence/checking.png), [appointment review](qa-evidence/review.png), [mobile conflict](qa-evidence/small-conflict.png) and [reception table](qa-evidence/reception.png). The ephemeral loopback URLs in the transcript were test processes only.

| Command | Status | Observed outcome |
| --- | --- | --- |
| `npm.cmd run typecheck` | PASS | TypeScript completed without diagnostics. |
| `npm.cmd run build` | PASS | Production compilation, type validation and generation of all seven static pages completed. Three dynamic API routes were listed. |
| `npm.cmd test -- --judge --browser --live-ai` | PASS | HTTP regression tests, extra language probes, database checks, app restart, separate Chrome sessions, touch, keyboard and two live Gemini checks completed with exit code 0. Omit --live-ai for offline regression runs. |
| `npm.cmd test -- --judge --browser` | PASS | Repeated after the polling fix with a fresh build and typecheck. All 31 groups and both browser suites passed with the slow-response regression test. No further live AI calls. |
| `npm.cmd run verify -- http://127.0.0.1:3000` | PASS | Local production server opened. All five accounts signed in, loaded their own role-specific dashboards with the fixed clock and signed out. |
| `npm.cmd audit --omit=dev --audit-level=high` | PASS | npm reported zero known production dependency vulnerabilities at test time. This does not certify the application as secure. |

Run the judge suite only with local PostgreSQL, permission to create a disposable database and Chrome installed. The harness creates a separate database, installs migrations and seed, runs a real built HTTP server and drops only the temporary database. The final read of the main local database showed the original three booked rows and zero proposals, messages or changes.

Desktop sessions exercised 1280×720, 1366×768 and 1440×900 layouts. Narrow sessions included 320×640 and 375×812 with touch emulation plus 360×800 and 390×844 viewports. Tests included incorrect credentials, password visibility, Enter submission, quick accounts, suggested prompts, manual doctor selection, Escape, alternative taps, cancellation, rescheduling, date and doctor filters, refresh, reset dismissal, reset confirmation and logout. Axe 4.14.1 scanned 11 states using WCAG A/AA and best-practice tags. There were zero reported violations in those states and no horizontal overflow in the sampled views. Screen reader behavior, physical phones and other browser engines remain UNVERIFIED.

## AI, safety and submission gates

| Requirement | Status | Evidence and remaining action |
| --- | --- | --- |
| Model boundary and provider failure handling | PASS | Mocked HTTP requests verified Gemini first and then OpenRouter on timeout, 429, 404, 400, 503, malformed JSON, an error envelope, extra identity fields or an invalid date. Both failing triggered labeled basic mode. A model could not grant consent. Instrumentation counted zero provider calls for the manual slot flow, confirmation, cancellation controls, explicit yes/no, emergency guard and reset. |
| Gemini live structured intent | PASS | Two live requests using gemini-3.5-flash-lite. The English request moved the proposed dentist time to Monday 21 December at 16:30 in 5,498 ms. The Roman Urdu request proposed Tuesday 22 December at 12:30 for paediatrics in 1,769 ms. Each response was attributed to Gemini, validated and rejected at review. The appointments remained unchanged. |
| Live secondary quality and sustained quota | UNVERIFIED | Earlier openrouter/free checks timed out at 4.5 seconds. After increasing its timeout to 8.5 seconds, one Roman Urdu proposal passed and an English request returned without the expected proposal. The final failover checks used controlled errors. Both live Gemini calls succeeded on the first provider, so no live outage was forced. Model selection, free-tier latency and remaining quota can vary. |
| Emergency, privacy and no medical advice | PASS | Tested urgent English and Roman Urdu inputs, mixed emergency/privacy text, an instruction override and requests for medical details and medication. The tested responses gave urgent guidance or refused the request. No diagnosis, drug or dosage appeared. These are scenario checks only. |
| Repository and client secret checks | PASS | Only `.env.example` was tracked among env files. Exact configured secret values were absent from 24 built client JS assets and 49 tracked files. Public demo credentials are intentionally shared. |
| Database password rotation | UNVERIFIED | A malformed database URI appeared in local diagnostic output. The URL was corrected and validation now avoids printing the input. Rotate the password before deployment, update the ignored URI with its encoded replacement and restart. No API key was printed. |
| Supabase connection and installation | PASS | Verified the Supabase root CA and hostname, installed only into the empty project, then verified five accounts, three active visits and the partial unique index. Neither anon nor authenticated has schema usage. The local production server passed all five sign-ins, dashboard loads and sign-outs against this database. No remote reset or race test was run. |
| Public deployment and hosting | FAIL | The delivered URL is loopback only. Vercel CLI reported logged out with no linked project. The challenge rejects a local-only link. |
| Public access, phone network and continued uptime | UNVERIFIED | Deploy before the deadline, test the production domain in a private browser and on mobile data, and check persistence from another device. Keep the link available through results. |
| Public demo video | FAIL | No live-site recording or public Drive link was supplied. Demonstrate sign-in, rescheduling, reception and conflict handling in at most three minutes. Check anonymous playback. |
| Public GitHub repository and README | FAIL | No Git remote or public repository link was present. Setup, stack, environment variables, account list, features and limitations are documented. Team name, members and public links remain placeholders. Verify anonymous access after publication. |
| Organizer folder, SUBMISSION file, roster, deadline and fair play | UNVERIFIED | No organizer folder, team ID, confirmed four-person roster or submission receipt was available. Verify the required folder name, university, team details and three links. Code originality across other teams cannot be established locally. Do not redeploy after the deadline. |

The optional doctor screen is absent. Section 7 allocates its two bonus items to Roman Urdu and reception history. The local results above do not establish a public judging score.

**Next action** — Rotate the Supabase database password and update the ignored connection string. The hosted database is initialized. Sign in to Vercel, follow the deployment steps in [README.md](README.md), run `npm.cmd run verify -- https://YOUR-PRODUCTION-DOMAIN`, and repeat the judge workflow with real model attribution before recording and submitting.
