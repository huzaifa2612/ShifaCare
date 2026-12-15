// Allow a separate production database. API keys come from the ignored local env file.
import { execFileSync, spawnSync } from "node:child_process";
import { randomBytes, createHash } from "node:crypto";
import { parseEnv } from "node:util";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import pg from "pg";
import { connectionOptions } from "../lib/connection.mjs";
import { install } from "./setup.mjs";

function stop(message) {
  console.error(message);
  process.exit(1);
}
const file = existsSync(".env.deploy") ? ".env.deploy" : ".env.local";
if (!existsSync(file))
  stop("Configure .env.local with Supabase and model credentials.");
const env = parseEnv(readFileSync(file, "utf8"));
if (existsSync(".env.local")) {
  const local = parseEnv(readFileSync(".env.local", "utf8"));
  if (!env.DATABASE_URL || env.DATABASE_URL.includes("postgres.PROJECT:"))
    env.DATABASE_URL = local.DATABASE_URL;
  for (const key of [
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "OPENROUTER_API_KEY",
    "OPENROUTER_MODEL",
  ])
    if (local[key]) env[key] = local[key];
}
if (!URL.canParse(env.DATABASE_URL)) stop("Set a valid pooler DATABASE_URL.");
const url = new URL(env.DATABASE_URL);
if (
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  !url.password ||
  !url.hostname.endsWith(".pooler.supabase.com") ||
  !url.username.startsWith("postgres.")
)
  stop(
    "Use the dedicated Supabase pooler URI with the database password URL-encoded.",
  );
env.GEMINI_MODEL ||= "gemini-3.5-flash-lite";
env.OPENROUTER_MODEL ||= "openrouter/free";
if (!env.GEMINI_API_KEY || !env.OPENROUTER_API_KEY)
  stop("Set GEMINI_API_KEY and OPENROUTER_API_KEY in .env.local.");
url.searchParams.set("sslmode", "verify-full");
env.DATABASE_URL = url.href;
if (!env.SESSION_SECRET) {
  env.SESSION_SECRET = randomBytes(32).toString("hex");
  appendFileSync(file, "\nSESSION_SECRET=" + env.SESSION_SECRET + "\n");
}
if (env.SESSION_SECRET.length < 32)
  stop("Use a session secret of at least 32 characters.");
const project =
  "shifacare-" +
  createHash("sha256").update(url.username).digest("hex").slice(0, 10);
const link = ".vercel/project.json";
const args = process.env.VERCEL_SCOPE
  ? ["--scope", process.env.VERCEL_SCOPE]
  : [];
const prefix = [process.env.npm_execpath, "exec", "--yes", "--", "vercel"];
function cli(commands, value) {
  try {
    execFileSync(process.execPath, [...prefix, ...commands, ...args], {
      input: value,
      stdio: [value ? "pipe" : "inherit", "inherit", "inherit"],
      windowsHide: true,
    });
  } catch {
    stop(
      "Vercel command failed. Check the CLI message above and run npx vercel login if needed.",
    );
  }
}
if (existsSync(link) && JSON.parse(readFileSync(link)).projectName !== project)
  stop(
    "This directory is linked to a different Vercel project. No environment variables were changed.",
  );
cli(["whoami"]);
const db = new pg.Client({
  ...connectionOptions(env.DATABASE_URL),
  connectionTimeoutMillis: 9000,
});
let fresh;
try {
  await db.connect();
  const {
    rows: [info],
  } = await db.query(
    "select to_regnamespace('shifa') is null fresh,to_regprocedure('shifa.restore_visits()') is not null ready",
  );
  fresh = info.fresh;
  if (!fresh && !info.ready)
    stop(
      "Unexpected existing shifa schema. Choose a dedicated Supabase database.",
    );
} catch (e) {
  stop(
    "Database preflight failed (" +
      (e.code ?? "connection") +
      "). Check the pooler URI and TLS configuration.",
  );
} finally {
  await db.end();
}
if (!fresh) console.log("Keeping the existing clinic data.");
else {
  try {
    await install(env.DATABASE_URL);
  } catch (e) {
    stop(
      "Schema installation failed (" +
        (e.code ?? "unknown") +
        "). No reset was attempted.",
    );
  }
}
if (!existsSync(link)) {
  const info = spawnSync(
    process.execPath,
    [...prefix, "project", "inspect", project, ...args],
    { windowsHide: true },
  );
  if (info.status !== 0) cli(["project", "create", project]);
  cli(["link", "--yes", "--project", project]);
}
if (JSON.parse(readFileSync(link)).projectName !== project)
  stop("Unexpected project. No secrets were sent.");
const keys = [
  "DATABASE_URL",
  "SESSION_SECRET",
  "CLINIC_TODAY",
  "CLINIC_TIME",
  "OPENROUTER_API_KEY",
  "OPENROUTER_MODEL",
  "GEMINI_API_KEY",
  "GEMINI_MODEL",
];
for (const key of keys) {
  if (!env[key]) continue;
  cli(
    [
      "env",
      "add",
      key,
      "production",
      "--yes",
      "--force",
      "--type",
      /KEY|SECRET|DATABASE/.test(key) ? "secret" : "config",
    ],
    env[key],
  );
}
cli(["deploy", "--prod", "--yes"]);
console.log(
  "Verify the production alias with npm run verify -- https://your-production-domain",
);
