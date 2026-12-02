import { handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { leaveLeague } from "@/lib/pickem";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const me = await currentUser();
    await leaveLeague(me?.id ?? null, id);
    return ok({ ok: true });
  });
}
