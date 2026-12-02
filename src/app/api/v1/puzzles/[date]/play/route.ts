import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { submitPlay } from "@/lib/puzzle";

/** Record a completed puzzle. The server scores the answers; the first play of the day counts. */
export async function POST(req: Request, { params }: { params: Promise<{ date: string }> }) {
  return handle(async () => {
    const { date } = await params;
    const me = await currentUser();
    const b = await body<{ answers: unknown }>(req);
    return ok(await submitPlay(me?.id ?? null, date, b.answers));
  });
}
