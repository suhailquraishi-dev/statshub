import { getProvider } from "@/lib/data/provider";
import type { Team } from "@/lib/data/types";
import { teamSpot } from "@/lib/geo/cities";
import { etFormatter } from "@/lib/time";
import { discussionPath, matchupPath, type DiscussionCard } from "./view";

export interface Highlight {
  id: string;
  /** Short label for the kind of item, e.g. "Best record". */
  kind: string;
  team: Pick<Team, "id" | "abbr" | "city" | "name" | "colors" | "logoUrl">;
  text: string;
  /** Official headshot from the stats provider, for player items that have one. */
  imageUrl?: string;
  href: string;
  lon: number;
  lat: number;
}

const KICK = etFormatter({ weekday: "short", hour: "numeric", minute: "2-digit" });
const LEADER_WORDS: Record<string, string> = {
  "Passing yards": "passing yards", "Rushing yards": "rushing yards", "Receiving yards": "receiving yards", Sacks: "sacks",
};

/**
 * The few things most worth knowing around the league right now, each tied to a team's home on the globe.
 * Every item is read from the stats provider or from real fan activity; a kind with nothing to show is left out.
 */
export function leagueHighlights(discussions: DiscussionCard[], max = 6): Highlight[] {
  const p = getProvider();
  const teams = p.teams();
  const ids = teams.map((t) => t.id);
  const out: Highlight[] = [];
  const add = (id: string, kind: string, t: Team | undefined, text: string, href: string, imageUrl?: string) => {
    if (!t) return;
    const [lon, lat] = teamSpot(t.id, ids);
    out.push({ id, kind, team: { id: t.id, abbr: t.abbr, city: t.city, name: t.name, colors: t.colors, logoUrl: t.logoUrl }, text, href, lon, lat, ...(imageUrl ? { imageUrl } : {}) });
  };
  const rec = (t: Team) => `${t.record.w}-${t.record.l}${t.record.t ? `-${t.record.t}` : ""}`;
  const pct = (t: Team) => (t.record.w + t.record.t / 2) / Math.max(1, t.record.w + t.record.l + t.record.t);
  const played = teams.filter((t) => t.record.w + t.record.l + t.record.t > 0);

  // 1. Best record.
  const best = [...played].sort((a, b) => pct(b) - pct(a) || b.record.w - a.record.w)[0];
  if (best) add("best", "Best record", best, `The ${best.name} are ${rec(best)}, the best record in the league.`, `/fanpulse/nfl/teams/${best.id}`);

  // 2. Game of the week: the upcoming game between the two best records.
  const games = p.games();
  const week = games.length ? Math.max(...games.map((g) => g.week)) : null;
  const thisWeek = games.filter((g) => g.week === week);
  const next = thisWeek.filter((g) => g.status === "scheduled")
    .sort((a, b) => pct(p.team(b.homeTeamId)!) + pct(p.team(b.awayTeamId)!) - pct(p.team(a.homeTeamId)!) - pct(p.team(a.awayTeamId)!))[0];
  if (next) {
    const home = p.team(next.homeTeamId)!; const away = p.team(next.awayTeamId)!;
    add("game", "Game to watch", home, `${away.name} (${rec(away)}) at ${home.name} (${rec(home)}), ${KICK.format(new Date(next.kickoff))}.`, matchupPath(next.id));
  }

  // 3. Most active open fan question (the list arrives ranked by activity).
  const q = discussions.find((c) => c.discussion.status === "published");
  if (q) {
    const n = q.poll.total;
    add("talk", n > 0 ? `${n.toLocaleString()} fan vote${n === 1 ? "" : "s"}` : "Fan question", q.home, q.discussion.question, discussionPath(q.discussion));
  }

  // 4. League leaders: the top player on each board.
  for (const b of p.leaders()) {
    const top = b.rows[0];
    const words = LEADER_WORDS[b.label];
    if (!top || !words) continue;
    const t = p.team(top.teamId);
    add(`lead-${b.code}`, `${b.label} leader`, t, `${top.playerName} leads the league with ${top.value.toLocaleString()} ${words}.`, t ? `/fanpulse/nfl/teams/${t.id}` : "/fanpulse", top.imageUrl);
  }

  // 5. Longest current winning run (from each team's last five results, newest first).
  let streak: { t: Team; n: number } | null = null;
  for (const t of teams) {
    const form = p.recentResults(t.id, 5);
    let n = 0;
    while (n < form.length && form[n].result === "W") n++;
    if (n >= 3 && (!streak || n > streak.n)) streak = { t, n };
  }
  if (streak) add("streak", "Winning run", streak.t, `The ${streak.t.name} have won their last ${streak.n} games.`, `/fanpulse/nfl/teams/${streak.t.id}`);

  // 6. Biggest win of the week.
  const blowout = thisWeek.filter((g) => g.status === "final" && g.score && g.score.home !== g.score.away)
    .sort((a, b) => Math.abs(b.score!.home - b.score!.away) - Math.abs(a.score!.home - a.score!.away))[0];
  if (blowout) {
    const homeWon = blowout.score!.home > blowout.score!.away;
    const w = p.team(homeWon ? blowout.homeTeamId : blowout.awayTeamId)!; const l = p.team(homeWon ? blowout.awayTeamId : blowout.homeTeamId)!;
    const hi = Math.max(blowout.score!.home, blowout.score!.away); const lo = Math.min(blowout.score!.home, blowout.score!.away);
    add("win", "Biggest win this week", w, `The ${w.name} beat the ${l.name} ${hi}-${lo}.`, matchupPath(blowout.id));
  }

  // One item per team first, so the callouts spread over the map; then fill up to the limit.
  const seen = new Set<string>();
  const first = out.filter((h) => (seen.has(h.team.id) ? false : (seen.add(h.team.id), true)));
  const rest = out.filter((h) => !first.includes(h));
  return [...first, ...rest].slice(0, max);
}
