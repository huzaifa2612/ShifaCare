# Working on ShifaCare
Read PROJECT_STATE.md first. Keep the fixed clinic clock in lib/clock.ts. The booking engine must never trust patient IDs or facts from the browser or the model. Only a patient confirming their own current proposal may change a booking. Keep the partial unique index and transaction boundaries intact.
Use npm.cmd on Windows. Test on isolated PostgreSQL only. Never reset a shared database to run tests. Keep credentials in ignored files, never print them. Run typecheck, build and integration tests before handoff. Update PROJECT_STATE.md and commit stable checkpoints. Do not publish after the competition deadline.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
