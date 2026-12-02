import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import Link from "next/link";
import { currentUser } from "@/lib/server/session";
import { verdictCards } from "@/lib/server/view";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { VerdictCardView } from "@/components/VerdictCard";
import { AdSlot } from "@/components/Misc";
import { PageView } from "@/components/client/PageView";
import { Icon } from "@/components/Icon";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Fan verdicts",
  description: "The week's NFL controversies, with the facts and their sources. Read them, then give your verdict.",
  alternates: { canonical: "/fanpulse/verdicts" },
};

export default async function VerdictBoard() {
  await ensureStats();
  const user = await currentUser();
  const cards = await verdictCards(user?.id);
  return (
    <>
      <SiteChrome user={user} current="verdicts" />
      <main id="main" className="fp-main">
        <PageView props={{ page: "verdicts" }} />
        <div className="fp-container fp-stack">
          <div className="fp-hero">
            <p className="fp-eyebrow">NFL · This week</p>
            <h1 className="fp-page-title">Fan verdicts</h1>
            <p className="fp-lede">The week&apos;s biggest calls, fines and decisions. Read the facts, each with its source, then give your verdict and say why.</p>
          </div>
          <div className="fp-layout">
            <section aria-label="Verdicts" className="fp-disc-list">
              {cards.length === 0 ? (
                <div className="fp-card fp-empty">
                  <Icon name="verdict" size="empty" />
                  <p className="fp-empty__title">No verdicts open right now</p>
                  <p>ES editors open a verdict when a big call or decision has fans divided. Meanwhile, see <Link href="/fanpulse">this week&apos;s matchups</Link>.</p>
                </div>
              ) : cards.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}
            </section>
            <aside className="fp-aside" aria-label="About verdicts">
              <section className="fp-card fp-stack-sm">
                <h2 className="fp-section-title fp-section-title--sm">How verdicts work</h2>
                <ul className="fp-list">
                  <li>Editors write a neutral question about an action, a rule or a decision.</li>
                  <li>Every fact links to its source. No made-up numbers.</li>
                  <li>One vote per account. Newsletter poll results are shown separately.</li>
                  <li>Threads lock automatically if reports pile up, so an editor can review.</li>
                </ul>
              </section>
              <AdSlot />
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
