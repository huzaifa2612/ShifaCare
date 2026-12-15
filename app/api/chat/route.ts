import { authorize } from "@/lib/auth";
import { chat, command } from "@/lib/chat";
import { dashboard } from "@/lib/dashboard";
import { failure, input, Problem, transaction } from "@/lib/db";
export const maxDuration = 30;
export async function POST(req: Request) {
  try {
    const parsed = command.safeParse(await input(req));
    if (!parsed.success)
      throw new Problem(
        "Invalid request. Send up to 600 characters or select a current option.",
      );
    await transaction((db) => authorize(db, "patient"));
    const encoder = new TextEncoder();
    let closed = false;
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event: object) => {
          if (!closed)
            controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        };
        try {
          const data = await transaction(async (db) => {
            const user = await authorize(db, "patient", true);
            await chat(db, user, parsed.data, (stage) => send({ stage }));
            return dashboard(db, user);
          });
          send({ data });
        } catch (e) {
          send(await failure(e).json());
        } finally {
          if (!closed) controller.close();
        }
      },
      cancel() {
        closed = true;
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform, private",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (e) {
    return failure(e);
  }
}
