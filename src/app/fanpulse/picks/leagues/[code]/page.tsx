import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/server/session";
import { currentWeek, leagueDetail } from "@/lib/pickem";
import { FanPulseError } from "@/lib/store/store";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { StandingsTable } from "@/components/Standings";
import { LeagueMembership } from "@/components/client/Picks";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "League", robots: { index: false, follow: false } };

export default async function LeaguePage({ params }: { params: Promise<{ code: string }> }) {
  await ensureStats();
  const { code } = await params;
  const user = await currentUser();
  let d;
  try { d = await leagueDetail(code, user?.id ?? null); } catch (e) { if (e instanceof FanPulseError) notFound(); throw e; }
  const wk = currentWeek();
  return (
    <>
      <SiteChrome user={user} current="picks" />
      <main id="main" className="fp-main fp-inner">
        <div className="fp-container fp-stack">
          <nav aria-label="Breadcrumb" className="fp-meta"><Link href="/fanpulse/picks">Sunday Six</Link> / League</nav>
          <div className="fp-hero">
            <p className="fp-eyebrow">Sunday Six league · {d.memberCount} member{d.memberCount === 1 ? "" : "s"}</p>
            <h1 className="fp-page-title">{d.league.name}</h1>
          </div>
          <section className="fp-card"><LeagueMembership leagueId={d.league.id} code={d.league.code} name={d.league.name} isMember={d.isMember} /></section>
          <div className="fp-grid-2">
            <section className="fp-card fp-stack-sm" aria-labelledby="lw-h">
              <h2 id="lw-h" className="fp-section-title fp-section-title--sm">Week {wk.week}</h2>
              <StandingsTable rows={d.week} caption={`${d.league.name}: week ${wk.week}`} viewerId={user?.id} showTiebreak />
            </section>
            <section className="fp-card fp-stack-sm" aria-labelledby="ls-h">
              <h2 id="ls-h" className="fp-section-title fp-section-title--sm">Season</h2>
              <StandingsTable rows={d.season} caption={`${d.league.name}: season`} viewerId={user?.id} />
            </section>
          </div>
          <p><Link href="/fanpulse/picks" className="fp-btn">Make my predictions</Link></p>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
