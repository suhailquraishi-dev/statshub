import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProvider } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { discussionCards, discussionPath, evidenceOptions, matchupPath, matchupView, playerBundles } from "@/lib/server/view";
import { isFollowing, listComments } from "@/lib/store/store";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { GameHeader } from "@/components/GameHeader";
import { AdSlot, RelatedCoverage } from "@/components/Misc";
import { day } from "@/components/Team";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { PeriodNote, PeriodProvider, PlayerSpotlight, QuickStats, TeamDetail } from "@/components/client/Stats";
import { StatsBar } from "@/components/client/StatsBar";
import { ReportCardBlock } from "@/components/client/ReportCard";
import { reportCardSummary } from "@/lib/reportcard";
import { Poll } from "@/components/client/Poll";
import { Conversation, FollowButton } from "@/components/client/Conversation";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ gameId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { gameId } = await params;
  const v = matchupView(gameId);
  if (!v) return { title: "Matchup not found" };
  const title = `${v.away.city} ${v.away.name} at ${v.home.city} ${v.home.name}: stats and fan debate`;
  return {
    title,
    description: `Compare ${v.away.name} and ${v.home.name} stats for Week ${v.game.week}: full season and last 5 games, with fan polls and discussion.`,
    alternates: { canonical: matchupPath(gameId) },
    openGraph: { title, type: "article" },
  };
}

export default async function MatchupPage({ params }: Params) {
  const { gameId } = await params;
  const v = matchupView(gameId);
  if (!v) notFound();
  const user = await currentUser();
  const p = getProvider();
  const { game, home, away } = v;
  const cards = await discussionCards({ gameId, viewerId: user?.id });
  const featured = cards.find((c) => c.discussion.featured) ?? cards[0];
  const others = cards.filter((c) => c !== featured);
  const [featuredFollowing, featuredComments] = featured
    ? await Promise.all([isFollowing(user?.id, featured.discussion.id), listComments(featured.discussion.id, user?.id)])
    : [false, []];
  const h2h = p.headToHead(home.id, away.id);
  const reportCards = game.status === "final"
    ? await Promise.all([away, home].map(async (team) => ({ team, summary: await reportCardSummary(game.id, team.id, user?.id) })))
    : null;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SportsEvent",
    name: `${away.city} ${away.name} at ${home.city} ${home.name}`,
    startDate: game.kickoff,
    eventStatus: game.status === "postponed" ? "https://schema.org/EventPostponed" : "https://schema.org/EventScheduled",
    location: { "@type": "Place", name: game.venue },
    homeTeam: { "@type": "SportsTeam", name: `${home.city} ${home.name}` },
    awayTeam: { "@type": "SportsTeam", name: `${away.city} ${away.name}` },
    sport: "American football",
  };

  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <PageView props={{ page: "matchup", matchup: gameId }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <div className="fp-container fp-stack">
          <nav aria-label="Breadcrumb" className="fp-meta"><Link href="/fanpulse">NFL matchups</Link> / Week {game.week}</nav>
          <h1 className="sr-only">{away.city} {away.name} at {home.city} {home.name}</h1>
          <GameHeader game={game} home={home} away={away} now={Date.now()} />
          {game.status === "final" && (
            <p className="fp-alert fp-alert--warn">This game is final. Stats below are the teams&apos; current numbers; evidence cards in comments keep the numbers from when they were posted.</p>
          )}
          {reportCards && (
            <section className="fp-grid-2" aria-label="Report cards">
              {reportCards.map((c) => (
                <div key={c.team.id} className="fp-card">
                  <ReportCardBlock initial={c.summary} teamName={c.team.name} gameLabel={`Week ${game.week} final, ${away.name} ${game.score?.away}–${game.score?.home} ${home.name}`} />
                </div>
              ))}
            </section>
          )}

          <PeriodProvider gameId={gameId}>
            <StatsBar samples={{ season: v.quick.season.sample, last5: v.quick.last5.sample }} homeAbbr={home.abbr} awayAbbr={away.abbr} />
            <div className="fp-layout">
              <div className="fp-stack">
                <section className="fp-card" aria-labelledby="key-stats">
                  <div className="fp-section-head">
                    <h2 id="key-stats" className="fp-section-title">Key stats</h2>
                    <span className="fp-meta"><PeriodNote /></span>
                  </div>
                  <div className="fp-stack-sm">
                    <QuickStats data={v.quick} home={home} away={away} />
                    <Freshness />
                  </div>
                </section>

                {featured && (
                  <section className="fp-card fp-card--accent fp-stack-sm" aria-labelledby="featured-q">
                    <p className="fp-eyebrow">Today&apos;s question</p>
                    <h2 id="featured-q" className="fp-card-title fp-card-title--lg">{featured.discussion.question}</h2>
                    <p className="fp-meta">{featured.discussion.context}</p>
                    <Poll discussionId={featured.discussion.id} question={featured.discussion.question} initial={featured.poll} locked={featured.discussion.status === "locked"} gameId={gameId} />
                    <div className="fp-btn-row">
                      <Link href={discussionPath(featured.discussion)} className="fp-btn fp-btn--sm fp-btn--ghost">Open full discussion ({featured.comments} comments)</Link>
                      <FollowButton discussionId={featured.discussion.id} initial={featuredFollowing} />
                    </div>
                  </section>
                )}

                <section className="fp-card" aria-labelledby="team-detail">
                  <div className="fp-section-head">
                    <h2 id="team-detail" className="fp-section-title">Team detail</h2>
                    <span className="fp-meta"><PeriodNote /></span>
                  </div>
                  <TeamDetail data={v.categories} home={home} away={away} />
                </section>

                <section className="fp-card" aria-labelledby="players">
                  <div className="fp-section-head">
                    <h2 id="players" className="fp-section-title">Player spotlight</h2>
                    <span className="fp-meta"><PeriodNote /></span>
                  </div>
                  <PlayerSpotlight home={home} away={away} homePlayers={playerBundles(home.id, game.season)} awayPlayers={playerBundles(away.id, game.season)} />
                </section>

                <section className="fp-card" aria-labelledby="h2h">
                  <h2 id="h2h" className="fp-section-title" style={{ marginBottom: 12 }}>Head-to-head</h2>
                  {h2h.length === 0 ? (
                    <p className="fp-meta">These teams haven&apos;t met in the seasons we have data for.</p>
                  ) : (
                    <ul className="fp-list">
                      {h2h.map((m) => {
                        const mh = p.team(m.homeTeamId)!;
                        const ma = p.team(m.awayTeamId)!;
                        const winner = m.score.home === m.score.away ? null : m.score.home > m.score.away ? mh : ma;
                        return (
                          <li key={m.gameId} className="fp-h2h">
                            <span><strong>{ma.name} {m.score.away}, {mh.name} {m.score.home}</strong>{winner ? ` · ${winner.name} won` : " · Tie"}</span>
                            <span className="fp-meta">{day(m.date)} · {m.seasonType === "postseason" ? "Postseason" : "Regular season"} · at {mh.city}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>

                {featured && (
                  <section className="fp-card" aria-label="Conversation">
                    <p className="fp-eyebrow" style={{ marginBottom: 8 }}>On: {featured.discussion.question}</p>
                    <Conversation discussionId={featured.discussion.id} gameId={gameId} initial={featuredComments} locked={featured.discussion.status === "locked"} evidenceOpts={evidenceOptions(gameId)} />
                  </section>
                )}

                {others.length > 0 && (
                  <section aria-labelledby="more-q">
                    <h2 id="more-q" className="fp-section-title" style={{ marginBottom: 16 }}>More questions on this game</h2>
                    <div className="fp-disc-list">{others.map((c) => <DiscussionCardView key={c.discussion.id} card={c} showMatchup={false} />)}</div>
                  </section>
                )}
              </div>
              <aside className="fp-aside" aria-label="Related">
                <RelatedCoverage articles={p.relatedArticles([home.id, away.id])} />
                <AdSlot />
              </aside>
            </div>
          </PeriodProvider>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
