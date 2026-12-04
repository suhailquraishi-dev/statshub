import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { discussionPath, evidenceOptionsForTeams, hostOf, parseDiscussionParam, verdictPath } from "@/lib/server/view";
import { commentCount, getDiscussion, isFollowing, listComments, pollResults } from "@/lib/store/store";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { AdSlot, RelatedCoverage } from "@/components/Misc";
import { Crest } from "@/components/Team";
import { Icon } from "@/components/Icon";
import { Poll } from "@/components/client/Poll";
import { Conversation, FollowButton } from "@/components/client/Conversation";
import { ShareButtons } from "@/components/client/Share";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ param: string }> };
const INDEX_MIN_COMMENTS = 3;

async function load(param: string) {
  const d = await getDiscussion(parseDiscussionParam(param));
  if (!d || d.status === "pending" || d.status === "archived") return null;
  return d;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await ensureStats();
  const { param } = await params;
  const d = await load(param);
  if (!d) return { title: "Verdict not found" };
  const thin = (await commentCount(d.id)) < INDEX_MIN_COMMENTS;
  const og = `/api/og/discussion/${d.id}`;
  return {
    title: d.question,
    description: d.facts?.[0]?.text ?? d.context,
    alternates: {
      canonical: verdictPath(d),
      types: { "application/json+oembed": `/api/oembed?url=${encodeURIComponent(verdictPath(d))}` },
    },
    openGraph: { title: d.question, type: "article", images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", images: [og] },
    robots: thin || getProvider().isDemo ? { index: false, follow: true } : undefined,
  };
}

export default async function VerdictPage({ params }: Params) {
  await ensureStats();
  const { param } = await params;
  const d = await load(param);
  if (!d) notFound();
  if (d.kind !== "verdict") permanentRedirect(discussionPath(d));
  if (param !== `${d.id}-${d.slug}`) permanentRedirect(verdictPath(d));
  const user = await currentUser();
  const p = getProvider();
  const teams = (d.teamIds ?? []).map((t) => p.team(t)).filter((t) => !!t);
  const [comments, poll, following, nComments] = await Promise.all([
    listComments(d.id, user?.id), pollResults(d.id, user?.id), isFollowing(user?.id, d.id), commentCount(d.id),
  ]);
  const locked = d.status === "locked";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    headline: d.question,
    text: d.facts?.map((f) => f.text).join(" "),
    datePublished: d.createdAt,
    author: { "@type": "Organization", name: "EssentiallySports" },
    isBasedOn: d.sourceUrl,
    interactionStatistic: { "@type": "InteractionCounter", interactionType: "https://schema.org/CommentAction", userInteractionCount: nComments },
  };

  return (
    <>
      <SiteChrome user={user} current="verdicts" />
      <main id="main" className="fp-main fp-inner">
        <PageView event="discussion_viewed" props={{ discussion: d.id, kind: "verdict" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <div className="fp-container fp-stack">
          <nav aria-label="Breadcrumb" className="fp-meta"><Link href="/fanpulse/verdicts">Fan verdicts</Link> / This verdict</nav>
          <div className="fp-layout">
            <div className="fp-stack">
              <header className="fp-qhead">
                <p className="fp-qhead__game">
                  {teams.length > 0 && <span className="fp-logo-pair" aria-hidden="true">{teams.map((t) => <Crest key={t!.id} team={t!} size="xs" />)}</span>}
                  <span className="fp-meta">Fan verdict</span>
                  {locked && <span className="fp-state"><Icon name="locked" size="sm" /> {d.autoLocked ? "Paused for review" : "Closed"}</span>}
                </p>
                <h1 id="q" className="fp-page-title">{d.question}</h1>
                {d.context && <p className="fp-lede">{d.context}</p>}
                {locked && d.autoLocked && (
                  <p className="fp-alert fp-alert--warn" role="status">This thread was paused automatically after several reports. An editor will review it shortly.</p>
                )}
              </header>
              <section className="fp-stack-sm" aria-labelledby="facts-h">
                  <h2 id="facts-h" className="fp-section-title fp-ruled">The facts</h2>
                  <ol className="fp-facts">
                    {(d.facts ?? []).map((f, i) => (
                      <li key={i}>
                        <p>{f.text}</p>
                        <a href={f.sourceUrl} target="_blank" rel="noreferrer">Source: {hostOf(f.sourceUrl)} <Icon name="external" size="xs" /><span className="sr-only"> (opens in a new tab)</span></a>
                      </li>
                    ))}
                  </ol>
                  {d.sourceUrl && (
                    <p className="fp-meta">From the EssentiallySports story: <a href={d.sourceUrl} target="_blank" rel="noreferrer">read the full article<span className="sr-only"> (opens in a new tab)</span></a></p>
                  )}
              </section>
              <section className="fp-card fp-stack-sm" aria-labelledby="vote-h">
                <h2 id="vote-h" className="fp-section-title fp-section-title--sm">Your verdict</h2>
                <Poll discussionId={d.id} question={d.question} initial={poll} locked={locked} gameId="" kind="verdict" />
                <div className="fp-btn-row"><FollowButton discussionId={d.id} initial={following} /></div>
                <ShareButtons path={verdictPath(d)} title={d.question} id={d.id} />
                <p className="fp-hint">Question by ES Editorial. Results show what FanPulse voters think, not all fans, and they are not an editorial position.</p>
              </section>


              <section className="fp-open">
                <Conversation discussionId={d.id} gameId="" initial={comments} locked={locked} evidenceOpts={evidenceOptionsForTeams(d.teamIds ?? [])} />
              </section>
            </div>
            <aside className="fp-aside" aria-label="Related">
              <RelatedCoverage articles={p.relatedArticles(d.teamIds ?? [])} />
              <AdSlot />
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
