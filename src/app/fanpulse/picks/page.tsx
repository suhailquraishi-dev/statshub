import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { myLeagues, myWeek, standings } from "@/lib/pickem";
import { tiebreakLabel, toPickGames } from "@/lib/server/picks-view";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { StandingsTable } from "@/components/Standings";
import { LeagueTools, PicksForm } from "@/components/client/Picks";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sunday Six",
  description: "Free weekly NFL pick'em. Pick the winners, play with family and friends in a private league. No prizes, no betting.",
  alternates: { canonical: "/fanpulse/picks" },
};

export default async function PicksPage() {
  await ensureStats();
  const user = await currentUser();
  const w = await myWeek(user?.id ?? null);
  const [week, season, leagues] = await Promise.all([standings({ weekKey: w.weekKey }), standings(), myLeagues(user?.id ?? null)]);
  return (
    <>
      <SiteChrome user={user} current="picks" />
      <main id="main" className="fp-main fp-inner">
        <PageView props={{ page: "picks" }} />
        <div className="fp-container fp-stack">
          <div className="fp-hero">
            <p className="fp-eyebrow">Week {w.week} · Sunday Six</p>
            <h1 className="fp-page-title">Pick this week&apos;s winners</h1>
            <p className="fp-lede">Choose the teams you think will win. Each pick locks when its game kicks off. Free to play: no prizes, no betting.</p>
          </div>
          <div className="fp-layout">
            <section className="fp-stack-sm" aria-labelledby="slate-h">
              <div className="fp-ruled">
                <h2 id="slate-h" className="fp-section-title">This week&apos;s games</h2>
                {user && <span className="fp-meta">{w.points} correct so far</span>}
              </div>
              <PicksForm games={toPickGames(w)} weekLabel={`week ${w.week}`} tiebreak={{ ...w.tiebreak, label: tiebreakLabel(w) }} />
            </section>
            <aside className="fp-aside" aria-label="Leagues">
              <section className="fp-rail fp-stack-sm" aria-labelledby="lg-h">
                <h2 id="lg-h" className="fp-section-title fp-section-title--sm">Your leagues</h2>
                <p className="fp-meta">Play with family and friends. Share a six-character code.</p>
                <LeagueTools leagues={leagues.map((l) => ({ name: l.league.name, code: l.league.code, members: l.members }))} />
              </section>
            </aside>
          </div>
          <div className="fp-grid-2">
            <section className="fp-rail fp-stack-sm" aria-labelledby="wk-h">
              <h2 id="wk-h" className="fp-section-title fp-section-title--sm">Week {w.week} standings</h2>
              <StandingsTable rows={week.slice(0, 20)} caption={`Week ${w.week} standings`} viewerId={user?.id} showTiebreak />
            </section>
            <section className="fp-rail fp-stack-sm" aria-labelledby="ss-h">
              <h2 id="ss-h" className="fp-section-title fp-section-title--sm">Season standings</h2>
              <StandingsTable rows={season.slice(0, 20)} caption="Season standings" viewerId={user?.id} />
            </section>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
