# ShifaCare — final release handoff

The existing application is preserved, including both dashboards, persistent PostgreSQL booking engine, Gemini-first AI, OpenRouter fallback, confirmation, Roman Urdu and reception history. This archive contains source only; private values and Windows dependencies are excluded.

## Fastest path on your Windows laptop

1. Back up the old project folder. Extract this ZIP into a NEW folder. Open that folder in VS Code. Use Node 24 (`node -v`).
2. Copy `.env.example` to `.env.local`. Fill in your **rotated** Supabase pooler URI (URL-encode only the password), new Gemini key, new OpenRouter key, and a fresh session secret. Generate the session secret in the terminal with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. The original archive contained actual secrets; revoke/rotate them before publication. Do not copy `.env.deploy` from the old project; it can override the new connection. Never publish `.env.local`.
3. Run these commands in the new project's terminal:

```powershell
npm.cmd ci
npm.cmd run preflight -- --ai
npm.cmd run typecheck
npm.cmd run build
```

The preflight only reads the database and optionally sends one synthetic message per AI provider. The previous developer's report indicates that your Supabase database already contains the schema, demo accounts and seed appointments. **Do not run db:setup or reset the database merely to check connectivity.** If the database preflight fails, fix the connection first. If the schema is genuinely absent in a dedicated new database, run `npm.cmd run db:setup` once. If OpenRouter fails but Gemini passes, the primary AI may still be functional; resolve the backup if possible and test the actual chat workflow. Never publish without working demo accounts.

4. Run `npm.cmd run dev` (or `npm.cmd run start` after build) and open http://localhost:3000. Test the patient and reception accounts. Stop the dev server with Ctrl+C if necessary.
5. Deploy using the existing automated script:

```powershell
npx.cmd vercel login
npm.cmd run deploy
```

The script checks the database, preserves an existing clinic schema, configures server environment variables and deploys the production version. It requires your own authorized Vercel account and working internet. If the CLI flags fail, use the dashboard route below. Do not deploy after the official deadline.

### Dashboard route (alternative)

Create a new GitHub repository, push the source with `.gitignore` in place and confirm no private files are tracked. In Vercel choose Add New > Project, import that repository, use the Next.js preset and Node 24. Add all eight variables from `.env.example` in production Environment Variables using your actual local values; use secret type for credentials. Click Deploy. Copy the production domain, not a protected preview. Ensure deployment protection does not block the public production domain. This is a fictional demo with shared accounts; do not put real patient information into it.

6. `npm.cmd run verify -- https://YOUR-PRODUCTION-DOMAIN` checks all five demo accounts on the actual site. Also test incognito and a phone on mobile data. Run the following judge workflow before recording:
   - Reception: reset demo data once; log out.
   - Bilal: “Parson busy hoon, Friday same time kar do.” Verify old appointment remains until Confirm, then confirm.
   - Reception: verify Friday 18 December at 11:00 and the change history.
   - Hira: request Dr. Nadia on Friday at 11; confirm the slot is refused and real alternatives are shown. Select an alternative and confirm if needed.
   - Check a weekend request and emergency/privacy refusal. Reset again if you want judges to start with the original seed.
7. Record a maximum 3-minute video of the live site, share on Google Drive (Anyone with link / Viewer). Fill README team details and URLs, make the GitHub repository public, and fill `SUBMISSION.txt` with all three verified public links. Submit in the organizers' TeamID - TeamName folder before the deadline. No redeployment after the deadline.

## Verification boundary

See `FINAL_AUDIT.md` for newly executed checks and `QA_REPORT.md` for the previous agent's reported test results. The source ZIP is not itself a live deployment. No live secrets were used in this review. No hosted records were modified. Public links, current database connectivity and quota must be checked on your laptop.
