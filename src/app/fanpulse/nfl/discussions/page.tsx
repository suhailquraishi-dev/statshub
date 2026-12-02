import type { Metadata } from "next";
import Link from "next/link";
import { MessagesSquare } from "lucide-react";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { rankedDiscussions, verdictCards } from "@/lib/server/view";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { Breadcrumbs } from "@/components/Misc";
import { DiscussionCardView } from "@/components/DiscussionCard";
import { VerdictCardView } from "@/components/VerdictCard";
import { Chevron } from "@/components/Chevron";
import { Icon } from "@/components/Icon";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Fan discussions", alternates: { canonical: "/fanpulse/nfl/discussions" } };

export default async function DiscussionsPage() {
  await ensureStats();
  const user = await currentUser();
  const [cards, verdicts] = await Promise.all([rankedDiscussions(user?.id), verdictCards(user?.id, 2)]);
  const open = cards.filter((c) => c.discussion.status !== "locked");
  const closed = cards.filter((c) => c.discussion.status === "locked");
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <PageView props={{ page: "discussions" }} />
        <div className="fp-container fp-stack fp-narrow">
          <Breadcrumbs items={[{ label: "NFL home", href: "/fanpulse" }, { label: "Fan discussions" }]} />
          <header className="fp-hero">
            <h1 className="fp-page-title">Fan discussions</h1>
            <p className="fp-lede">ES editors write one question per game from the stats. Vote once, then back up your take with a number.</p>
          </header>
          <section aria-labelledby="open-h" className="fp-stack-sm">
            <h2 id="open-h" className="fp-section-title">Open questions</h2>
            {open.length === 0 ? (
              <div className="fp-card fp-empty">
                <Icon icon={MessagesSquare} size="lg" />
                <p className="fp-empty__title">No questions are open right now</p>
                <p>Editors post a new question before each game. Until then, every game has its stats ready to compare.</p>
                <Link href="/fanpulse" className="fp-btn fp-btn--sm">See this week&apos;s games <Chevron /></Link>
              </div>
            ) : (
              <div className="fp-disc-list">{open.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
            )}
          </section>
          {verdicts.length > 0 && (
            <section aria-labelledby="verdicts-h" className="fp-stack-sm">
              <div className="fp-section-head fp-section-head--tight">
                <h2 id="verdicts-h" className="fp-section-title">Fan verdicts</h2>
                <Link href="/fanpulse/verdicts" className="fp-link-chev">All verdicts <Chevron /></Link>
              </div>
              <div className="fp-grid-2">{verdicts.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}</div>
            </section>
          )}
          {closed.length > 0 && (
            <section aria-labelledby="closed-h" className="fp-stack-sm">
              <h2 id="closed-h" className="fp-section-title">Closed to new comments</h2>
              <div className="fp-disc-list">{closed.map((c) => <DiscussionCardView key={c.discussion.id} card={c} />)}</div>
            </section>
          )}
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
