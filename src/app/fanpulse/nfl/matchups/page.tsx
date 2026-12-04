import type { Metadata } from "next";
import Link from "next/link";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { teamSummaries } from "@/lib/server/view";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { Slate } from "@/components/GameRow";
import { Chevron } from "@/components/Chevron";
import { MyTeamShortcut } from "@/components/client/Home";
import { PageView } from "@/components/client/PageView";
import { esGamesUrl } from "@/lib/time";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ week?: string }> };

/** Weeks the provider has games for, and the one to show: the asked week when it exists, else the current one. */
async function pick(searchParams: Props["searchParams"]) {
  const p = await ensureStats();
  const games = p.games();
  const weeks = [...new Set(games.map((g) => g.week))].sort((a, b) => a - b);
  const current = weeks.length ? weeks[weeks.length - 1] : null;
  const asked = Number((await searchParams).week);
  const shown = weeks.includes(asked) ? asked : current;
  return { p, games, weeks, current, shown };
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { shown, current } = await pick(searchParams);
  return {
    title: shown ? `Week ${shown} NFL matchups` : "NFL matchups",
    description: "Every NFL matchup this week: compare the two teams' numbers, then vote and discuss.",
    alternates: { canonical: shown && shown !== current ? `/fanpulse/nfl/matchups?week=${shown}` : "/fanpulse/nfl/matchups" },
  };
}

export default async function MatchupsPage({ searchParams }: Props) {
  const { p, games, weeks, current, shown } = await pick(searchParams);
  const user = await currentUser();
  const prev = weeks.filter((w) => shown !== null && w < shown).pop() ?? null;
  const next = weeks.find((w) => shown !== null && w > shown) ?? null;
  const list = games.filter((g) => g.week === shown).sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const href = (w: number) => (w === current ? "/fanpulse/nfl/matchups" : `/fanpulse/nfl/matchups?week=${w}`);
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <PageView props={{ page: "matchups" }} />
        <div className="fp-container fp-stack">
          <header className="fp-hero">
            <div className="fp-section-head">
              <div>
                <h1 className="fp-page-title">{shown ? `Week ${shown} matchups` : "Matchups"}</h1>
                <p className="fp-lede">Open a matchup to compare the two teams, then vote and discuss. All times ET.</p>
              </div>
              {(prev !== null || next !== null) && (
                <nav className="fp-weeknav" aria-label="Choose a week">
                  {prev !== null && <Link href={href(prev)} className="fp-link-chev fp-link-chev--tap"><Chevron direction="left" /> Week {prev}</Link>}
                  {next !== null && <Link href={href(next)} className="fp-link-chev fp-link-chev--tap">Week {next} <Chevron /></Link>}
                </nav>
              )}
            </div>
          </header>
          <section aria-label={shown ? `Week ${shown} matchups` : "Matchups"}>
            {shown === current && <MyTeamShortcut teams={teamSummaries()} />}
            {list.length === 0
              ? <div className="fp-quiet"><p><b>No games this week.</b></p></div>
              : <Slate games={list} team={(id) => p.team(id)!} heading="h2" />}
            {list[0]?.seasonType === "regular" && (
              <a className="fp-link-chev fp-eslink" href={esGamesUrl(list[0].season, list[0].week)}>
                Full schedule and live scores on EssentiallySports <Chevron />
              </a>
            )}
            <Freshness explain={false} />
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
