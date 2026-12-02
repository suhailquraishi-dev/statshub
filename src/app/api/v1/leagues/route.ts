import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { createLeague } from "@/lib/pickem";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await currentUser();
    const b = await body<{ name: string }>(req);
    return ok({ league: await createLeague(me?.id ?? null, String(b.name ?? "")) }, { status: 201 });
  });
}
