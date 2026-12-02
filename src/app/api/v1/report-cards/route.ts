import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { submitReportCard, type Category } from "@/lib/reportcard";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await currentUser();
    const b = await body<{ gameId: string; teamId: string; grades: Record<Category, unknown> }>(req);
    return ok({ summary: await submitReportCard(me?.id ?? null, String(b.gameId ?? ""), String(b.teamId ?? ""), b.grades ?? ({} as Record<Category, unknown>)) });
  });
}
