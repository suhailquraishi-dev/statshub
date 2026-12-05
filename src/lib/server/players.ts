import { getProvider } from "@/lib/data/provider";
import { playerMetric } from "@/lib/data/metrics";
import type { Player, Team } from "@/lib/data/types";

export interface WatchStat { code: string; value: string; label: string }
export interface WatchPlayer {
  player: Pick<Player, "id" | "name" | "position" | "imageUrl">;
  team: Team;
  stats: WatchStat[];
}

/** The two numbers that say most about a player at each position, with short labels for the hero. */
const BY_POS: Record<string, { code: string; label: string }[]> = {
  QB: [{ code: "pass_yds_pg", label: "Pass yds/game" }, { code: "pass_td", label: "Pass TDs" }],
  RB: [{ code: "rush_yds_pg", label: "Rush yds/game" }, { code: "total_td", label: "Total TDs" }],
  WR: [{ code: "rec_yds_pg", label: "Rec yds/game" }, { code: "total_td", label: "Total TDs" }],
  TE: [{ code: "rec_yds_pg", label: "Rec yds/game" }, { code: "total_td", label: "Total TDs" }],
};
/** How a skill player is ranked against his teammates: yards per game at his position. */
const MAIN: Record<string, string> = { QB: "pass_yds_pg", RB: "rush_yds_pg", WR: "rec_yds_pg", TE: "rec_yds_pg" };

function format(code: string, v: number) {
  const d = playerMetric(code).decimals;
  return v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
}

/**
 * Players to watch in a game: each team's quarterback and its most productive other skill player this
 * season, away team first. Every number comes from the provider's season line; a player whose numbers
 * are missing is left out, and the list is empty when the provider has no player data.
 */
export function playersToWatch(gameId: string, perTeam = 2): WatchPlayer[] {
  const p = getProvider();
  const g = p.game(gameId);
  if (!g) return [];
  const out: WatchPlayer[] = [];
  for (const teamId of [g.awayTeamId, g.homeTeamId]) {
    const team = p.team(teamId);
    if (!team) continue;
    const ranked = p.players(teamId)
      .filter((pl) => MAIN[pl.position])
      .map((pl) => {
        const line = p.playerStats(pl.id, g.season, "season");
        const main = line.values[MAIN[pl.position]];
        const stats = (BY_POS[pl.position] ?? [])
          .map((m) => ({ ...m, v: line.values[m.code] }))
          .filter((m): m is { code: string; label: string; v: number } => typeof m.v === "number")
          .map((m) => ({ code: m.code, label: m.label, value: format(m.code, m.v) }));
        return { pl, main: typeof main === "number" ? main : null, stats };
      })
      .filter((x) => x.main !== null && x.stats.length > 0);
    const qb = ranked.filter((x) => x.pl.position === "QB").sort((a, b) => b.main! - a.main!)[0];
    // Rushing and receiving yards are on the same scale, so the best non-QB is the one with the most.
    const skill = ranked.filter((x) => x.pl.position !== "QB").sort((a, b) => b.main! - a.main!);
    for (const x of [qb, ...skill].filter(Boolean).slice(0, perTeam)) {
      out.push({ player: { id: x!.pl.id, name: x!.pl.name, position: x!.pl.position, imageUrl: x!.pl.imageUrl }, team, stats: x!.stats });
    }
  }
  return out;
}
