import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { matchupPath, matchupView } from "@/lib/server/view";
import { PeriodProvider, PeriodToggle, QuickStats } from "@/components/client/Stats";
import { EmbedFrame, EmbedLink } from "@/components/client/Embed";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "FanPulse matchup stats", robots: { index: false, follow: false } };

export default async function EmbedComparePage({ params }: { params: Promise<{ gameId: string }> }) {
  await ensureStats();
  const { gameId } = await params;
  const v = matchupView(gameId);
  if (!v) notFound();
  const f = getProvider().freshness();
  return (
    <main id="main">
      <EmbedFrame kind="compare" id={gameId}>
        <p className="fp-embed__brand"><img src="/brand/es-mark.svg" alt="" width={28} height={24} /> <span>FanPulse</span> | Matchup stats</p>
        <h1 className="fp-embed__q">{v.away.city} {v.away.name} at {v.home.city} {v.home.name}</h1>
        <PeriodProvider gameId={gameId}>
          <PeriodToggle label="Stats period" />
          <QuickStats data={v.quick} home={v.home} away={v.away} />
        </PeriodProvider>
        <p className="fp-embed__foot">
          <span className="fp-hint">Source: {f.source}{getProvider().isDemo ? " (demo data)" : ""}. </span>
          <EmbedLink href={`${matchupPath(gameId)}?utm_source=embed&utm_medium=article`} label="Full comparison and fan questions" kind="compare" id={gameId} />
        </p>
      </EmbedFrame>
    </main>
  );
}
