import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { setDigestOptIn, setFavoriteTeam } from "@/lib/store/store";

/** Reader preferences: favourite team and the opt-in weekly email. */
export async function POST(req: Request) {
  return handle(async () => {
    const me = await currentUser();
    const b = await body<{ favoriteTeamId?: string | null; digestOptIn?: boolean }>(req);
    let u = me;
    if (b.favoriteTeamId !== undefined) u = await setFavoriteTeam(me?.id ?? null, b.favoriteTeamId === null || b.favoriteTeamId === "" ? null : String(b.favoriteTeamId));
    if (b.digestOptIn !== undefined) u = await setDigestOptIn(me?.id ?? null, b.digestOptIn === true);
    return ok({ prefs: { favoriteTeamId: u?.favoriteTeamId ?? null, digestOptIn: !!u?.digestOptIn } });
  });
}
