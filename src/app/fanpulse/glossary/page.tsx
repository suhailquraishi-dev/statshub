import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import Link from "next/link";
import { currentUser } from "@/lib/server/session";
import { PLAYER_METRICS, TEAM_METRICS, unitWord } from "@/lib/data/metrics";
import type { MetricDef } from "@/lib/data/types";
import { SiteChrome, SiteFooter } from "@/components/Shell";

export const metadata: Metadata = {
  title: "What the stats mean",
  description: "Plain-English definitions of every stat on FanPulse, and whether higher or lower is better.",
  alternates: { canonical: "/fanpulse/glossary" },
};

function List({ items, prefix }: { items: MetricDef[]; prefix: string }) {
  return (
    <dl className="fp-glossary">
      {items.map((m) => (
        <div key={m.code} id={prefix ? `${prefix}-${m.code}` : m.code}>
          <dt>{m.label}</dt>
          <dd>{m.meaning}</dd>
          <dd className="fp-meta">{m.higherIsBetter ? "Higher is better" : "Lower is better"} · shown as {unitWord(m)}{m.unit === "percent" ? " (percent)" : ""}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function GlossaryPage() {
  await ensureStats();
  const user = await currentUser();
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <div className="fp-container fp-stack">
          <nav aria-label="Breadcrumb" className="fp-meta"><Link href="/fanpulse">NFL matchups</Link> / Stat definitions</nav>
          <div className="fp-hero">
            <h1 className="fp-page-title">What the stats mean</h1>
            <p className="fp-lede">Every number on FanPulse, explained in a sentence. &ldquo;Per game&rdquo; numbers are averages, so teams that have played different numbers of games can be compared fairly.</p>
          </div>
          <section aria-labelledby="team-h" className="fp-stack-sm">
            <h2 id="team-h" className="fp-section-title">Team stats</h2>
            <List items={TEAM_METRICS} prefix="" />
          </section>
          <section aria-labelledby="player-h" className="fp-stack-sm">
            <h2 id="player-h" className="fp-section-title">Player stats</h2>
            <List items={PLAYER_METRICS.filter((p) => !TEAM_METRICS.some((t) => t.code === p.code))} prefix="" />
            <p className="fp-meta">Passing, rushing and receiving yards per game mean the same for players as for teams.</p>
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
