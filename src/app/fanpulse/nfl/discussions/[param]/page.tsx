import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { discussionPath, evidenceOptions, matchupPath, matchupView, parseDiscussionParam, verdictPath } from "@/lib/server/view";
import { commentCount, getDiscussion, isFollowing, listComments, pollResults } from "@/lib/store/store";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { AdSlot, RelatedCoverage } from "@/components/Misc";
import { Crest } from "@/components/Team";
import { Chevron } from "@/components/Chevron";
import { Icon } from "@/components/Icon";
import { AllStats, KeyNumbers, PeriodProvider } from "@/components/client/Stats";
import { StatsBar } from "@/components/client/StatsBar";
import { ShareButtons } from "@/components/client/Share";
import { Poll } from "@/components/client/Poll";
import { Conversation, FollowButton } from "@/components/client/Conversation";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ param: string }> };

/** Pages with fewer than this many visible comments are noindexed as thin (PRD §14). */
const INDEX_MIN_COMMENTS = 3;

async function load(param: string) {
  const d = await getDiscussion(parseDiscussionParam(param));
  if (!d || d.status === "pending" || d.status === "archived") return null;
  return d;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { param } = await params;
  const p = await ensureStats();
  const d = await load(param);
  if (!d) return { title: "Discussion not found" };
  const thin = (await commentCount(d.id)) < INDEX_MIN_COMMENTS;
  return {
    title: d.question,
    description: d.context,
    alternates: { canonical: discussionPath(d), types: { "application/json+oembed": `/api/oembed?url=${encodeURIComponent(discussionPath(d))}` } },
    openGraph: { title: d.question, type: "article", images: [{ url: `/api/og/discussion/${d.id}`, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [`/api/og/discussion/${d.id}`] },
    robots: thin || p.isDemo ? { index: false, follow: true } : undefined,
  };
}

export default async function DiscussionPage({ params }: Params) {
  const { param } = await params;
  const d = await load(param);
  if (!d) notFound();
  // Verdicts live at /fanpulse/verdicts; old or edited slugs resolve to the canonical URL.
  if (d.kind === "verdict" || !d.gameId) permanentRedirect(verdictPath(d));
  if (param !== `${d.id}-${d.slug}`) permanentRedirect(discussionPath(d));
  const gameId: string = d.gameId;
  const p = await ensureStats({ gameId });
  const user = await currentUser();
  const v = matchupView(gameId);
  if (!v) notFound();
  const [comments, nComments, poll, following] = await Promise.all([listComments(d.id, user?.id), commentCount(d.id), pollResults(d.id, user?.id), isFollowing(user?.id, d.id)]);
  const locked = d.status === "locked";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: d.question,
    text: d.context,
    datePublished: d.createdAt,
    author: { "@type": "Organization", name: "EssentiallySports" },
    interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: nComments },
  };

  return (
    <>
      <SiteChrome user={user} gameId={gameId} />
      <main id="main" className="fp-main fp-inner">
        <PageView event="discussion_viewed" props={{ matchup: gameId, discussion: d.id }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <div className="fp-container fp-stack">
          <PeriodProvider gameId={gameId}>
            <div className="fp-layout">
              <div className="fp-stack">
                <header className="fp-qhead">
                  <Link href="/fanpulse/nfl/discussions" className="fp-link-chev fp-back"><Chevron direction="left" />All discussions</Link>
                  <p className="fp-qhead__game">
                    <Link href={matchupPath(gameId)} className="fp-disc-card__game">
                      <span className="fp-logo-pair" aria-hidden="true"><Crest team={v.away} size="xs" /><Crest team={v.home} size="xs" /></span>
                      {v.away.name} at {v.home.name} | Week {v.game.week}
                    </Link>
                    {locked && <span className="fp-state"><Icon name="locked" size="sm" /> Closed</span>}
                  </p>
                  <h1 id="q" className="fp-page-title">{d.question}</h1>
                  <p className="fp-lede">{d.context}</p>
                </header>

                <section className="fp-card fp-stack-sm" aria-label="Vote">
                  <Poll discussionId={d.id} question={d.question} initial={poll} locked={locked} gameId={gameId} teams={[v.away, v.home]} />
                  <p className="fp-hint">{d.signalId?.startsWith("winner-") ? "Question written by FanPulse from the schedule and season stats." : d.source === "signal" ? "Question drafted from the stats and approved by ES Editorial." : "Question by ES Editorial."} Results reflect FanPulse voters, not all fans.</p>
                  <div className="fp-qhead__tools">
                    <FollowButton discussionId={d.id} initial={following} postgame={v.game.status === "scheduled"} />
                    <ShareButtons path={discussionPath(d)} title={d.question} id={d.id} />
                  </div>
                  {d.verdict && (
                    <div className="fp-verdict">
                      <p className="fp-label">Editor&apos;s verdict | {d.verdict.by}</p>
                      <p>{d.verdict.text}</p>
                    </div>
                  )}
                </section>

                <section className="fp-stack-sm" aria-labelledby="stats-h">
                  <StatsBar samples={{ season: v.quick.season.sample, last5: v.quick.last5.sample }} homeAbbr={v.home.abbr} awayAbbr={v.away.abbr}><h2 id="stats-h" className="fp-section-title">Key stats</h2></StatsBar>
                  <KeyNumbers data={v.quick} home={v.home} away={v.away} homeForm={p.recentResults(v.home.id, 5)} awayForm={p.recentResults(v.away.id, 5)} abbr={Object.fromEntries(p.teams().map((t) => [t.id, t.abbr]))} canReply={!locked} />
                  <details className="fp-details">
                    <summary>Show all stats <Chevron direction="down" /></summary>
                    <AllStats quick={v.quick} categories={v.categories} home={v.home} away={v.away} canReply={!locked} />
                  </details>
                  <Freshness />
                </section>

                <section className="fp-open">
                  <Conversation discussionId={d.id} gameId={gameId} initial={comments} locked={locked} evidenceOpts={evidenceOptions(gameId)} />
                </section>
              </div>
              <aside className="fp-aside" aria-label="Related">
                <RelatedCoverage articles={p.relatedArticles([v.home.id, v.away.id])} sample={p.isDemo} />
                <AdSlot />
              </aside>
            </div>
          </PeriodProvider>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
