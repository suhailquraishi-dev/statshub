import { currentUser } from "@/lib/server/session";
import { buildDigest } from "@/lib/digest";

/** Editors: preview the weekly email as it would look for their own account. */
export async function GET() {
  const me = await currentUser();
  if (!me || me.role !== "editor") return new Response("Editors only.", { status: 403 });
  const d = await buildDigest(me);
  return new Response(d.html, { headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex" } });
}
