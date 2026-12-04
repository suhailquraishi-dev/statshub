import type { Metadata } from "next";
import Link from "next/link";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { verdictCards } from "@/lib/server/view";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { TodayCards } from "@/components/TodayCards";
import { VerdictCardView } from "@/components/VerdictCard";
import { Chevron } from "@/components/Chevron";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Play",
  description: "The Daily Huddle puzzle, Sunday Six picks and fan verdicts. No prizes, no betting.",
  alternates: { canonical: "/fanpulse/play" },
};

export default async function PlayPage() {
  await ensureStats();
  const user = await currentUser();
  const verdicts = await verdictCards(user?.id, 2);
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <PageView props={{ page: "play" }} />
        <div className="fp-container fp-stack">
          <header className="fp-hero">
            <h1 className="fp-page-title">Play</h1>
            <p className="fp-lede">A daily puzzle, weekly picks and the week&apos;s verdicts. No prizes, no betting.</p>
          </header>
          <TodayCards user={user} title="This week" verdicts />
          {verdicts.length > 0 && (
            <section aria-labelledby="verdicts-title">
              <div className="fp-section-head">
                <h2 id="verdicts-title" className="fp-section-title">Fan verdicts</h2>
                <Link href="/fanpulse/verdicts" className="fp-link-chev fp-link-chev--tap">All verdicts <Chevron /></Link>
              </div>
              <div className="fp-grid-2">{verdicts.map((c) => <VerdictCardView key={c.discussion.id} card={c} />)}</div>
            </section>
          )}
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
