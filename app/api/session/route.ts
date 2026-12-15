import { z } from "zod";
import { login, logout } from "@/lib/auth";
import { failure, input, Problem, transaction } from "@/lib/db";
const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("login"),
    email: z.string().trim().toLowerCase().max(120),
    password: z.string().min(1).max(128),
  }),
  z.strictObject({ action: z.literal("logout") }),
]);
export async function POST(req: Request) {
  try {
    const parsed = schema.safeParse(await input(req));
    if (!parsed.success)
      throw new Problem("Please enter a valid email and password.");
    const body = parsed.data;
    await transaction((db) =>
      body.action === "login"
        ? login(db, body.email, body.password)
        : logout(db),
    );
    return Response.json({ ok: true });
  } catch (e) {
    return failure(e);
  }
}
