import { handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { outboxForEditors } from "@/lib/digest";

export async function GET() {
  return handle(async () => {
    const me = await currentUser();
    return ok({ items: await outboxForEditors(me?.id ?? "") });
  });
}
