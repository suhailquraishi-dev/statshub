import { body, handle, ok } from "@/lib/server/api";
import { checkRound } from "@/lib/puzzle";

/** Reveal one round after the reader answers it. Nothing is recorded. */
export async function POST(req: Request, { params }: { params: Promise<{ date: string }> }) {
  return handle(async () => {
    const { date } = await params;
    const b = await body<{ round: number; pick: "a" | "b" }>(req);
    return ok(await checkRound(date, Number(b.round), b.pick));
  });
}
