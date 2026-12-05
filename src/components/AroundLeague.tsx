import type { DiscussionCard } from "@/lib/server/view";
import { leagueHighlights } from "@/lib/server/highlights";
import { LeagueGlobe } from "./client/Globe";

/**
 * "Around the league": the league globe with its callouts, as a full-width band (it sits just above the
 * footer on the home page). Left out entirely when there is nothing real to show.
 */
export async function AroundLeague({ discussions, week }: { discussions: DiscussionCard[]; week?: number | null }) {
  const items = await leagueHighlights(discussions);
  if (items.length === 0) return null;
  return (
    <section className="fp-league" aria-labelledby="league-h">
      <div className="fp-container">
        <div className="fp-league__head">
          <h2 id="league-h">Around the league</h2>
          <p>{items.some((i) => i.story) ? "The latest NFL stories from EssentiallySports. " : week ? `Week ${week}. ` : ""}Drag the globe to turn it.</p>
        </div>
        <LeagueGlobe items={items} />
      </div>
    </section>
  );
}
