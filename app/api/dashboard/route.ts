import { authorize } from "@/lib/auth";
import { dashboard, reset } from "@/lib/dashboard";
import { failure, input, Problem, transaction } from "@/lib/db";
export async function GET(req: Request) {
  try {
    if (new URL(req.url).search)
      throw new Problem("Only your own session is supported.", 403);
    return Response.json(
      await transaction(async (db) => dashboard(db, await authorize(db))),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: Request) {
  try {
    if ((await input(req))?.action !== "reset")
      throw new Problem("Unknown request.");
    return Response.json(await reset());
  } catch (e) {
    return failure(e);
  }
}
