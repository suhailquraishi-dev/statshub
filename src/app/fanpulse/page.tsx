import Link from "next/link";
import { ensureStats } from "@/lib/data/provider";
import type { Game, Team } from "@/lib/data/types";
import { currentUser } from "@/lib/server/session";
import { discussionPath, matchupPath, matchupView, rankedDiscussions, teamSummaries, verdictCards } from "@/lib/server/view";
import { VerdictCardView } from "@/components/VerdictCard";
import { TodayCards } from "@/components/TodayCards";
import { keyNumbers } from "@/lib/stats/compare";
import { Poll } from "@/components/client/Poll";
import { ShareButtons } from "@/components/client/Share";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { Crest, kickoff, record } from "@/components/Team";
import { Chevron } from "@/components/Chevron";
import { Icon } from "@/components/Icon";
import { divisionLine } from "@/components/GameHeader";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { AdSlot } from "@/components/Misc";
import { PageView } from "@/components/client/PageView";
import { Leaders, MyTeamShortcut, Standings, TeamDirectory, type StandingRow } from "@/components/client/Home";
import { stadiumPhoto } from "@/lib/stadiums";

export const dynamic = "force-dynamic";

const TZ = "America/New_York";
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: TZ });
const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ, timeZoneName: "short" });

/** One scoreboard entry: teams stacked, scores in one right-aligned column. The whole entry is one link. */
function GameRow({ g, home, away }: { g: Game; home: Team; away: Team }) {
  const final = g.status === "final" && g.score;
  const tie = final && g.score!.home === g.score!.away;
  const state = final ? "Final" : g.status === "postponed" ? "Postponed" : TIME.format(new Date(g.kickoff));
  const side = (t: Team, where: "away" | "home", score?: number) => {
    const win = !!final && !tie && score === Math.max(g.score!.home, g.score!.away);
    return (
      <span className={`fp-game-row__team${win ? " is-win" : ""}`}>
        <Crest team={t} size="sm" />
        <span className="fp-game-row__name">{t.city} {t.name} <span className="fp-meta fp-nowrap">{record(t)}{where === "home" ? " · home" : ""}</span></span>
        <span className="fp-game-row__score">{final ? <><span className="sr-only">, </span>{score}</> : ""}</span>
      </span>
    );
  };
  return (
    <li>
      <Link href={matchupPath(g.id)} className="fp-game-row">
        <span className={`fp-game-row__state${final ? " is-final" : g.status === "postponed" ? " is-postponed" : ""}`}>{state}<span className="sr-only">: </span></span>
        <span className="fp-game-row__teams">
          {side(away, "away", g.score?.away)}
          <span className="sr-only"> at </span>
          {side(home, "home", g.score?.home)}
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
  const leadKeys = leadCmp ? keyNumbers(leadCmp) : [];
  const photo = leadGame && !p.isDemo ? stadiumPhoto(leadGame.venue) : null;
  const rest = discussions.filter((c) => c !== lead).slice(0, 4);
  const weekHref = (w: number) => (w === week ? "/fanpulse#games" : `/fanpulse?week=${w}#games`);

  return (
    <>
      <SiteChrome user={user} current="home" />
      <main id="main" className="fp-main">
        <PageView props={{ page: "home" }} />
        <div className="fp-container fp-stack">
          {lv && leadGame ? (
            <div className="fp-feature">
              <section className={`fp-card fp-feature__main${photo ? " fp-feature__main--photo" : ""}`} aria-labelledby="lead-title">
                {photo && <img className="fp-feature__photo" src={photo.src} alt="" decoding="async" fetchPriority="high" />}
                <p className="fp-feature__kicker">
                  <span className="fp-kicker">Featured matchup</span>
                  <span className="fp-badge fp-badge--brand">Upcoming</span>
                  <span className="fp-meta">Week {leadGame.week} · <time dateTime={leadGame.kickoff}>{kickoff(leadGame.kickoff)}</time></span>
                  {photo && <span className="fp-meta fp-meta--icon"><Icon name="venue" size="sm" />{leadGame.venue}</span>}
                </p>
                <h1 id="lead-title" className="fp-feature__title">{lv.away.city} {lv.away.name} at {lv.home.city} {lv.home.name}</h1>
                <ul className="fp-feature__teams" aria-label="Teams">
                  {[{ t: lv.away, where: "Away" }, { t: lv.home, where: "Home" }].map(({ t, where }) => (
                    <li key={t.id}>
                      <Crest team={t} size="md" />
                      <span><b>{t.name}</b><span className="fp-meta">{where} · {record(t)}{divisionLine(t) ? ` · ${divisionLine(t)}` : ""}</span></span>
                    </li>
                  ))}
                </ul>
                {leadKeys.length > 0 && leadCmp && (
                  <>
                    <h2 className="sr-only">Key comparison</h2>
                    <div className="fp-keys">
                      {leadKeys.map((r) => (
                        <div className="fp-key" key={r.metric.code}>
                          <p className="fp-key__label">{r.metric.label} <span className="fp-meta">· {leadCmp.periodLabel.toLowerCase()} · {r.metric.higherIsBetter ? "higher is better" : "lower is better"}</span></p>
                          <div className="fp-key__vals">
                            {[{ t: lv.away, text: r.awayText, win: r.edge === "away" }, { t: lv.home, text: r.homeText, win: r.edge === "home" }].map(({ t, text, win }) => (
                              <p key={t.id} className={`fp-key__side${win ? " is-lead" : ""}`}>
                                <span className="fp-key__team"><Crest team={t} size="xs" />{t.name}</span>
                                <span className="fp-key__num">{text}</span>
                                {win && <span className="fp-compare__edge"><Icon name="check" size="xs" /> Edge</span>}
                              </p>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p className="fp-takeaway"><b>What it says:</b> {leadCmp.insights[0]}</p>
                  </>
                )}
                <div className="fp-btn-row">
                  <Link href={matchupPath(leadGame.id)} className="fp-btn fp-btn--primary">Compare matchup <Chevron /></Link>
                  {lead && <Link href={discussionPath(lead.discussion)} className="fp-btn">Join discussion <Chevron /></Link>}
                </div>
                <Freshness explain={false} />
                {photo?.credit && <p className="fp-feature__credit">{photo.credit}</p>}
              </section>

              <section className="fp-card fp-feature__talk" aria-labelledby="talk-title">
                <p className="fp-kicker">Fan discussion</p>
                {lead ? (
                  <>
                    <h2 id="talk-title" className="fp-card-title fp-card-title--lg">{lead.discussion.question}</h2>
                    <p className="fp-meta">Question from ES Editorial · {lead.comments.toLocaleString()} comment{lead.comments === 1 ? "" : "s"}</p>
                    <Poll discussionId={lead.discussion.id} question={lead.discussion.question} initial={lead.poll} gameId={leadGame.id} />
                    <Link href={discussionPath(lead.discussion)} className="fp-link-chev fp-link-chev--tap">{lead.comments > 0 ? "Read the comments and reply" : "Be the first to comment"} <Chevron /></Link>
                    <ShareButtons path={discussionPath(lead.discussion)} title={lead.discussion.question} id={lead.discussion.id} />
                  </>
                ) : (
                  <>
                    <h2 id="talk-title" className="fp-card-title fp-card-title--lg">No question is open for this game yet</h2>
                    <p className="fp-disc-card__ctx">ES editors post a question from the stats before kickoff. Until then, the full comparison is ready.</p>
                    <Link href={matchupPath(leadGame.id)} className="fp-link-chev fp-link-chev--tap">See the matchup stats <Chevron /></Link>
                  </>
                )}
              </section>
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
                    <p className="fp-meta">All times Eastern. Pick a game to compare the stats.</p>
                  </div>
                  {(prevWeek !== null || nextWeek !== null) && (
                    <nav className="fp-weeknav" aria-label="Choose a week">
                      {prevWeek !== null
                        ? <Link href={weekHref(prevWeek)} className="fp-btn fp-btn--sm"><Chevron direction="left" /> Week {prevWeek}</Link>
                        : <span className="fp-btn fp-btn--sm" aria-disabled="true">No earlier weeks</span>}
                      {nextWeek !== null
                        ? <Link href={weekHref(nextWeek)} className="fp-btn fp-btn--sm">Week {nextWeek}{nextWeek === week ? " (current)" : ""} <Chevron /></Link>
                        : <span className="fp-btn fp-btn--sm" aria-disabled="true">Current week</span>}
                    </nav>
                  )}
                </div>
                {shownWeek === week && <MyTeamShortcut teams={summaries} />}
                {shownGames.length === 0 ? (
                  <div className="fp-card fp-empty"><Icon name="schedule" size="empty" /><p className="fp-empty__title">No games this week</p><p>The schedule shows here as soon as the league posts it.</p></div>
                ) : (
                  <div className="fp-card fp-card--flush">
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
              </section>

              <section aria-labelledby="active-title">
                <div className="fp-section-head">
                  <div>
                    <h2 id="active-title" className="fp-section-title">{lead ? "More fan discussions" : "Fan discussions"}</h2>
                    <p className="fp-meta">Questions written by ES editors from the stats.</p>
                  </div>
                  <Link href="/fanpulse/nfl/discussions" className="fp-link-chev fp-link-chev--tap">All discussions <Chevron /></Link>
                </div>
                {rest.length === 0 ? (
                  <div className="fp-card fp-callout-quiet">
                    <p>{lead ? "That's the only open question right now." : "No questions are open yet."} Editors post new questions before each game. Meanwhile, compare the stats for any game above.</p>
                  </div>
                ) : (
                  <div className="fp-disc-list">{rest.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
                )}
              </section>

              {verdicts.length > 0 && (
                <section aria-labelledby="verdicts-title">
                  <div className="fp-section-head">
                    <h2 id="verdicts-title" className="fp-section-title">This week&apos;s verdicts</h2>
                    <Link href="/fanpulse/verdicts" className="fp-link-chev fp-link-chev--tap">All verdicts <Chevron /></Link>
                  </div>
                  <div className="fp-grid-2">{verdicts.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}</div>
                </section>
              )}

              {/* Daily Huddle, Sunday Six and the reader's team: lighter than the games and discussions above. */}
              <TodayCards user={user} />
            </div>

            <aside className="fp-aside" aria-label="Standings and leaders">
              <Standings divisions={divisions} fallback={Object.keys(divisions).sort()[0] ?? ""} />
              <Leaders boards={p.leaders()} teams={teams} />
              <AdSlot />
            </aside>
          </div>

          <section className="fp-open" aria-labelledby="teams-title">
            <div className="fp-section-head fp-section-head--tight">
              <h2 id="teams-title" className="fp-section-title">Teams</h2>
              <Link href="/fanpulse/nfl/teams" className="fp-link-chev fp-link-chev--tap">Teams page <Chevron /></Link>
            </div>
            <TeamDirectory teams={teams} />
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
