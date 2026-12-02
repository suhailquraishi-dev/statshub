import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { Breadcrumbs } from "@/components/Misc";
import { TeamDirectory } from "@/components/client/Home";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "NFL teams", alternates: { canonical: "/fanpulse/nfl/teams" } };

export default async function TeamsPage() {
  const p = await ensureStats();
  const user = await currentUser();
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <PageView props={{ page: "teams" }} />
        <div className="fp-container fp-stack">
          <Breadcrumbs items={[{ label: "NFL home", href: "/fanpulse" }, { label: "Teams" }]} />
          <header className="fp-hero">
            <h1 className="fp-page-title">Teams</h1>
            <p className="fp-lede">Pick a team for its next game, recent results, season stats and what fans are discussing.</p>
          </header>
          <section className="fp-card" aria-label="All teams">
            <TeamDirectory teams={p.teams()} headingLevel={2} />
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
