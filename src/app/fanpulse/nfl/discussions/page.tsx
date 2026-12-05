import type { Metadata } from "next";
import Link from "next/link";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { rankedDiscussions, verdictCards } from "@/lib/server/view";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { VerdictCardView } from "@/components/VerdictCard";
import { Chevron } from "@/components/Chevron";
import { PageView } from "@/components/client/PageView";
import { ensureWeekQuestions } from "@/lib/server/autoquestions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fan discussions", alternates: { canonical: "/fanpulse/nfl/discussions" } };

export default async function DiscussionsPage() {
  await ensureStats();
  const user = await currentUser();
  // Same as home: a fresh server instance creates this week's questions before listing them.
  await ensureWeekQuestions();
  const [cards, verdicts] = await Promise.all([rankedDiscussions(user?.id), verdictCards(user?.id, 2)]);
  const open = cards.filter((c) => c.discussion.status !== "locked");
  const closed = cards.filter((c) => c.discussion.status === "locked");
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <PageView props={{ page: "discussions" }} />
        <div className="fp-container fp-stack fp-narrow">
          <header className="fp-hero">
            <h1 className="fp-page-title">Fan discussions</h1>
          </header>
          <section aria-labelledby="open-h" className="fp-stack-sm">
            <h2 id="open-h" className="fp-section-title fp-ruled">Open questions</h2>
            {open.length === 0 ? (
              <div className="fp-quiet">
                <p><b>No open questions right now.</b> A new question opens before each game.</p>
                <Link href="/fanpulse/nfl/matchups" className="fp-link-chev fp-link-chev--tap">View this week&apos;s matchups <Chevron /></Link>
              </div>
            ) : (
              <div className="fp-disc-list">{open.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
            )}
          </section>
          {verdicts.length > 0 && (
            <section aria-labelledby="verdicts-h" className="fp-stack-sm">
              <div className="fp-section-head fp-section-head--tight">
                <h2 id="verdicts-h" className="fp-section-title">Fan verdicts</h2>
                <Link href="/fanpulse/verdicts" className="fp-link-chev">View all fan verdicts <Chevron /></Link>
              </div>
              <div className="fp-grid-2">{verdicts.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}</div>
            </section>
          )}
          {closed.length > 0 && (
            <section aria-labelledby="closed-h" className="fp-stack-sm">
              <h2 id="closed-h" className="fp-section-title fp-ruled">Closed to new comments</h2>
              <div className="fp-disc-list">{closed.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
            </section>
          )}
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
