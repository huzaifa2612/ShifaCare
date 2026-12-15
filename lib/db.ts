import { Pool, type PoolClient } from "pg";
import { connectionOptions } from "./connection.mjs";
export type DB = PoolClient;
const globalDb = globalThis as typeof globalThis & { shifaPool?: Pool };
export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
export async function transaction<T>(
  fn: (db: DB) => Promise<T>,
  exclusive = false,
) {
  if (!process.env.DATABASE_URL) throw Error("Missing database configuration");
  const pool = (globalDb.shifaPool ??= new Pool({
    ...connectionOptions(process.env.DATABASE_URL),
    max: 5,
    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000,
  }));
  const db = await pool.connect();
  try {
    await db.query(
      "begin; set local search_path=shifa,pg_catalog; set local statement_timeout='10s'; set local idle_in_transaction_session_timeout='25s'",
    );
    // Reset waits for all active operations and prevents new ones until commit.
    await db.query(
      exclusive
        ? "select pg_advisory_xact_lock(766515)"
        : "select pg_advisory_xact_lock_shared(766515)",
    );
    const result = await fn(db);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback").catch(() => {});
    throw e;
  } finally {
    db.release();
  }
}
export function failure(e: unknown) {
  if (e instanceof Problem)
    return Response.json({ error: e.message }, { status: e.status });
  console.error(
    "Clinic operation failed",
    (e as { code?: string })?.code ?? "internal",
  );
  return Response.json(
    {
      error:
        "Could not reach the clinic. Refresh to check your appointments and try again.",
    },
    { status: 503 },
  );
}
export async function input(req: Request) {
  const origin = req.headers.get("origin");
  if (
    (origin && new URL(origin).host !== req.headers.get("host")) ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new Problem("Invalid origin.", 403);
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 8192
  )
    throw new Problem("Expected a short JSON request.");
  try {
    return await req.json();
  } catch {
    throw new Problem("Invalid request.");
  }
}
