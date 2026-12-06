import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { demoProvider } from "@/lib/data/demo-provider";
import { setProviderForTests, type StatsProvider } from "@/lib/data/provider";
import type { Game } from "@/lib/data/types";
import { FanPulseError, resetDB, setDigestOptIn, setFavoriteTeam, signIn, toggleFollow, addComment, repo } from "@/lib/store/store";
import { clearLocalRateLimits } from "@/lib/store/ratelimit";
import { checkRound, generatePuzzle, getPuzzle, puzzleStats, publicRounds, regeneratePuzzle, scoreAnswers, shareText, streaks, submitPlay } from "@/lib/puzzle";
import { createLeague, currentWeek, isValidCode, joinLeague, leagueDetail, leaveLeague, myLeagues, myWeek, slateFor, standings, submitPicks } from "@/lib/pickem";
import { letterFor, reportCardSummary, submitReportCard } from "@/lib/reportcard";
import { buildDigest, outboxForEditors, sendDigests, sendPickemReminders, unsubscribe, unsubscribeToken } from "@/lib/digest";
import { addDays, etDate } from "@/lib/time";

beforeEach(async () => { await resetDB(); clearLocalRateLimits(0); setProviderForTests(null); });
afterEach(() => setProviderForTests(null));

const code = async (fn: () => Promise<unknown>) => {
  try { await fn(); } catch (e) { return (e as FanPulseError).code; }
  return "ok";
};

/** The demo provider with some games' status/score overridden. */
function withGames(patch: (g: Game) => Game): StatsProvider {
  const games = demoProvider.games().map((g) => patch({ ...g }));
  return { ...demoProvider, games: () => games, game: (id) => games.find((g) => g.id === id) };
}

describe("Daily Huddle puzzle", () => {
  const today = etDate();

  it("is deterministic per day and every value equals the provider's", () => {
    const a = generatePuzzle(demoProvider, "2026-12-02");
    const b = generatePuzzle(demoProvider, "2026-12-02");
    expect(a).toEqual(b);
    expect(generatePuzzle(demoProvider, "2026-12-03").rounds).not.toEqual(a.rounds);
    expect(a.rounds).toHaveLength(5);
    expect(new Set(a.rounds.map((r) => r.metricCode)).size).toBeGreaterThanOrEqual(3);
    for (const r of a.rounds) {
      const va = demoProvider.teamStats(r.a.teamId, 2026, r.period).values[r.metricCode];
      const vb = demoProvider.teamStats(r.b.teamId, 2026, r.period).values[r.metricCode];
      expect(r.a.value).toBe(va);
      expect(r.b.value).toBe(vb);
      expect(r.answer).toBe(va! > vb! ? "a" : "b");
      expect(Math.abs(va! - vb!) / Math.max(Math.abs((va! + vb!) / 2), 1)).toBeGreaterThanOrEqual(0.03);
    }
  });

  it("hides values until answered and never shows future puzzles", async () => {
    const p = await getPuzzle(today);
    expect(JSON.stringify(publicRounds(p))).not.toMatch(/"value"|"answer"/);
    const r = await checkRound(today, 0, p.rounds[0].answer);
    expect(r.correct).toBe(true);
    expect(await code(() => getPuzzle(addDays(today, 1)))).toBe("not_found");
  });

  it("scores on the server, counts the first play only, and tracks streaks", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const p = await getPuzzle(today);
    const perfect = p.rounds.map((r) => r.answer);
    const wrong = perfect.map((x) => (x === "a" ? "b" : "a"));
    let res = await submitPlay(u.id, today, wrong);
    expect(res.score).toBe(0);
    expect(res.counted).toBe(true);
    res = await submitPlay(u.id, today, perfect); // replay does not count
    expect(res.score).toBe(0);
    expect(res.counted).toBe(false);
    expect(res.stats.currentStreak).toBe(1);
    expect(await code(() => submitPlay(u.id, today, ["a"]))).toBe("invalid");
    expect(await code(() => submitPlay(null, today, perfect))).toBe("unauthorized");
    expect(scoreAnswers(p, perfect).score).toBe(5);
    expect(shareText(p, 4, 6)).toBe(`FanPulse Daily Huddle #${p.number} | 4 of 5 | 6-day streak`);
  });

  it("streak math handles today, yesterday and gaps", () => {
    expect(streaks(["2026-12-01", "2026-12-02"], "2026-12-02")).toEqual({ current: 2, best: 2 });
    expect(streaks(["2026-11-30", "2026-12-01"], "2026-12-02")).toEqual({ current: 2, best: 2 }); // yesterday still counts
    expect(streaks(["2026-11-28", "2026-11-29", "2026-11-30", "2026-12-02"], "2026-12-02")).toEqual({ current: 1, best: 3 });
    expect(streaks(["2026-11-25"], "2026-12-02").current).toBe(0);
  });

  it("editors can regenerate only future puzzles", async () => {
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    expect(await code(() => regeneratePuzzle(ed.id, today))).toBe("invalid");
    const next = await regeneratePuzzle(ed.id, addDays(today, 1));
    expect(next.regenerated).toBe(1);
    const fan = await signIn("fan@example.com", "Pat");
    expect(await code(() => regeneratePuzzle(fan.id, addDays(today, 1)))).toBe("forbidden");
  });

  it("stats summarise plays", async () => {
    const u = await signIn("fan@example.com", "Pat");
    expect((await puzzleStats(u.id)).played).toBe(0);
  });
});

describe("Sunday Six pick'em", () => {
  it("builds a six-game slate for the current week", () => {
    const wk = currentWeek();
    expect(wk.key).toBe("2026-w12");
    expect(slateFor(wk.key)).toHaveLength(6);
  });

  it("saves picks and the tiebreaker, and refuses picks after kickoff", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const slate = slateFor(currentWeek().key);
    const before = new Date(Date.parse(slate[0].kickoff) - 3600_000);
    const w = await submitPicks(u.id, { picks: { [slate[0].id]: slate[0].homeTeamId, [slate[1].id]: slate[1].awayTeamId }, tiebreak: 44 }, before);
    expect(w.picked).toBe(2);
    expect(w.tiebreak.total).toBe(44);
    expect(await code(() => submitPicks(u.id, { picks: { [slate[0].id]: "nope" } }, before))).toBe("invalid");
    const after = new Date(Date.parse(slate[0].kickoff) + 60_000);
    expect(await code(() => submitPicks(u.id, { picks: { [slate[0].id]: slate[0].awayTeamId } }, after))).toBe("locked");
    expect((await myWeek(u.id, after)).games[0].myPick).toBe(slate[0].homeTeamId); // unchanged
    expect(await code(() => submitPicks(null, { picks: {} }))).toBe("unauthorized");
  });

  it("scores final games and breaks ties by the tiebreaker", async () => {
    const a = await signIn("a@example.com", "Ann");
    const b = await signIn("b@example.com", "Bob");
    const slate = slateFor("2026-w12");
    const early = new Date(Date.parse(slate[0].kickoff) - 3600_000);
    // Both pick every home team; Ann's tiebreak is closer.
    const picks = Object.fromEntries(slate.map((g) => [g.id, g.homeTeamId]));
    await submitPicks(a.id, { picks, tiebreak: 40 }, early);
    await submitPicks(b.id, { picks, tiebreak: 10 }, early);
    // Home teams win every game; last game totals 41.
    const lastId = slate[slate.length - 1].id;
    setProviderForTests(withGames((g) => (g.week === 12 ? { ...g, status: "final", score: g.id === lastId ? { home: 24, away: 17 } : { home: 21, away: 14 } } : g)));
    const week = await standings({ weekKey: "2026-w12" });
    expect(week.map((r) => [r.name, r.points, r.tiebreakError, r.rank])).toEqual([["Ann", 6, 1, 1], ["Bob", 6, 31, 2]]);
    const mine = await myWeek(a.id);
    expect(mine.points).toBe(6);
    expect(mine.tiebreak.actual).toBe(41);
  });

  it("leagues: create, join by code, standings, leave", async () => {
    const owner = await signIn("owner@example.com", "Grandpa Joe");
    const kid = await signIn("kid@example.com", "Sam");
    const l = await createLeague(owner.id, "The Joe Family");
    expect(isValidCode(l.code)).toBe(true);
    expect(await code(() => joinLeague(kid.id, "ZZZZZ"))).toBe("invalid");
    expect(await code(() => joinLeague(kid.id, "ZZZZZZ"))).toBe("not_found");
    await joinLeague(kid.id, l.code.toLowerCase().split("").join(" ")); // forgiving input
    const d = await leagueDetail(l.code, kid.id);
    expect(d.isMember).toBe(true);
    expect(d.memberCount).toBe(2);
    expect(d.week.map((r) => r.name).sort()).toEqual(["Grandpa Joe", "Sam"]);
    expect((await myLeagues(kid.id)).map((x) => x.league.name)).toEqual(["The Joe Family"]);
    await leaveLeague(kid.id, l.id);
    expect((await leagueDetail(l.code, kid.id)).isMember).toBe(false);
    expect(await code(() => createLeague(owner.id, "x"))).toBe("invalid");
  });

  it("league codes are unique", async () => {
    const u = await signIn("u@example.com", "Una");
    const codes = new Set<string>();
    for (let i = 0; i < 10; i++) codes.add((await createLeague(u.id, `League ${i}`)).code);
    expect(codes.size).toBe(10);
    expect(await code(() => createLeague(u.id, "Eleventh league"))).toBe("invalid"); // limit 10
  });
});

describe("Report Card", () => {
  const final = demoProvider.game("2026-w11-rvh-mfb")!;
  const during = new Date(Date.parse(final.kickoff) + 86_400_000);
  const grades = { offense: 4, defense: 3, coaching: 2, overall: 3 };

  it("opens at final, closes after 4 days, one card per fan", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const v = await signIn("fan2@example.com", "Val");
    let s = await submitReportCard(u.id, final.id, "mfb", grades, during);
    s = await submitReportCard(u.id, final.id, "mfb", { ...grades, overall: 4 }, during); // re-grade replaces
    expect(s.count).toBe(1);
    expect(s.mine?.overall).toBe(4);
    s = await submitReportCard(v.id, final.id, "mfb", { offense: 0, defense: 0, coaching: 0, overall: 1 }, during);
    const overall = s.categories.find((c) => c.key === "overall")!;
    expect(overall.average).toBe(2.5);
    expect(overall.letter).toBe("B");
    expect(overall.counts).toEqual([0, 1, 0, 0, 1]);
    const late = new Date(Date.parse(final.kickoff) + 5 * 86_400_000);
    expect(await code(() => submitReportCard(u.id, final.id, "mfb", grades, late))).toBe("locked");
    expect(await code(() => submitReportCard(u.id, "2026-w12-hcm-rvh", "hcm", grades, during))).toBe("invalid");
    expect(await code(() => submitReportCard(u.id, final.id, "hcm", grades, during))).toBe("not_found");
    expect(await code(() => submitReportCard(u.id, final.id, "mfb", { ...grades, coaching: 7 }, during))).toBe("invalid");
    expect((await reportCardSummary(final.id, "rvh", null, during)).count).toBe(0);
  });

  it("letters", () => {
    expect([3.5, 2.5, 1.5, 0.5, 0.4].map(letterFor)).toEqual(["A", "B", "C", "D", "F"]);
  });
});

describe("favourite team and digests", () => {
  it("sets a favourite team and builds a digest with team, picks and streak", async () => {
    const u = await signIn("fan@example.com", "Pat");
    expect(await code(() => setFavoriteTeam(u.id, "nope"))).toBe("invalid");
    await setFavoriteTeam(u.id, "mfb");
    const d1 = await buildDigest((await repo().userById(u.id))!);
    expect(d1.subject).toContain("Bison");
    expect(d1.text).toContain("Mesa Flats Bison".toUpperCase());
    expect(d1.text).toContain("Won 24–20 vs the Hawks");
    expect(d1.text).toContain("Sunday Six".toUpperCase());
    expect(d1.text).toContain("Unsubscribe:");
    expect(d1.html).toContain("Unsubscribe");
    expect(d1.html).not.toContain("<script");
  });

  it("only opted-in readers get one digest per week; unsubscribe works and rejects tampering", async () => {
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    const yes = await signIn("yes@example.com", "Yes Reader");
    await signIn("no@example.com", "No Reader");
    await setDigestOptIn(yes.id, true);
    // follow activity shows up
    await toggleFollow(yes.id, "d101");
    const other = await signIn("other@example.com", "Other");
    await addComment(other.id, { discussionId: "d101", body: "A new reply for the digest." });
    expect(await sendDigests()).toEqual({ queued: 1, skipped: 0 });
    expect(await sendDigests()).toEqual({ queued: 0, skipped: 1 }); // idempotent
    const out = await repo().listOutbox(10);
    expect(out[0].text).toContain("1 new reply");
    const list = await outboxForEditors(ed.id);
    expect(list[0].to).toBe("Yes Reader");
    expect(JSON.stringify(list)).not.toContain("@");
    expect(await unsubscribe(unsubscribeToken(yes.id).replace(/.$/, "x"))).toBe(false);
    expect(await unsubscribe(unsubscribeToken(yes.id))).toBe(true);
    expect((await repo().userById(yes.id))!.digestOptIn).toBe(false);
  });

  it("reminds only readers with open unpicked games", async () => {
    const u = await signIn("r@example.com", "Rita");
    await setDigestOptIn(u.id, true);
    const slate = slateFor(currentWeek().key);
    const early = new Date(Date.parse(slate[0].kickoff) - 86_400_000);
    expect((await sendPickemReminders(early)).queued).toBe(1);
    expect((await sendPickemReminders(early)).queued).toBe(0);
  });
});
