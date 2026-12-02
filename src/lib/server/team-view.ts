import { getProvider } from "@/lib/data/provider";
import { formatValue, PERIOD_LABEL, QUICK_STAT_CODES, teamMetric } from "@/lib/data/metrics";

/** A team's key stats next to the league average (the mean of every team the provider covers). */
export function teamVsLeague(teamId: string) {
  const p = getProvider();
  const season = p.games()[0]?.season ?? 2026;
  const teams = p.teams();
  const line = p.teamStats(teamId, season, "season");
  const recent = p.teamStats(teamId, season, "last5");
  return QUICK_STAT_CODES.map((code) => {
    const m = teamMetric(code);
    const vals = teams.map((t) => p.teamStats(t.id, season, "season").values[code]).filter((v): v is number => v != null);
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    const v = line.values[code] ?? null;
    const r = recent.values[code] ?? null;
    const better = v === null ? null : m.higherIsBetter ? v > avg : v < avg;
    const rank = v === null ? null : [...vals].sort((a, b) => (m.higherIsBetter ? b - a : a - b)).indexOf(v) + 1;
    return {
      metric: m, value: formatValue(m, v), league: formatValue(m, avg), recent: formatValue(m, r), better, rank, of: vals.length,
      periodLabel: PERIOD_LABEL.season, recentLabel: PERIOD_LABEL.last5, games: line.gamesPlayed,
    };
  });
}
