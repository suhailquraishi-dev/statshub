import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { TeamDirectory, TeamFollow } from "@/components/client/Home";
import { teamSummaries } from "@/lib/server/view";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "NFL teams", alternates: { canonical: "/fanpulse/nfl/teams" } };

export default async function TeamsPage() {
  const p = await ensureStats();
  const user = await currentUser();
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <PageView props={{ page: "teams" }} />
        <div className="fp-container fp-stack">
          <header className="fp-hero">
            <h1 className="fp-page-title">Teams</h1>
          </header>
          <TeamFollow teams={teamSummaries()} />
          <section aria-label="All teams">
            <TeamDirectory teams={p.teams()} headingLevel={2} />
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
