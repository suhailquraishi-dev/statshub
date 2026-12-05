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
import { AroundLeague } from "@/components/AroundLeague";
import { Slate } from "@/components/GameRow";
import { Icon } from "@/components/Icon";
import { Chevron } from "@/components/Chevron";
import { esGamesUrl } from "@/lib/time";
import { Hero, HeroNumbers, HeroPlayers, type HeroNumber } from "@/components/Hero";
import { Crest, kickoffBrief, record } from "@/components/Team";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { AdSlot } from "@/components/Misc";
import { PageView } from "@/components/client/PageView";
import { Leaders, Standings, YourTeam, type StandingRow } from "@/components/client/Home";
import { playersToWatch } from "@/lib/server/players";
import { ensureWeekQuestions } from "@/lib/server/autoquestions";
import { HomeTracker } from "@/components/client/HomeTracker";

export const dynamic = "force-dynamic";

const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" });
const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });

export default async function Home({ searchParams }: { searchParams: Promise<{ hero?: string }> }) {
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

  // Each game still to play gets its neutral "who wins" question (real data only; see autoquestions.ts).
  await ensureWeekQuestions();
  const [discussions, verdicts] = await Promise.all([rankedDiscussions(user?.id), verdictCards(user?.id, 2)]);

  // Featured, in this order: the top open question on a game still to play (hero "debate"); with none,
  // any other open question (hero "question", type only); with none, the upcoming game between the two
  // best records and its key numbers, from the same comparison the matchup page shows (hero "matchup").
  const upcoming = thisWeek.filter((g) => g.status === "scheduled");
  const open = discussions.filter((c) => c.discussion.status === "published");
  // QA only (never in production unless FANPULSE_QA_ROUTES=1): ?hero=matchup|question|none shows the other hero variants.
  const force = process.env.NODE_ENV !== "production" || process.env.FANPULSE_QA_ROUTES === "1" ? (await searchParams).hero : undefined;
  const pct = (t: Team) => (t.record.w + t.record.t / 2) / Math.max(1, t.record.w + t.record.l + t.record.t);
  // The featured question: an editor's featured pick first, then the one fans are most active on, then the
  // game between the two best records.
  const marquee = (c: (typeof open)[number]) => pct(c.home) + pct(c.away);
  const activity = (c: (typeof open)[number]) => c.poll.total + c.comments;
  const ahead = open.filter((c) => c.game.status === "scheduled")
    .sort((a, b) => Number(b.discussion.featured) - Number(a.discussion.featured) || activity(b) - activity(a) || marquee(b) - marquee(a));
  const lead = force === "matchup" || force === "none" ? null : (force === "question" ? undefined : ahead[0]) ?? open[0] ?? null;
  const leadGame = lead || force === "none" ? null : [...upcoming].sort((a, b) => pct(team(b.homeTeamId)) + pct(team(b.awayTeamId)) - pct(team(a.homeTeamId)) - pct(team(a.awayTeamId)))[0] ?? null;
  const lv = leadGame ? matchupView(leadGame.id) : null;
  const leadCmp = lv ? (keyNumbers(lv.quick.last5).length >= 2 ? lv.quick.last5 : lv.quick.season) : null;
  const leadTape: HeroNumber[] = leadCmp ? keyNumbers(leadCmp, 2).map((r) => ({
    code: r.metric.code, label: r.metric.label, awayText: r.awayText, homeText: r.homeText, edge: r.edge,
    note: r.metric.higherIsBetter ? leadCmp.periodLabel : `${leadCmp.periodLabel} · lower is better`,
  })) : [];
  // "What fans are talking about": the most active open questions after the featured one.
  const rest = [...open.filter((c) => c !== lead)].sort((a, b) => activity(b) - activity(a) || Number(b.game.status === "scheduled") - Number(a.game.status === "scheduled") || marquee(b) - marquee(a)).slice(0, 4);
  // Players to watch in the featured game (the debate's game, or the lead matchup).
  const watchGame = lead?.game.status === "scheduled" ? lead.game.id : leadGame?.id;
  // Player lines are loaded per team, so load the featured game's two teams first.
  if (watchGame) await ensureStats({ gameId: watchGame });
  const watchList = watchGame ? playersToWatch(watchGame) : [];
  const watch = watchList.length >= 2 ? <HeroPlayers players={watchList} /> : undefined;
  // Matchups worth watching: up to six games still to play between the best records, in kickoff order.
  // The full week lives on the matchups page and on EssentiallySports.
  const pool = upcoming.length > 0 ? upcoming : thisWeek;
  const slate = [...pool].sort((a, b) => pct(team(b.homeTeamId)) + pct(team(b.awayTeamId)) - pct(team(a.homeTeamId)) - pct(team(a.awayTeamId)))
    .slice(0, 6).sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  // Each team's most active open question, for the "Your team" block.
  const talk: Record<string, { href: string; question: string }> = {};
  for (const c of discussions) {
    if (c.discussion.status !== "published") continue;
    for (const id of [c.game.homeTeamId, c.game.awayTeamId]) talk[id] ??= { href: discussionPath(c.discussion), question: c.discussion.question };
  }

  const compareLink = (gameId: string) => (
    <Link href={matchupPath(gameId)} className="fp-btn fp-btn--secondary" data-track="featured_compare"><Icon name="compare" />View team comparison</Link>
  );

  return (
    <>
      <SiteChrome user={user} current="home" masthead />
      <main id="main" className="fp-main fp-home">
        <PageView props={{ page: "home" }} />
        <HomeTracker />
        <div className="fp-container fp-stack">
          <header className="fp-intro">
            <h1 className="fp-intro__title">Where Fans Have Their Say</h1>
            <p className="fp-intro__lede">Follow your team, join the discussion and see what other fans think.</p>
          </header>

          {lead ? (
            <Hero
              variant={lead.game.status === "scheduled" && force !== "question" ? "debate" : "question"}
              titleId="lead-title"
              track="featured"
              kicker={<>
                <span className="fp-spot__label">Fan vote</span>
                <Link href={matchupPath(lead.game.id)} className="fp-spot__game">
                  <span className="fp-logo-pair fp-spot__logos" aria-hidden="true"><Crest team={lead.away} size="xs" /><Crest team={lead.home} size="xs" /></span>
                  {lead.away.name} at {lead.home.name}
                </Link>
                <span className="fp-spot__when">{lead.game.status === "final" ? "Final" : lead.game.status === "postponed" ? "Postponed" : `${kickoffBrief(lead.game.kickoff)} ET`}</span>
              </>}
              title={lead.discussion.question}
              lede={lead.discussion.context || undefined}
              players={watch}
              meta={<>
                <span className="fp-spot__votes">{lead.poll.total > 0 ? `${lead.poll.total.toLocaleString("en-US")} fan vote${lead.poll.total === 1 ? "" : "s"}` : "No votes yet. Be the first."}</span>
                <span>{lead.comments > 0 ? `${lead.comments.toLocaleString("en-US")} comment${lead.comments === 1 ? "" : "s"}` : "No comments yet"}</span>
              </>}
              actions={<>
                <Link href={discussionPath(lead.discussion)} className="fp-btn fp-btn--secondary" data-track="featured_discussion">
                  <Icon name="discussion" />{lead.comments > 0 ? "Join discussion" : "Write the first comment"}
                </Link>
                {compareLink(lead.game.id)}
              </>}
            >
              <Poll discussionId={lead.discussion.id} question={lead.discussion.question} initial={lead.poll} gameId={lead.game.id} />
            </Hero>
          ) : lv && leadGame ? (
            <Hero
              variant="matchup"
              titleId="lead-title"
              track="featured"
              kicker={<>
                <span className="fp-spot__label">Week {leadGame.week} matchup</span>
                <span className="fp-spot__when">{DAY.format(new Date(leadGame.kickoff))}, {TIME.format(new Date(leadGame.kickoff))} ET</span>
              </>}
              title={<>
                <span className="fp-spot__team"><span className="fp-spot__plate"><Crest team={lv.away} size="md" /></span><span><span className="fp-spot__city">{lv.away.city} </span>{lv.away.name}</span></span>
                <span className="fp-spot__at"> at </span>
                <span className="fp-spot__team"><span className="fp-spot__plate"><Crest team={lv.home} size="md" /></span><span><span className="fp-spot__city">{lv.home.city} </span>{lv.home.name}</span></span>
              </>}
              meta={<span>{lv.away.abbr} {record(lv.away)} · {lv.home.abbr} {record(lv.home)}</span>}
              aside={leadTape.length > 0 ? <HeroNumbers rows={leadTape} away={lv.away} home={lv.home} /> : undefined}
              players={watch}
            >
              <div className="fp-btn-row">
                <Link href={matchupPath(leadGame.id)} className="fp-btn fp-btn--primary" data-track="featured_compare"><Icon name="compare" />View team comparison <Chevron /></Link>
              </div>
            </Hero>
          ) : (
            <Hero variant="question" titleId="lead-title" track="featured" kicker={week ? <span className="fp-spot__label">NFL · Week {week}</span> : undefined} title="Fan questions open before each game">
              <div className="fp-btn-row">
                <Link href="/fanpulse/nfl/discussions" className="fp-btn fp-btn--primary" data-track="featured_discussions">View all discussions <Chevron /></Link>
              </div>
            </Hero>
          )}

          <div className="fp-layout">
            <div className="fp-stack">
              {rest.length > 0 && (
                <section aria-labelledby="active-title" data-track-section="talking">
                  <div className="fp-section-head">
                    <div>
                      <h2 id="active-title" className="fp-section-title">What fans are talking about</h2>
                      <p className="fp-meta">Vote, then tell other fans why.</p>
                    </div>
                    <Link href="/fanpulse/nfl/discussions" className="fp-link-chev fp-link-chev--tap">All discussions <Chevron /></Link>
                  </div>
                  <div className="fp-disc-list">{rest.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
                </section>
              )}

              <YourTeam teams={summaries} talk={talk} />

              {verdicts.length > 0 && (
                <section aria-labelledby="verdicts-title" data-track-section="verdicts">
                  <div className="fp-section-head">
                    <h2 id="verdicts-title" className="fp-section-title">This week&apos;s fan verdicts</h2>
                    <Link href="/fanpulse/verdicts" className="fp-link-chev fp-link-chev--tap">All verdicts <Chevron /></Link>
                  </div>
                  <div className="fp-grid-2">{verdicts.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}</div>
                </section>
              )}

              <section aria-labelledby="games" className="fp-anchor" data-track-section="matchups">
                <div className="fp-section-head">
                  <div>
                    <h2 id="games" className="fp-section-title">Matchups worth watching</h2>
                    <p className="fp-meta">{week ? `Week ${week}. ` : ""}Kickoff times are Eastern.</p>
                  </div>
                  <Link href="/fanpulse/nfl/matchups" className="fp-link-chev fp-link-chev--tap">{pool.length > slate.length ? `All ${pool.length} games` : "All matchups"} <Chevron /></Link>
                </div>
                {slate.length === 0 ? (
                  <div className="fp-quiet"><p><b>No games this week.</b></p></div>
                ) : (
                  <Slate games={slate} team={team} />
                )}
                {slate[0]?.seasonType === "regular" && (
                  <a className="fp-link-chev fp-eslink" href={esGamesUrl(slate[0].season, slate[0].week)}>
                    Live scores and the full schedule on EssentiallySports <Chevron />
                  </a>
                )}
                <Freshness explain={false} />
              </section>
            </div>

            <aside className="fp-aside" aria-label="Picks, Daily Huddle, standings and leaders">
              <TodayCards user={user} />
              <Standings divisions={divisions} fallback={Object.keys(divisions).sort()[0] ?? ""} />
              <Leaders boards={p.leaders()} teams={teams} />
              <AdSlot />
            </aside>
          </div>
        </div>
        <AroundLeague discussions={discussions} week={week} />
      </main>
      <SiteFooter user={user} />
    </>
  );
}
