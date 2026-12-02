import { handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { FanPulseError, getDiscussion, isFollowing, listComments, pollResults } from "@/lib/store/store";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const me = await currentUser();
    const d = await getDiscussion(id);
    if (!d || d.status === "pending" || d.status === "archived") throw new FanPulseError("not_found", "Discussion not found.");
    const s = new URL(req.url).searchParams.get("sort");
    const sort = s === "oldest" || s === "top" ? s : "newest";
    const [poll, comments, following] = await Promise.all([pollResults(id, me?.id), listComments(id, me?.id, sort), isFollowing(me?.id, id)]);
    return ok({ discussion: d, poll, comments, following });
  });
}
