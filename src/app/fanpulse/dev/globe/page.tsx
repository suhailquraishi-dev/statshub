import { notFound } from "next/navigation";
import { ensureStats } from "@/lib/data/provider";
import { rankedDiscussions } from "@/lib/server/view";
import { leagueHighlights } from "@/lib/server/highlights";
import { LeagueGlobe } from "@/components/client/Globe";

export const dynamic = "force-dynamic";

/** Development-only view of the league globe on its own (needs FANPULSE_QA_ROUTES=1). */
export default async function GlobePreview() {
  if (process.env.FANPULSE_QA_ROUTES !== "1") notFound();
  await ensureStats();
  const items = leagueHighlights(await rankedDiscussions(null));
  return (
    <main id="main" className="fp-main">
      <div className="fp-container fp-stack">
        <h1 className="fp-page-title">Around the league</h1>
        <LeagueGlobe items={items} />
      </div>
    </main>
  );
}
