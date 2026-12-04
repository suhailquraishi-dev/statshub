import Link from "next/link";
import { ensureStats } from "@/lib/data/provider";
import type { Team } from "@/lib/data/types";
import { currentUser } from "@/lib/server/session";
import { discussionPath, matchupPath, matchupView, rankedDiscussions, teamSummaries, verdictCards } from "@/lib/server/view";
import { VerdictCardView } from "@/components/VerdictCard";
import { TodayCards } from "@/components/TodayCards";
import { keyNumbers } from "@/lib/stats/compare";
import { Poll } from "@/components/client/Poll";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { Slate } from "@/components/GameRow";
import { Chevron } from "@/components/Chevron";
import { esGamesUrl } from "@/lib/time";
import { MatchHero, type TapeRow } from "@/components/MatchHero";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { AdSlot } from "@/components/Misc";
import { PageView } from "@/components/client/PageView";
import { Leaders, Standings, YourTeam, type StandingRow } from "@/components/client/Home";

export const dynamic = "force-dynamic";

export default async function Home() {
  const p = await ensureStats();
  const user = await currentUser();
  const games = p.games();
  const weeks = [...new Set(games.map((g) => g.week))].sort((a, b) => a - b);
  const week = weeks.length ? weeks[weeks.length - 1] : null;
  const thisWeek = games.filter((g) => g.week === week).sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const teams = p.teams();
  const team = (id: string) => p.team(id)!;

  const summaries = teamSummaries();

  const divisions: Record<string, StandingRow[]> = {};
  for (const t of teams) {
    if (!t.division) continue;
    (divisions[t.division] ??= []).push({ team: t, rank: t.divisionRank ?? 0, w: t.record.w, l: t.record.l, t: t.record.t });
  }
  for (const rows of Object.values(divisions)) rows.sort((a, b) => a.rank - b.rank);

  const [discussions, verdicts] = await Promise.all([rankedDiscussions(user?.id), verdictCards(user?.id, 2)]);

  // Featured: the top open question on an upcoming game; with no question yet, the upcoming game between the
  // two best records. Its two key numbers come from the same comparison the matchup page shows.
  const upcoming = thisWeek.filter((g) => g.status === "scheduled");
  const lead = discussions.find((c) => c.game.status === "scheduled" && c.discussion.status === "published") ?? null;
  const pct = (t: Team) => (t.record.w + t.record.t / 2) / Math.max(1, t.record.w + t.record.l + t.record.t);
  const leadGame = lead?.game ?? [...upcoming].sort((a, b) => pct(team(b.homeTeamId)) + pct(team(b.awayTeamId)) - pct(team(a.homeTeamId)) - pct(team(a.awayTeamId)))[0] ?? null;
  const lv = leadGame ? matchupView(leadGame.id) : null;
  const leadCmp = lv ? (keyNumbers(lv.quick.last5).length >= 2 ? lv.quick.last5 : lv.quick.season) : null;
  const leadTape: TapeRow[] = leadCmp ? keyNumbers(leadCmp, 3).map((r) => ({
    code: r.metric.code, label: r.metric.label, awayText: r.awayText, homeText: r.homeText, edge: r.edge,
    note: r.metric.higherIsBetter ? leadCmp.periodLabel : `${leadCmp.periodLabel} · lower is better`,
  })) : [];
  const rest = discussions.filter((c) => c !== lead).slice(0, 4);
  // Matchups on the home page: the games still to play. Once the week is over, the whole week.
  const slate = upcoming.length > 0 ? upcoming : thisWeek;
  // Each team's most active open question, for the "Your team" block.
  const talk: Record<string, { href: string; question: string }> = {};
  for (const c of discussions) {
    if (c.discussion.status !== "published") continue;
    for (const id of [c.game.homeTeamId, c.game.awayTeamId]) talk[id] ??= { href: discussionPath(c.discussion), question: c.discussion.question };
  }

  return (
    <>
      <SiteChrome user={user} current="home" masthead />
      <main id="main" className="fp-main">
        <PageView props={{ page: "home" }} />
        <div className="fp-container fp-stack">
          {lv && leadGame ? (
            <div className={`fp-top${lead ? " fp-top--talk" : ""}`}>
              {lead && (
                <section className="fp-card fp-top__talk" aria-labelledby="talk-title">
                  <p className="fp-kicker">Today&apos;s debate</p>
                  <h1 id="talk-title" className="fp-card-title fp-card-title--lg">{lead.discussion.question}</h1>
                  <Poll discussionId={lead.discussion.id} question={lead.discussion.question} initial={lead.poll} gameId={leadGame.id} />
                  <Link href={discussionPath(lead.discussion)} className="fp-link-chev fp-link-chev--tap">{lead.comments > 0 ? `Read ${lead.comments.toLocaleString()} comment${lead.comments === 1 ? "" : "s"}` : "Add a comment"} <Chevron /></Link>
                </section>
              )}
              <MatchHero game={leadGame} home={lv.home} away={lv.away} titleId="lead-title" heading={lead ? "h2" : "h1"} tape={leadTape}>
                <div className="fp-btn-row fp-mh__cta">
                  <Link href={matchupPath(leadGame.id)} className="fp-btn fp-btn--primary">Compare matchup <Chevron /></Link>
                </div>
              </MatchHero>
            </div>
          ) : (
            <header className="fp-hero">
              {week && <p className="fp-kicker">NFL · Week {week}</p>}
              <h1 className="fp-page-title">NFL stats and fan debate</h1>
              <Freshness explain={false} />
            </header>
          )}

          <div className="fp-layout">
            <div className="fp-stack">
              <YourTeam teams={summaries} talk={talk} />

              {rest.length > 0 && (
              <section aria-labelledby="active-title">
                <div className="fp-section-head">
                  <div>
                    <h2 id="active-title" className="fp-section-title">{lead ? "More discussions" : "Fan discussions"}</h2>
                  </div>
                  <Link href="/fanpulse/nfl/discussions" className="fp-link-chev fp-link-chev--tap">All discussions <Chevron /></Link>
                </div>
                <div className="fp-disc-list">{rest.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
              </section>
              )}

              {verdicts.length > 0 && (
                <section aria-labelledby="verdicts-title">
                  <div className="fp-section-head">
                    <h2 id="verdicts-title" className="fp-section-title">This week&apos;s verdicts</h2>
                    <Link href="/fanpulse/verdicts" className="fp-link-chev fp-link-chev--tap">All verdicts <Chevron /></Link>
                  </div>
                  <div className="fp-grid-2">{verdicts.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}</div>
                </section>
              )}

              <section aria-labelledby="games" className="fp-anchor">
                <div className="fp-section-head">
                  <div>
                    <h2 id="games" className="fp-section-title">{week ? `Week ${week} matchups` : "Matchups"}</h2>
                    <p className="fp-meta">{upcoming.length > 0 && upcoming.length < thisWeek.length ? "Games still to play. " : ""}All times ET</p>
                  </div>
                  <Link href="/fanpulse/nfl/matchups" className="fp-link-chev fp-link-chev--tap">All matchups <Chevron /></Link>
                </div>
                {slate.length === 0 ? (
                  <div className="fp-quiet"><p><b>No games this week.</b></p></div>
                ) : (
                  <Slate games={slate} team={team} />
                )}
                {slate[0]?.seasonType === "regular" && (
                  <a className="fp-link-chev fp-eslink" href={esGamesUrl(slate[0].season, slate[0].week)}>
                    Full schedule and live scores on EssentiallySports <Chevron />
                  </a>
                )}
                <Freshness explain={false} />
              </section>
            </div>

            <aside className="fp-aside" aria-label="Play, standings and leaders">
              <TodayCards user={user} />
              <Standings divisions={divisions} fallback={Object.keys(divisions).sort()[0] ?? ""} />
              <Leaders boards={p.leaders()} teams={teams} />
              <AdSlot />
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
