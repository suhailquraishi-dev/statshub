import { redirect } from "next/navigation";
import { ensureStats } from "@/lib/data/provider";
import { normalizeCode } from "@/lib/pickem";

/** Invite links land on the league page, which offers "Join this league". */
export default async function JoinRedirect({ params }: { params: Promise<{ code: string }> }) {
  await ensureStats();
  const { code } = await params;
  redirect(`/fanpulse/picks/leagues/${normalizeCode(code)}`);
}
