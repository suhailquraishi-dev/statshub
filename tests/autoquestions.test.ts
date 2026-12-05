import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { demoProvider } from "@/lib/data/demo-provider";
import { setProviderForTests, type StatsProvider } from "@/lib/data/provider";
import type { Game, Team } from "@/lib/data/types";
import { listDiscussions, pollResults, resetDB } from "@/lib/store/store";
import { ensureWeekQuestions, openGames, pickGap, questionFor, signalIdFor, THEME_CAP, themeOfQuestion, UPSET_CAP, winnerContext, winnerQuestion } from "@/lib/server/autoquestions";

beforeEach(async () => { await resetDB(); setProviderForTests(null); });
afterEach(() => setProviderForTests(null));

const team = (name: string, w: number, l: number, t = 0): Team =>
  ({ id: name.toLowerCase(), providerId: "1", city: "City", name, abbr: name.slice(0, 3).toUpperCase(), colors: ["#000000", "#ffffff"], record: { w, l, t } });

/** The demo provider with its latest week moved one day into the future, so every game is still to play. */
function futureWeek(): StatsProvider {
  const all = demoProvider.games();
  const week = Math.max(...all.map((g) => g.week));
  const later = new Date(Date.now() + 24 * 3600_000).toISOString();
  const games: Game[] = all.map((g) => (g.week === week ? { ...g, status: "scheduled", score: undefined, kickoff: later } : g));
  return { ...demoProvider, games: () => games, game: (id) => games.find((g) => g.id === id) };
}

describe("auto 'who wins' questions", () => {
  it("frames an upset only when one record is clearly worse", () => {
    expect(winnerQuestion(team("Giants", 7, 3, 1), team("49ers", 10, 1))).toBe("Can the Giants upset the 49ers?");
    expect(winnerQuestion(team("Lions", 8, 3), team("Falcons", 3, 8))).toBe("Can the Falcons upset the Lions?");
    expect(winnerQuestion(team("Lions", 8, 3), team("Jaguars", 8, 3))).toBe("Who wins: Lions or Jaguars?");
  });

  it("asks about the widest real gap when the records are close, else the winner", () => {
    const a = team("Lions", 8, 3), h = team("Jaguars", 7, 4);
    expect(questionFor(a, h, "pts_allowed_pg")).toBe("Which defense wins this matchup: the Lions or the Jaguars?");
    expect(questionFor(a, h, "turnover_diff")).toBe("Who wins the turnover battle: the Lions or the Jaguars?");
    expect(questionFor(a, h, "rush_yds_pg")).toBe("Who controls the ground game: the Lions or the Jaguars?");
    expect(questionFor(a, h, "pts_pg")).toBe("Who wins: Lions or Jaguars?");
    expect(questionFor(a, h)).toBe("Who wins: Lions or Jaguars?");
    expect(questionFor(team("Giants", 3, 8), team("49ers", 10, 1), "pts_allowed_pg")).toBe("Can the Giants upset the 49ers?");
  });

  it("spreads themes: skips a theme already used THEME_CAP times this week, falls back to the winner question", () => {
    const gaps = [{ code: "turnover_diff" }, { code: "pts_pg" }, { code: "rush_yds_pg" }];
    expect(pickGap(gaps, new Map())?.code).toBe("turnover_diff");
    expect(pickGap(gaps, new Map([["turnovers", THEME_CAP]]))?.code).toBe("rush_yds_pg");
    expect(pickGap(gaps, new Map([["turnovers", THEME_CAP], ["ground", THEME_CAP]]))).toBeUndefined();
    expect(themeOfQuestion("Who wins the turnover battle: the A or the B?")).toBe("turnovers");
    expect(themeOfQuestion("Can the A upset the B?")).toBe("upset");
    expect(themeOfQuestion("Who wins: A or B?")).toBeUndefined();
  });

  it("states records and one real gap, nothing else", () => {
    const a = team("Giants", 7, 3, 1), h = team("49ers", 10, 1);
    expect(winnerContext(a, h)).toBe("The Giants are 7-3-1 and the 49ers are 10-1 this season.");
    expect(winnerContext(a, h, { label: "Points per game", awayText: "23.6", homeText: "30.5" }))
      .toBe("The Giants are 7-3-1 and the 49ers are 10-1 this season. Points per game: GIA 23.6, 49E 30.5.");
  });

  it("posts one published question per open game, once, with no votes", async () => {
    const p = futureWeek();
    setProviderForTests(p);
    const games = openGames(p);
    expect(games.length).toBeGreaterThan(0);
    const before = (await listDiscussions()).length;
    expect(await ensureWeekQuestions({ provider: p, force: true, includeDemo: true })).toBe(games.length);
    expect(await ensureWeekQuestions({ provider: p, force: true, includeDemo: true })).toBe(0);
    const auto = (await listDiscussions()).filter((d) => d.signalId?.startsWith("winner-"));
    expect(auto).toHaveLength(games.length);
    expect((await listDiscussions()).length).toBe(before + games.length);
    const counts = new Map<string, number>();
    for (const d of auto) { const t = themeOfQuestion(d.question); if (t) counts.set(t, (counts.get(t) ?? 0) + 1); }
    for (const [t, n] of counts) expect(n).toBeLessThanOrEqual(t === "upset" ? UPSET_CAP : THEME_CAP);
    for (const d of auto) {
      expect(d.status).toBe("published");
      expect(d.source).toBe("signal");
      expect(d.signalId).toBe(signalIdFor(d.gameId!));
      expect(d.poll.options).toHaveLength(2);
      expect((await pollResults(d.id)).total).toBe(0);
    }
  });

  it("stays off for the demo provider unless asked, and with AUTO_QUESTIONS=off", async () => {
    setProviderForTests(futureWeek());
    expect(await ensureWeekQuestions({ force: true })).toBe(0);
    process.env.AUTO_QUESTIONS = "off";
    try { expect(await ensureWeekQuestions({ force: true, includeDemo: true })).toBe(0); } finally { delete process.env.AUTO_QUESTIONS; }
  });
});
