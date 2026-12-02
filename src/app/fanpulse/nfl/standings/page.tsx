import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { Freshness, SiteChrome, SiteFooter } from "@/components/Shell";
import { Breadcrumbs } from "@/components/Misc";
import { AllStandings, Leaders, type StandingRow } from "@/components/client/Home";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "NFL standings and league leaders", alternates: { canonical: "/fanpulse/nfl/standings" } };

export default async function StandingsPage() {
  const p = await ensureStats();
  const user = await currentUser();
  const teams = p.teams();
  const divisions: Record<string, StandingRow[]> = {};
  for (const t of teams) {
    if (!t.division) continue;
    (divisions[t.division] ??= []).push({ team: t, rank: t.divisionRank ?? 0, w: t.record.w, l: t.record.l, t: t.record.t });
  }
  for (const rows of Object.values(divisions)) rows.sort((a, b) => a.rank - b.rank);
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <PageView props={{ page: "standings" }} />
        <div className="fp-container fp-stack">
          <Breadcrumbs items={[{ label: "NFL home", href: "/fanpulse" }, { label: "Standings" }]} />
          <header className="fp-hero">
            <h1 className="fp-page-title">Standings</h1>
            <p className="fp-lede">Every division, in the league&apos;s official order. Pick a team to see its page.</p>
            <Freshness explain={false} />
          </header>
          <div className="fp-layout">
            <AllStandings divisions={divisions} />
            <aside className="fp-aside" aria-label="League leaders">
              <Leaders boards={p.leaders()} teams={teams} />
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
