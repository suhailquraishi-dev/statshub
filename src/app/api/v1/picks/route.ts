import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { myWeek, submitPicks } from "@/lib/pickem";

export async function GET() {
  return handle(async () => {
    const me = await currentUser();
    return ok({ week: await myWeek(me?.id ?? null) });
  });
}

export async function POST(req: Request) {
  return handle(async () => {
    const me = await currentUser();
    const b = await body<{ picks?: Record<string, string>; tiebreak?: number | null }>(req);
    const picks = b.picks && typeof b.picks === "object" ? Object.fromEntries(Object.entries(b.picks).map(([k, v]) => [String(k), String(v)])) : {};
    return ok({ week: await submitPicks(me?.id ?? null, { picks, tiebreak: b.tiebreak ?? undefined }) });
  });
}
