<div align="center">

  <h1><img src="readme-assets/banner.png" alt="ShifaCare — AI-Powered Clinic Booking Assistant" width="100%" /></h1>

  <p><strong>Book, reschedule and manage clinic appointments through natural-language conversations.</strong></p>

  <p>
    <img src="readme-assets/tech-next-js.png" alt="Next.js" height="28" />
    <img src="readme-assets/tech-typescript.png" alt="TypeScript" height="28" />
    <img src="readme-assets/tech-react.png" alt="React" height="28" />
    <img src="readme-assets/tech-postgresql.png" alt="PostgreSQL" height="28" />
    <img src="readme-assets/tech-supabase.png" alt="Supabase" height="28" />
    <img src="readme-assets/tech-gemini-ai.png" alt="Gemini AI" height="28" />
    <img src="readme-assets/tech-vercel.png" alt="Vercel" height="28" />
  </p>

  <p>
    <a href="https://shifa-care-phi.vercel.app/"><img src="readme-assets/live-demo.png" alt="Live Demo" height="38" /></a>
    <a href="#local-setup"><img src="readme-assets/run-locally.png" alt="Run Locally" height="38" /></a>
    <a href="#architecture-overview"><img src="readme-assets/architecture.png" alt="Architecture" height="38" /></a>
    <a href="#test-results"><img src="readme-assets/testing-qa.png" alt="Testing and QA" height="38" /></a>
  </p>

  <p><a href="https://shifa-care-phi.vercel.app/"><strong>shifa-care-phi.vercel.app</strong></a></p>

</div>

---

<a name="section-project-overview"></a>

## ![Project Overview](readme-assets/heading-project-overview.png)

ShifaCare is a full-stack appointment-management system for a fictional family clinic in Islamabad. It enables patients to book, reschedule, cancel and check appointment availability by chatting in English or Roman Urdu. Reception staff can monitor appointments and their change history through a separate dashboard.

The project was developed collaboratively during a three-hour hackathon challenge. Rather than letting an AI model directly modify clinic records, we designed the application so that the model interprets the patient's request while the backend controls availability, permissions, confirmation and database writes.

This approach addresses scheduling conflicts and reduces repetitive administrative work without making appointment management dependent on an AI provider.

> **Project scope:** A working hackathon MVP using fictional accounts and clinic data. It is an appointment assistant, not a medical diagnosis or treatment system.

<a name="app-preview"></a>

## ![Application Preview](readme-assets/heading-application-preview.png)

### Patient Portal

<p align="center">
  <img src="readme-assets/patient-portal.png" alt="Patient portal showing a rescheduling proposal, current appointment and doctor schedules" width="900" />
</p>
<p align="center"><em>Patients review the proposed change before confirming it. The existing appointment stays unchanged during review.</em></p>

### Reception Dashboard

<p align="center">
  <img src="readme-assets/reception-dashboard.png" alt="Reception dashboard showing appointment statistics, doctor and date filters, and change history" width="900" />
</p>
<p align="center"><em>Reception staff can monitor bookings, cancellations and appointment history in one place.</em></p>

<details>
<summary><strong>View mobile appointment conflict handling</strong></summary>

<p align="center">
  <img src="readme-assets/mobile-conflict.png" alt="Mobile portal offering alternative appointment times when a requested slot is booked" width="320" />
</p>
<p align="center"><em>When a requested slot is unavailable, the assistant offers actual available alternatives.</em></p>

</details>

<a name="section-key-features"></a>

## ![Key Features](readme-assets/heading-key-features.png)

| Patient Portal | Reception Portal |
| --- | --- |
| English and Roman Urdu conversational assistant | View all patient appointments |
| Book, reschedule and cancel appointments | Filter by doctor and date |
| Check availability and browse 30-minute slots manually | Counts for booked, today's and cancelled visits |
| Confirmation cards and alternative time suggestions | Automatic refresh approximately every five seconds |
| Upcoming appointments and persistent chat context | Appointment change history and manual refresh |
| Role-specific sign-in and responsive interface | Administrator-only reset of fictional demo data |

### Engineering Highlights

- **AI with a controlled trust boundary:** Structured intent extraction, validated with Zod; schedule decisions and database operations remain server-controlled.
- **Conflict-safe scheduling:** Availability is checked before a proposal is created and again at confirmation. PostgreSQL also enforces slot uniqueness.
- **Explicit consent:** Every booking change requires a patient-owned, current confirmation proposal.
- **Graceful degradation:** Gemini, OpenRouter, deterministic parsing and manual selection provide multiple ways to complete an appointment request.
- **Persistent state:** Appointments, proposals, conversation context, sessions and change history are stored in PostgreSQL.

<a name="section-technology-stack"></a>

## ![Technology Stack](readme-assets/heading-technology-stack.png)

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js App Router, React, TypeScript, Tailwind CSS, Lucide React |
| Backend | Next.js Route Handlers, Node.js, Zod |
| Database | PostgreSQL, `pg`, Supabase |
| AI integration | Google Gemini 3.5 Flash Lite, OpenRouter, rule-based fallback |
| Deployment | Vercel, Supabase |
| Testing | Node.js assertions, Playwright Core, axe-core, TypeScript |

<a name="architecture-overview"></a>

## ![System Architecture](readme-assets/heading-system-architecture.png)

```mermaid
flowchart TD
    P["Patient portal"] --> API["Next.js API routes"]
    R["Reception portal"] --> API
    API --> AUTH["Session and role validation"]
    AUTH --> CHAT["Conversation controller"]
    AUTH --> DASH["Dashboard and demo reset"]
    CHAT -->|Free text| AI["Gemini / OpenRouter / rule-based parser"]
    AI --> Z["Validated structured intent"]
    Z --> S["Scheduling engine"]
    CHAT -->|Manual selection| S
    S --> DB[("PostgreSQL / Supabase")]
    S --> REVIEW["Patient reviews pending proposal"]
    REVIEW -->|Explicit confirmation| CHECK["Revalidate and commit transaction"]
    REVIEW -->|Reject| NO["No appointment changes"]
    CHECK --> DB
    DASH --> DB
    DASH --> R
```

The browser communicates with Next.js API routes rather than connecting directly to the database. The server obtains the patient identity from the authenticated session, not from the AI response or a browser-supplied patient ID.

### AI and Fallback Design

| Priority | Method | Responsibility |
| --- | --- | --- |
| 1 | Gemini (`gemini-3.5-flash-lite`) | Primary structured intent extraction |
| 2 | OpenRouter (`openrouter/free`) | Secondary provider if the primary fails |
| 3 | Deterministic parser | Handles supported English and Roman Urdu phrases without an AI provider |
| 4 | Manual selection | Browse doctor schedules and manage appointments directly through UI controls |

Missing keys, provider errors, timeouts and invalid structured responses trigger fallback handling. Gemini has a 6.5-second timeout; OpenRouter has an 8.5-second timeout. The interface identifies basic language mode when it is used.

The LLM extracts the intended action, doctor, date and time; it cannot grant consent, execute SQL or decide whether a slot is actually available. ShifaCare integrates pretrained models through APIs. No model was trained or fine-tuned for this project.

<a name="section-how-it-works"></a>

## ![How It Works](readme-assets/heading-how-it-works.png)

Consider Bilal, who already has an appointment with Dr. Nadia on Thursday, 17 December at 11:00.

1. He enters: **"Parson busy hoon, meri appointment Friday same time kar do."**
2. The assistant identifies a rescheduling request and the relevant date/time references.
3. The backend resolves the dates against the configured clinic clock, finds Bilal's own appointment and checks the doctor's schedule and existing bookings.
4. A pending proposal displays the existing appointment and the new time, Friday, 18 December at 11:00, if it is available.
5. Bilal confirms or rejects the proposal. No appointment is modified before confirmation.
6. On confirmation, the server rechecks ownership, availability and expiry before applying the change in a transaction.
7. The patient dashboard updates; reception retrieves the updated visit and change history on its next refresh.

### Scheduling and Double-Booking Prevention

The engine validates working days, clinic hours, past dates, half-hour slot alignment and the closing-time boundary. Alternative search checks actual bookings and schedules within a maximum 60-day lookahead.

Availability checks alone cannot prevent a race between two simultaneous confirmations. ShifaCare therefore uses a partial unique index in PostgreSQL:

```sql
CREATE UNIQUE INDEX one_booked_slot
ON appointments (doctor_id, starts_at)
WHERE status = 'BOOKED';
```

Together with transactions, row-level locks and conflict handling, this ensures only one active booking can occupy a particular doctor/time slot. Cancelled appointments do not block that slot. If a reschedule conflicts, the original appointment remains intact and the patient receives alternative options.

Pending proposals expire after **15 minutes of real time** and are single-use. Rejected, expired, foreign or previously handled proposals cannot successfully change an appointment.

<a name="section-database-design"></a>

## ![Database Design](readme-assets/heading-database-design.png)

All application data is stored in a private PostgreSQL schema named `shifa`.

| Table | Responsibility |
| --- | --- |
| `users` | Patient and reception identities, roles and password hashes |
| `sessions` | Session token digests and expiration |
| `doctors` | Doctor profiles and specialties |
| `schedules` | Weekly working days and opening/closing times |
| `appointments` | Booked and cancelled patient visits |
| `proposals` | Pending, accepted, rejected, expired and conflicting proposals |
| `chat_messages` | Persistent patient conversation history |
| `conversation_state` | Patient-specific context for follow-up requests |
| `changes` | Audit history of successful booking, move and cancellation operations |

The database uses primary and foreign keys, check constraints, indexes and transactional operations. Row-level security is enabled on the private tables; the application connects server-side using the schema owner, so per-patient access control is enforced by server authorization and scoped SQL queries.

### Authentication, Privacy and Safety

- Salted scrypt password hashing and random session tokens stored as HMAC digests.
- Eight-hour sessions with HttpOnly, SameSite cookies and Secure cookies in production.
- Server-side role checks, patient-owned proposal validation and parameterized database queries.
- Strict Zod validation for chat and authentication, plus request-origin checks for JSON mutations.
- AI input limited to the current message and selected conversational context; no database tools or credentials are passed to the model.
- Supported emergency, privacy and medical-advice requests receive conservative responses rather than routine booking proposals.

These measures are implemented safeguards for a demo, not a security or healthcare compliance certification.

<a name="section-project-structure"></a>

## ![Project Structure](readme-assets/heading-project-structure.png)

```text
ShifaCare/
├── app/
│   ├── api/
│   │   ├── session/route.ts
│   │   ├── chat/route.ts
│   │   └── dashboard/route.ts
│   ├── page.tsx
│   ├── layout.tsx
│   ├── clinic.tsx
│   ├── patient.tsx
│   ├── reception.tsx
│   ├── shared.tsx
│   ├── art.tsx
│   ├── globals.css
│   └── icon.svg
├── lib/
│   ├── auth.ts
│   ├── chat.ts
│   ├── provider.ts
│   ├── language.ts
│   ├── engine.ts
│   ├── clock.ts
│   ├── db.ts
│   ├── connection.mjs
│   ├── dashboard.ts
│   └── types.ts
├── db/
│   ├── 001_clinic.sql
│   └── seed.sql
├── scripts/
│   ├── setup.mjs
│   ├── deploy.mjs
│   ├── verify.mjs
│   ├── test.mjs
│   ├── browser.mjs
│   ├── judge.mjs
│   ├── judge-browser.mjs
│   └── mock-provider.cjs
├── qa-evidence/
├── readme-assets/
├── .env.example
├── .gitignore
├── .vercelignore
├── package.json
├── package-lock.json
├── next.config.ts
├── postcss.config.mjs
├── tsconfig.json
├── PROJECT_STATE.md
├── QA_REPORT.md
└── README.md
```

The tree shows the project source archive layout with the README assets added. Generated dependencies, build output, local database files and private environment files are omitted.

| Module | What it does |
| --- | --- |
| `app/clinic.tsx` | Sign-in, role-specific portal selection, refresh and UI state |
| `app/patient.tsx`, `app/reception.tsx` | Patient chat and appointment controls; reception filters, totals and history |
| `app/shared.tsx`, `art.tsx`, `globals.css` | Shared UI helpers, illustrations and responsive styling |
| `lib/auth.ts` | Login, logout, session verification and role authorization |
| `lib/chat.ts`, `lib/language.ts` | Conversation orchestration, structured command schemas, date parsing, basic language mode and safety guards |
| `lib/provider.ts` | Model API adapters, intent extraction and provider failover |
| `lib/engine.ts`, `lib/clock.ts` | Availability, proposals, confirmation and deterministic clinic date/time logic |
| `lib/db.ts`, `lib/connection.mjs` | Connection configuration, pooling, transactions and error responses |
| `lib/dashboard.ts`, `lib/types.ts` | Role-scoped dashboard queries, reset operations and shared data types |
| `db/` | Database migration, doctor schedules and initial demo visits |
| `scripts/` | Database installation, deployment helpers, smoke checks, integration and browser tests |
| `qa-evidence/`, `QA_REPORT.md` | Recorded test output, screenshots and development QA findings |
| `readme-assets/` | README banner, colored headings, navigation graphics, screenshots and QA transcript |

<a name="section-api-reference"></a>

## ![API Reference](readme-assets/heading-api-reference.png)

The API uses session-cookie authentication. There are three route paths with the following supported methods:

| Method | Endpoint | Purpose | Access |
| --- | --- | --- | --- |
| POST | `/api/session` | Sign in or sign out | Public login; session logout |
| GET | `/api/dashboard` | Retrieve role-specific dashboard data | Authenticated |
| POST | `/api/dashboard` | Reset fictional demonstration records | Reception only |
| POST | `/api/chat` | Process text, schedule checks, slot selection and confirmation commands | Patient only |

For example, an authenticated patient's chat request can contain this JSON:

```json
{
  "kind": "text",
  "text": "Book an appointment with Dr. Nadia tomorrow at 11:30"
}
```

The chat endpoint streams newline-delimited JSON (`application/x-ndjson`) for progress and then the updated dashboard. For example, a progress event is:

```json
{"stage":"Understanding your request"}
```

A successful final event contains a `data` object with the patient's own dashboard, messages and any current proposal. It is not an unconditional booking confirmation.

Non-streaming API errors include HTTP 400 (invalid request), 401 (authentication required or invalid credentials), 403 (forbidden action) and 503 (unavailable backend). Once chat streaming begins, errors such as missing appointments or stale proposals are returned as JSON error events within the stream rather than changing the HTTP status.

<a name="local-setup"></a>

## ![Getting Started](readme-assets/heading-getting-started.png)

### Prerequisites

- Node.js 24 and npm
- A dedicated, empty PostgreSQL database (local or Supabase)
- A Gemini API key for the primary AI provider (optional for basic/manual mode)
- An OpenRouter API key for secondary fallback (optional for local use)

### 1. Clone and install

Open Windows PowerShell:

```powershell
git clone https://github.com/huzaifa2612/ShifaCare.git
cd ShifaCare
npm.cmd ci
```

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env.local
node -p "require('node:crypto').randomBytes(32).toString('hex')"
```

Open `.env.local`, set your own database connection string and paste the generated random value as `SESSION_SECRET`. Fill in any AI provider credentials you want to use.

| Variable | Configuration |
| --- | --- |
| `DATABASE_URL` | Your PostgreSQL connection URI. For Supabase, use the transaction pooler URI with verified TLS and an encoded password. |
| `SESSION_SECRET` | Fresh random secret of at least 32 characters |
| `CLINIC_TODAY` | Fixed demo date, defaults to `2026-12-15` |
| `CLINIC_TIME` | Fixed demo time, defaults to `09:00` |
| `GEMINI_API_KEY` | Your Gemini key |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |
| `OPENROUTER_API_KEY` | Your OpenRouter key |
| `OPENROUTER_MODEL` | `openrouter/free` |

Keep the actual `.env.local` private. Only the template, `.env.example`, belongs in the repository.

### 3. Initialize the database

```powershell
npm.cmd run db:setup
```

Run this **once on a new dedicated database**. The installer creates the private schema, five fictional accounts, three doctors and initial appointments in one transaction. It does not overwrite an existing clinic schema.

### 4. Start the application

```powershell
npm.cmd run dev
```

Open **[http://localhost:3000](http://localhost:3000)**.

For production-mode testing:

```powershell
npm.cmd run build
npm.cmd start
```

<a name="section-try-the-demo"></a>

## ![Try the Demo](readme-assets/heading-try-the-demo.png)

The clinic clock is fixed to **15 December 2026, 09:00 AM (Asia/Karachi)** by default, so the original hackathon scenarios remain reproducible. Booking checks use this clock; session/proposal expiry and history timestamps use real time.

### Demo Accounts

All five fictional accounts use the intentionally public demo password: `Demo123!`.

| Account | Role / Initial Appointment |
| --- | --- |
| `reception@shifacare.example` | Reception administrator |
| `bilal@shifacare.example` | Dr. Nadia — 17 Dec 2026, 11:00 |
| `usama@shifacare.example` | Dr. Kashif — 16 Dec 2026, 16:00 |
| `rabia@shifacare.example` | Dr. Amna — 17 Dec 2026, 11:00 |
| `hira@shifacare.example` | No initial appointments |

### Doctor Schedule

All visits last 30 minutes; the clinic is closed Saturday and Sunday.

| Doctor | Specialty | Working Days | Hours (PKT) |
| --- | --- | --- | --- |
| Dr. Nadia Rehman | General Physician | Mon–Fri | 10:00–13:00 |
| Dr. Kashif Mir | Dentist | Mon, Wed, Fri | 15:00–18:00 |
| Dr. Amna Farooq | Paediatrician | Tue, Thu | 11:00–14:00 |

### Suggested Requests

| Account | Example |
| --- | --- |
| Bilal | “Parson busy hoon, Friday kar do.” |
| Usama | “Move my dentist appointment to Monday at 5:30 pm.” |
| Rabia | “Jumeraat ko nahi aa sakti, aglay mangal 12:30 kar do.” |
| Hira | “Book an appointment with Dr. Nadia tomorrow at 11:30.” |

Review the response and confirm the proposed change. Open reception in a separate browser profile to see the updated appointments and history. You can also use **Browse slots** without AI.

> The **Reset demo data** action clears all demo appointments, proposals, conversations and change history, then restores the initial three visits. Use it only in your own dedicated demonstration environment. Do not enter real patient information into these shared demo accounts.

<a name="test-results"></a>

## ![Testing and Quality Assurance](readme-assets/heading-testing-and-quality-assurance.png)

The project’s original development QA report records the results below from a disposable local PostgreSQL database and a production build. Supabase connectivity was checked separately.

| Verification | Recorded Result |
| --- | --- |
| TypeScript type checking and production build | Passed |
| Integration test groups | 31 passed |
| Additional natural-language prompt probes | 19 passed after fixes |
| Doctor/day schedule combinations | 21 checked |
| Concurrent booking and stale proposal tests | Passed |
| Restart persistence and access-control tests | Passed |
| Desktop and narrow-screen Chrome flows | Passed |
| Automated accessibility scans | 11 sampled states, no reported violations |
| Live Gemini intent checks | Two successful requests |
| OpenRouter failover | Controlled failure tests passed; live free-model responses were inconsistent |

These are development test results, not an official competition score or comprehensive accessibility/security audit.

### Run the tests

Use a local PostgreSQL server and an account with `CREATEDB` permission. Set `TEST_DATABASE_URL` in an ignored `.env.test.local` file, pointing to the local server. The harness creates a disposable test database and refuses remote test connections.

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
```

For the expanded judge and browser checks (Chrome installed):

```powershell
npm.cmd test -- --judge --browser
```

Append `--live-ai` only for live model checks with both provider keys configured. Do not point tests or reset operations at a shared production database.

See the [recorded test output](readme-assets/qa-results.txt) for detailed test evidence.

<a name="section-deployment"></a>

## ![Deployment](readme-assets/heading-deployment.png)

ShifaCare is hosted on Vercel with Supabase as its PostgreSQL database. The project includes deployment and verification scripts. Supabase setup and all five account sign-in/dashboard checks were recorded in the development QA report.

- **Live application:** [Launch ShifaCare](https://shifa-care-phi.vercel.app/)
- **Source:** `github.com/huzaifa2612/ShifaCare`
- **Hosting:** Vercel (application), Supabase (database)
- **Configuration:** Server-only environment variables in Vercel; no private credentials in source control.



<a name="section-limitations-and-future-improvements"></a>

## ![Limitations and Future Improvements](readme-assets/heading-limitations-and-future-improvements.png)

| Current Limitation | Possible Improvement |
| --- | --- |
| Fixed demo clock, three seeded doctors and shared fictional accounts | Patient registration and configurable clinic administration |
| Reception refresh uses polling | WebSocket-based live updates |
| Language fallback supports a limited set of phrases | Broader multilingual and conversational coverage |
| AI availability depends on external providers | More robust provider monitoring and evaluation |
| No dedicated doctor portal or reminder services | Doctor dashboards and email/SMS appointment reminders |
| Demo-only security and privacy model | Production-grade authentication, privacy controls and operational monitoring |

ShifaCare is not intended for real-world diagnosis, treatment, emergency triage or clinical record management in its present form.

<a name="section-hackathon-and-team"></a>

## ![Hackathon and Team](readme-assets/heading-hackathon-and-team.png)

| Detail | Information |
| --- | --- |
| Event | Infinity Hack '26 |
| Organizer | Infinity Wave |
| Venue | COMSATS University, Lahore Campus |
| Date | December 15, 2026 |
| Development Duration | 3 hours |
| Project | AI-powered healthcare appointment management |

### Team Members

| Name | University |
| --- | --- |
| Abdul Wahab | The University of Lahore |
| Muhammad Huzaifa | The University of Lahore |

ShifaCare was collaboratively developed by Abdul Wahab and Muhammad Huzaifa during Infinity Hack '26, organized by Infinity Wave at COMSATS University, Lahore Campus, on December 15, 2026.

---

<p align="center">
  <strong>ShifaCare</strong> · Conversational AI with reliable, server-controlled scheduling
</p>
