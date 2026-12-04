import type { DiscussionCard } from "@/lib/server/view";
import { leagueHighlights } from "@/lib/server/highlights";
import { LeagueGlobe } from "./client/Globe";

/**
 * "Around the league": the league globe with its callouts, as a full-width band (it sits just above the
 * footer on the home page). Left out entirely when there is nothing real to show.
 */
export function AroundLeague({ discussions, week }: { discussions: DiscussionCard[]; week?: number | null }) {
  const items = leagueHighlights(discussions);
  if (items.length === 0) return null;
  return (
    <section className="fp-league" aria-labelledby="league-h">
      <div className="fp-container">
        <div className="fp-league__head">
          <h2 id="league-h">Around the league</h2>
          <p>{week ? `Week ${week}. ` : ""}Drag the globe to look around.</p>
        </div>
        <LeagueGlobe items={items} />
      </div>
    </section>
  );
}
