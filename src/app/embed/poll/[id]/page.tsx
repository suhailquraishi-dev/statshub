import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { hostOf, pathFor } from "@/lib/server/view";
import { getDiscussion, pollResults } from "@/lib/store/store";
import { EmbedFrame, EmbedLink, EmbedPoll } from "@/components/client/Embed";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "FanPulse poll", robots: { index: false, follow: false } };

export default async function EmbedPollPage({ params }: { params: Promise<{ id: string }> }) {
  await ensureStats();
  const { id } = await params;
  const d = await getDiscussion(id);
  if (!d || d.status === "pending" || d.status === "archived") notFound();
  const user = await currentUser();
  const poll = await pollResults(d.id, user?.id);
  const href = `${pathFor(d)}?utm_source=embed&utm_medium=article`;
  const fact = d.kind === "verdict" ? d.facts?.[0] : undefined;
  const prov = getProvider();
  const g = d.gameId ? prov.game(d.gameId) : undefined;
  const teams = g ? [prov.team(g.awayTeamId), prov.team(g.homeTeamId)].filter((t) => !!t) : undefined;
  return (
    <main id="main">
      <EmbedFrame kind={d.kind} id={d.id}>
        <p className="fp-embed__brand"><img src="/brand/es-mark.svg" alt="" width={28} height={24} /> <span>FanPulse</span> · {d.kind === "verdict" ? "Fan verdict" : "Fan poll"}</p>
        <h1 className="fp-embed__q">{d.question}</h1>
        {fact && <p className="fp-meta">{fact.text} <a href={fact.sourceUrl} target="_blank" rel="noreferrer">Source: {hostOf(fact.sourceUrl)}</a></p>}
        <EmbedPoll discussionId={d.id} question={d.question} initial={poll} locked={d.status === "locked"} kind={d.kind} teams={teams} signedIn={!!user} />
        <p className="fp-embed__foot">
          <EmbedLink href={href} label={d.kind === "verdict" ? "See all the facts and the debate" : "See the stats and the debate"} kind={d.kind} id={d.id} />
          {prov.isDemo && <span className="fp-hint"> · Demo data</span>}
        </p>
      </EmbedFrame>
    </main>
  );
}
