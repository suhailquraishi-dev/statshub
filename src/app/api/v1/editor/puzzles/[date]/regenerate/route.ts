import { handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { regeneratePuzzle } from "@/lib/puzzle";

export async function POST(_req: Request, { params }: { params: Promise<{ date: string }> }) {
  return handle(async () => {
    const { date } = await params;
    const me = await currentUser();
    return ok({ puzzle: await regeneratePuzzle(me?.id ?? "", date) });
  });
}
