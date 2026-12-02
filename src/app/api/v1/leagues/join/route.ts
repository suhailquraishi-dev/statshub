import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { joinLeague } from "@/lib/pickem";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await currentUser();
    const b = await body<{ code: string }>(req);
    return ok({ league: await joinLeague(me?.id ?? null, String(b.code ?? "")) });
  });
}
