import { getProvider, type StatsProvider } from "@/lib/data/provider";
import type { Game, Team } from "@/lib/data/types";
import { createDiscussion, FanPulseError, moderateDiscussion, repo } from "@/lib/store/store";
import { STAFF_USER } from "@/lib/store/seed";
import { keyNumbers } from "@/lib/stats/compare";
import { matchupView } from "./view";

/**
 * One neutral "who wins" question for every game still to play this week, so the home page always has a
 * real question to vote on (Suhail's call, 5 Dec 2026: replaces "editors only" for this one kind of question).
 *
 * - Written by software from the schedule and the provider's numbers, posted as a stat-signal question
 *   (`source: "signal"`, signal id `winner-<gameId>`), so it is labelled like other software-written questions
 *   and is created once per game, even across server instances.
 * - Starts with no votes and no comments. Nothing is seeded. Editors can still post, feature, lock or archive.
 * - Real data only (the demo provider has its own starter questions); `AUTO_QUESTIONS=off` turns it off.
 */

const winPct = (t: Team) => (t.record.w + t.record.t / 2) / Math.max(1, t.record.w + t.record.l + t.record.t);

/** "Can the Giants upset the 49ers?" when one record is clearly worse, otherwise "Who wins: Lions or Falcons?". */
export function winnerQuestion(away: Team, home: Team): string {
  const gap = winPct(home) - winPct(away);
  if (Math.abs(gap) >= 0.15) {
    const [dog, fav] = gap > 0 ? [away, home] : [home, away];
    return `Can the ${dog.name} upset the ${fav.name}?`;
  }
  return `Who wins: ${away.name} or ${home.name}?`;
}

/**
 * Some variety (simplify brief, Dec 2026): when the widest real gap between the two teams is a clear football
 * theme, ask about that theme; otherwise the upset or winner question. The answer is always one of the two teams,
 * and the theme comes only from the provider's numbers, never an invented storyline.
 */
export function questionFor(away: Team, home: Team, gapCode?: string): string {
  const big = Math.abs(winPct(home) - winPct(away)) >= 0.25;
  if (!gapCode || big) return winnerQuestion(away, home);
  const pair = `the ${away.name} or the ${home.name}`;
  if (/^(pts_allowed|yds_allowed|sacks|takeaways)/.test(gapCode)) return `Which defense wins this matchup: ${pair}?`;
  if (gapCode === "turnover_diff") return `Who wins the turnover battle: ${pair}?`;
  if (/^(pass_|passer_rating)/.test(gapCode)) return `Whose passing game wins out: ${pair}?`;
  if (gapCode.startsWith("rush_")) return `Who controls the ground game: ${pair}?`;
  if (/^(third_down|red_zone)/.test(gapCode)) return `Who comes through on the money downs: ${pair}?`;
  return winnerQuestion(away, home);
}

const rec = (t: Team) => `${t.record.w}-${t.record.l}${t.record.t ? `-${t.record.t}` : ""}`;

/** Two short factual sentences: records, then the widest real gap in the season numbers when there is one. */
export function winnerContext(away: Team, home: Team, gap?: { label: string; awayText: string; homeText: string }): string {
  const base = `The ${away.name} are ${rec(away)} and the ${home.name} are ${rec(home)} this season.`;
  return gap ? `${base} ${gap.label}: ${away.abbr} ${gap.awayText}, ${home.abbr} ${gap.homeText}.` : base;
}

export const signalIdFor = (gameId: string) => `winner-${gameId}`;

async function postFor(g: Game, p: StatsProvider): Promise<boolean> {
  if (await repo().discussionBySignal(signalIdFor(g.id))) return false;
  const away = p.team(g.awayTeamId);
  const home = p.team(g.homeTeamId);
  if (!away || !home) return false;
  let gap: { label: string; awayText: string; homeText: string; code: string } | undefined;
  try {
    const v = matchupView(g.id);
    const top = v ? keyNumbers(v.quick.season, 1)[0] : undefined;
    if (top) gap = { label: top.metric.label, awayText: top.awayText, homeText: top.homeText, code: top.metric.code };
  } catch { gap = undefined; }
  try {
    const d = await createDiscussion(STAFF_USER.id, {
      gameId: g.id,
      question: questionFor(away, home, gap?.code),
      context: winnerContext(away, home, gap),
      options: [`${away.city} ${away.name}`, `${home.city} ${home.name}`],
      statCodes: gap ? [gap.code] : [],
      period: "season",
      source: "signal",
      signalId: signalIdFor(g.id),
    });
    await moderateDiscussion(STAFF_USER.id, d.id, "approve_discussion");
    return true;
  } catch (e) {
    if (e instanceof FanPulseError && e.code === "invalid") return false; // already there (race or same question)
    throw e;
  }
}

/** Games this week that have not kicked off. */
export function openGames(p: StatsProvider, now = Date.now()): Game[] {
  const games = p.games();
  const week = Math.max(0, ...games.map((g) => g.week));
  return games.filter((g) => g.week === week && g.status === "scheduled" && Date.parse(g.kickoff) > now);
}

const state = globalThis as unknown as { __fpAutoQ?: { at: number; run: Promise<number> } };
const EVERY_MS = 10 * 60_000;

/**
 * Make sure each open game this week has its question. Cheap to call on every home render: runs at most
 * every 10 minutes per server instance, and never throws (the page still renders without new questions).
 */
export async function ensureWeekQuestions(opts: { provider?: StatsProvider; force?: boolean; includeDemo?: boolean } = {}): Promise<number> {
  const p = opts.provider ?? getProvider();
  if (process.env.AUTO_QUESTIONS === "off") return 0;
  if (p.isDemo && !opts.includeDemo) return 0;
  const cur = state.__fpAutoQ;
  if (!opts.force && cur && Date.now() - cur.at < EVERY_MS) return cur.run;
  const run = (async () => {
    let made = 0;
    for (const g of openGames(p)) {
      try { if (await postFor(g, p)) made++; } catch (e) { console.error("[auto-questions]", g.id, e instanceof Error ? e.message : e); }
    }
    return made;
  })();
  state.__fpAutoQ = { at: Date.now(), run };
  return run;
}
