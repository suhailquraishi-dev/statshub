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
export type Theme = "defense" | "turnovers" | "passing" | "ground" | "money_downs";

/** The football theme a stat code belongs to, if it has one. */
export function themeOf(code: string): Theme | undefined {
  if (/^(pts_allowed|yds_allowed|sacks|takeaways)/.test(code)) return "defense";
  if (code === "turnover_diff") return "turnovers";
  if (/^(pass_|passer_rating)/.test(code)) return "passing";
  if (code.startsWith("rush_")) return "ground";
  if (/^(third_down|red_zone)/.test(code)) return "money_downs";
  return undefined;
}

/** Most questions one theme gets in a week, so the list doesn't read as one question asked thirteen times. */
export const THEME_CAP = 2;
/** Same idea for "Can the X upset the Y?": past this many a week, the plain "Who wins" wording. */
export const UPSET_CAP = 3;

/**
 * From the matchup's real gaps (widest first), the first one whose theme this week has used fewer than
 * THEME_CAP times. None left: undefined, and the game gets the upset or winner question.
 */
export function pickGap<T extends { code: string }>(gaps: T[], used: Map<string, number>): T | undefined {
  return gaps.find((g) => { const t = themeOf(g.code); return t && (used.get(t) ?? 0) < THEME_CAP; });
}

export function questionFor(away: Team, home: Team, gapCode?: string): string {
  const big = Math.abs(winPct(home) - winPct(away)) >= 0.25;
  const theme = gapCode ? themeOf(gapCode) : undefined;
  if (!theme || big) return winnerQuestion(away, home);
  const pair = `the ${away.name} or the ${home.name}`;
  switch (theme) {
    case "defense": return `Which defense wins this matchup: ${pair}?`;
    case "turnovers": return `Who wins the turnover battle: ${pair}?`;
    case "passing": return `Whose passing game wins out: ${pair}?`;
    case "ground": return `Who controls the ground game: ${pair}?`;
    case "money_downs": return `Who comes through on the money downs: ${pair}?`;
  }
}

/** Theme of a question already posted, read back from its wording (for counting this week's themes). */
export function themeOfQuestion(q: string): Theme | "upset" | undefined {
  if (q.startsWith("Can the ") && q.includes(" upset ")) return "upset";
  if (q.startsWith("Which defense")) return "defense";
  if (q.startsWith("Who wins the turnover")) return "turnovers";
  if (q.startsWith("Whose passing")) return "passing";
  if (q.startsWith("Who controls the ground")) return "ground";
  if (q.startsWith("Who comes through")) return "money_downs";
  return undefined;
}

const rec = (t: Team) => `${t.record.w}-${t.record.l}${t.record.t ? `-${t.record.t}` : ""}`;

/** Two short factual sentences: records, then the widest real gap in the season numbers when there is one. */
export function winnerContext(away: Team, home: Team, gap?: { label: string; awayText: string; homeText: string }): string {
  const base = `The ${away.name} are ${rec(away)} and the ${home.name} are ${rec(home)} this season.`;
  return gap ? `${base} ${gap.label}: ${away.abbr} ${gap.awayText}, ${home.abbr} ${gap.homeText}.` : base;
}

export const signalIdFor = (gameId: string) => `winner-${gameId}`;

async function postFor(g: Game, p: StatsProvider, used: Map<string, number>): Promise<boolean> {
  const away = p.team(g.awayTeamId);
  const home = p.team(g.homeTeamId);
  if (!away || !home) return false;
  type Gap = { label: string; awayText: string; homeText: string; code: string };
  let gaps: Gap[] = [];
  try {
    const v = matchupView(g.id);
    gaps = (v ? keyNumbers(v.quick.season, 6) : []).map((r) => ({ label: r.metric.label, awayText: r.awayText, homeText: r.homeText, code: r.metric.code }));
  } catch { gaps = []; }
  // Context keeps the widest gap when the question is the plain winner one; a themed question cites its own stat.
  const themed = pickGap(gaps, used);
  const gap = themed ?? gaps[0];
  let question = questionFor(away, home, themed?.code);
  if (themeOfQuestion(question) === "upset" && (used.get("upset") ?? 0) >= UPSET_CAP) question = `Who wins: ${away.name} or ${home.name}?`;
  const t = themeOfQuestion(question);
  try {
    const d = await createDiscussion(STAFF_USER.id, {
      gameId: g.id,
      question,
      context: winnerContext(away, home, gap),
      options: [`${away.city} ${away.name}`, `${home.city} ${home.name}`],
      statCodes: gap ? [gap.code] : [],
      period: "season",
      source: "signal",
      signalId: signalIdFor(g.id),
    });
    await moderateDiscussion(STAFF_USER.id, d.id, "approve_discussion");
    if (t) used.set(t, (used.get(t) ?? 0) + 1);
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
    const games = openGames(p);
    // Count the themes this week's questions already use, so new ones spread across the others.
    const used = new Map<string, number>();
    const todo: Game[] = [];
    for (const g of games) {
      const d = await repo().discussionBySignal(signalIdFor(g.id)).catch(() => undefined);
      if (!d) { todo.push(g); continue; }
      const t = themeOfQuestion(d.question);
      if (t) used.set(t, (used.get(t) ?? 0) + 1);
    }
    for (const g of todo) {
      try { if (await postFor(g, p, used)) made++; } catch (e) { console.error("[auto-questions]", g.id, e instanceof Error ? e.message : e); }
    }
    return made;
  })();
  state.__fpAutoQ = { at: Date.now(), run };
  return run;
}
