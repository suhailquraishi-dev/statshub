import Link from "next/link";
import { ensureStats } from "@/lib/data/provider";
import type { Game, Team } from "@/lib/data/types";
import { currentUser } from "@/lib/server/session";
import { discussionPath, matchupPath, matchupView, rankedDiscussions, teamSummaries, verdictCards } from "@/lib/server/view";
import { VerdictCardView } from "@/components/VerdictCard";
import { TodayCards } from "@/components/TodayCards";
import { keyNumbers } from "@/lib/stats/compare";
import { Poll } from "@/components/client/Poll";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { Crest, record } from "@/components/Team";
import { Chevron } from "@/components/Chevron";
import { esGamesUrl } from "@/lib/time";
import { MatchHero, type TapeRow } from "@/components/MatchHero";
import { Masthead } from "@/components/Masthead";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { AdSlot } from "@/components/Misc";
import { PageView } from "@/components/client/PageView";
import { Leaders, MyTeamShortcut, Standings, type StandingRow } from "@/components/client/Home";

export const dynamic = "force-dynamic";

const TZ = "America/New_York";
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: TZ });
const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });

/** One scoreboard entry: teams stacked, scores in one right-aligned column. The whole entry is one link. */
function GameRow({ g, home, away }: { g: Game; home: Team; away: Team }) {
  const final = g.status === "final" && g.score;
  const tie = final && g.score!.home === g.score!.away;
  const state = final ? "Final" : g.status === "postponed" ? "Postponed" : TIME.format(new Date(g.kickoff));
  const side = (t: Team, score?: number) => {
    const win = !!final && !tie && score === Math.max(g.score!.home, g.score!.away);
    return (
      <span className={`fp-game-row__team${win ? " is-win" : ""}`}>
        <Crest team={t} size="sm" />
        <span className="fp-game-row__name">{t.city} {t.name} <span className="fp-meta fp-nowrap">{record(t)}</span></span>
        <span className="fp-game-row__score">{final ? <><span className="sr-only">, </span>{score}</> : ""}</span>
      </span>
    );
  };
  return (
    <li>
      <Link href={matchupPath(g.id)} className="fp-game-row">
        <span className={`fp-game-row__state${final ? " is-final" : g.status === "postponed" ? " is-postponed" : ""}`}>{state}<span className="sr-only">: </span></span>
        <span className="fp-game-row__teams">
          {side(away, g.score?.away)}
          <span className="sr-only"> at </span>
          {side(home, g.score?.home)}
        </span>
        <Chevron className="fp-game-row__chev" />
      </Link>
    </li>
  );
}

export default async function Home({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const p = await ensureStats();
  const user = await currentUser();
  const games = p.games();
  const weeks = [...new Set(games.map((g) => g.week))].sort((a, b) => a - b);
  const week = weeks.length ? weeks[weeks.length - 1] : null;
  // Week navigation: any week the provider has games for. Anything else falls back to the current week.
  const asked = Number((await searchParams).week);
  const shownWeek = weeks.includes(asked) ? asked : week;
  const prevWeek = weeks.filter((w) => shownWeek !== null && w < shownWeek).pop() ?? null;
  const nextWeek = weeks.find((w) => shownWeek !== null && w > shownWeek) ?? null;
  const thisWeek = games.filter((g) => g.week === week).sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const shownGames = shownWeek === week ? thisWeek : games.filter((g) => g.week === shownWeek).sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const byDay = new Map<string, Game[]>();
  for (const g of shownGames) {
    const d = DAY.format(new Date(g.kickoff));
    byDay.set(d, [...(byDay.get(d) ?? []), g]);
  }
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
  const weekHref = (w: number) => (w === week ? "/fanpulse#games" : `/fanpulse?week=${w}#games`);

  return (
    <>
      <Masthead />
      <SiteChrome user={user} current="home" bare />
      <main id="main" className="fp-main">
        <PageView props={{ page: "home" }} />
        <div className="fp-container fp-stack">
          {lv && leadGame ? (
            <div className={`fp-top${lead ? " fp-top--talk" : ""}`}>
              <MatchHero game={leadGame} home={lv.home} away={lv.away} titleId="lead-title" tape={leadTape}>
                <div className="fp-btn-row fp-mh__cta">
                  <Link href={matchupPath(leadGame.id)} className="fp-btn fp-btn--primary">Compare matchup <Chevron /></Link>
                </div>
              </MatchHero>
              {lead && (
                <section className="fp-card fp-top__talk" aria-labelledby="talk-title">
                  <p className="fp-kicker">Fan discussion</p>
                  <h2 id="talk-title" className="fp-card-title fp-card-title--lg">{lead.discussion.question}</h2>
                  <Poll discussionId={lead.discussion.id} question={lead.discussion.question} initial={lead.poll} gameId={leadGame.id} />
                  <Link href={discussionPath(lead.discussion)} className="fp-link-chev fp-link-chev--tap">{lead.comments > 0 ? `Read ${lead.comments.toLocaleString()} comment${lead.comments === 1 ? "" : "s"}` : "Add a comment"} <Chevron /></Link>
                </section>
              )}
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
              <section aria-labelledby="games" className="fp-anchor">
                <div className="fp-section-head">
                  <div>
                    <h2 id="games" className="fp-section-title">{shownWeek ? `Week ${shownWeek} games` : "Games"}</h2>
                    <p className="fp-meta">All times ET</p>
                  </div>
                  {(prevWeek !== null || nextWeek !== null) && (
                    <nav className="fp-weeknav" aria-label="Choose a week">
                      {prevWeek !== null && <Link href={weekHref(prevWeek)} className="fp-link-chev fp-link-chev--tap"><Chevron direction="left" /> Week {prevWeek}</Link>}
                      {nextWeek !== null && <Link href={weekHref(nextWeek)} className="fp-link-chev fp-link-chev--tap">Week {nextWeek} <Chevron /></Link>}
                    </nav>
                  )}
                </div>
                {shownWeek === week && <MyTeamShortcut teams={summaries} />}
                {shownGames.length === 0 ? (
                  <div className="fp-quiet"><p><b>No games this week.</b></p></div>
                ) : (
                  <div className="fp-slate">
                    {[...byDay.entries()].map(([d, list]) => (
                      <div key={d} className="fp-sched">
                        <h3 className="fp-sched__day">{d}</h3>
                        <ul className="fp-sched__list fp-sched__list--grid">
                          {list.map((g) => <GameRow key={g.id} g={g} home={team(g.homeTeamId)} away={team(g.awayTeamId)} />)}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
                {shownGames[0]?.seasonType === "regular" && (
                  <a className="fp-link-chev fp-eslink" href={esGamesUrl(shownGames[0].season, shownGames[0].week)}>
                    Full schedule and live scores on EssentiallySports <Chevron />
                  </a>
                )}
                <Freshness explain={false} />
              </section>

              {rest.length > 0 && (
              <section aria-labelledby="active-title">
                <div className="fp-section-head">
                  <div>
                    <h2 id="active-title" className="fp-section-title">{lead ? "More fan discussions" : "Fan discussions"}</h2>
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
