import { getProvider, type StatsProvider } from "@/lib/data/provider";
import { formatValue, PERIOD_LABEL, TEAM_METRICS } from "@/lib/data/metrics";
import { audit, FanPulseError, repo, requireEditor, requireUser } from "@/lib/store/store";
import type { Puzzle, PuzzleRound } from "@/lib/store/types";
import { addDays, daysBetween, etDate } from "@/lib/time";

/**
 * The Daily Huddle: an original daily puzzle, "Higher or lower?". Five rounds,
 * each comparing one stat for two teams over the same period. Every number is
 * taken from the stats provider and frozen when the day's puzzle is created.
 */
export const ROUNDS = 5;
const FIRST_DAY = "2026-11-01"; // puzzle #1
const MIN_REL_GAP = 0.03; // skip near-ties

export function puzzleNumber(date: string) {
  return daysBetween(FIRST_DAY, date) + 1;
}

/** Small deterministic RNG (mulberry32) seeded from a string. */
function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generatePuzzle(provider: StatsProvider, date: string, salt = 0): Puzzle {
  const rand = rng(`${date}#${salt}`);
  const teams = provider.teams();
  const season = provider.games()[0]?.season ?? 2026;
  const metrics = [...TEAM_METRICS];
  for (let i = metrics.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [metrics[i], metrics[j]] = [metrics[j], metrics[i]];
  }
  const rounds: PuzzleRound[] = [];
  const usedPairs = new Set<string>();
  // Cycle through shuffled metrics so a day uses at least 3 different stats.
  for (let attempt = 0; rounds.length < ROUNDS && attempt < 400; attempt++) {
    // One new stat per round (so 5 different stats); if a stat has no clear pair, move to the next one.
    const m = metrics[(rounds.length + Math.floor(attempt / 25)) % metrics.length];
    const period = rand() < 0.75 ? "season" : "last5";
    const i = Math.floor(rand() * teams.length);
    let j = Math.floor(rand() * teams.length);
    if (j === i) j = (j + 1) % teams.length;
    const [ta, tb] = [teams[i], teams[j]];
    const key = [m.code, period, ...[ta.id, tb.id].sort()].join(":");
    if (usedPairs.has(key)) continue;
    const va = provider.teamStats(ta.id, season, period).values[m.code];
    const vb = provider.teamStats(tb.id, season, period).values[m.code];
    if (va == null || vb == null) continue;
    const rel = Math.abs(va - vb) / Math.max(Math.abs((va + vb) / 2), 1);
    if (rel < MIN_REL_GAP || va === vb) continue;
    usedPairs.add(key);
    rounds.push({
      metricCode: m.code, metricLabel: m.label, meaning: m.meaning, period, periodLabel: PERIOD_LABEL[period],
      a: { teamId: ta.id, label: `${ta.city} ${ta.name}`, value: va, text: formatValue(m, va) },
      b: { teamId: tb.id, label: `${tb.city} ${tb.name}`, value: vb, text: formatValue(m, vb) },
      answer: va > vb ? "a" : "b",
    });
  }
  if (rounds.length < ROUNDS) throw new Error("Not enough distinct stats to build today's puzzle.");
  return { date, number: puzzleNumber(date), rounds, ingestedAt: provider.freshness().ingestedAt, regenerated: salt };
}

/** Today's (or an earlier day's) puzzle. Future days stay hidden from readers. */
export async function getPuzzle(date: string, now = new Date()): Promise<Puzzle> {
  const today = etDate(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || date < FIRST_DAY) throw new FanPulseError("not_found", "There's no puzzle for that day.");
  const existing = await repo().puzzleByDate(date);
  if (existing) return existing;
  return repo().insertPuzzle(generatePuzzle(getProvider(), date));
}

/** What readers see before answering: no values, no answers. */
export function publicRounds(p: Puzzle) {
  return p.rounds.map((r) => ({
    metricLabel: r.metricLabel, periodLabel: r.periodLabel, meaning: r.meaning,
    a: { teamId: r.a.teamId, label: r.a.label }, b: { teamId: r.b.teamId, label: r.b.label },
  }));
}

/** Reveal one round after the reader answers it (no score is recorded here). */
export async function checkRound(date: string, round: number, pick: "a" | "b", now = new Date()) {
  const p = await getPuzzle(date, now);
  const r = p.rounds[round];
  if (!r || (pick !== "a" && pick !== "b")) throw new FanPulseError("invalid", "Pick one of the two.");
  return { correct: pick === r.answer, answer: r.answer, a: r.a, b: r.b, meaning: r.meaning };
}

export function scoreAnswers(p: Puzzle, answers: unknown): { score: number; answers: ("a" | "b")[] } {
  if (!Array.isArray(answers) || answers.length !== p.rounds.length || !answers.every((x) => x === "a" || x === "b")) {
    throw new FanPulseError("invalid", `Answer all ${p.rounds.length} rounds.`);
  }
  const a = answers as ("a" | "b")[];
  return { score: a.reduce((n, x, i) => n + (x === p.rounds[i].answer ? 1 : 0), 0), answers: a };
}

export interface PuzzleStats {
  played: number;
  average: number;
  currentStreak: number;
  bestStreak: number;
  today: { played: boolean; score: number | null };
}

/** Streak = consecutive Eastern days with a completed puzzle, ending today or yesterday. */
export function streaks(dates: string[], today: string): { current: number; best: number } {
  const set = new Set(dates);
  const sorted = [...set].sort();
  let best = 0, run = 0, prev = "";
  for (const d of sorted) {
    run = prev && daysBetween(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  let current = 0;
  let cursor = set.has(today) ? today : addDays(today, -1);
  while (set.has(cursor)) { current++; cursor = addDays(cursor, -1); }
  return { current, best };
}

export async function puzzleStats(userId: string, now = new Date()): Promise<PuzzleStats> {
  const plays = await repo().playsForUser(userId);
  const today = etDate(now);
  const s = streaks(plays.map((p) => p.date), today);
  const t = plays.find((p) => p.date === today);
  return {
    played: plays.length,
    average: plays.length ? Math.round((plays.reduce((a, p) => a + p.score, 0) / plays.length) * 10) / 10 : 0,
    currentStreak: s.current, bestStreak: s.best,
    today: { played: !!t, score: t?.score ?? null },
  };
}

/** Records the first completed play of the day; the server computes the score. */
export async function submitPlay(userId: string | null, date: string, answers: unknown, now = new Date()) {
  const user = await requireUser(userId);
  const p = await getPuzzle(date, now);
  const { score, answers: a } = scoreAnswers(p, answers);
  const created = await repo().insertPlay({ userId: user.id, date, score, answers: a, completedAt: now.toISOString() });
  const plays = await repo().playsForUser(user.id);
  const counted = plays.find((x) => x.date === date)!;
  return { score: counted.score, counted: created, stats: await puzzleStats(user.id, now) };
}

export function shareText(p: Pick<Puzzle, "number" | "rounds">, score: number, streak: number) {
  return `FanPulse Daily Huddle #${p.number} · ${score} of ${p.rounds.length}${streak > 1 ? ` · ${streak}-day streak` : ""}`;
}

/** Editors: see the next puzzles before they open, and swap one if a round reads badly. */
export async function editorPreview(editorId: string, now = new Date()) {
  await requireEditor(editorId);
  const today = etDate(now);
  const tomorrow = addDays(today, 1);
  const t = await getPuzzle(today, now);
  const next = (await repo().puzzleByDate(tomorrow)) ?? (await repo().insertPuzzle(generatePuzzle(getProvider(), tomorrow)));
  return [t, next];
}

export async function regeneratePuzzle(editorId: string, date: string, now = new Date()): Promise<Puzzle> {
  const ed = await requireEditor(editorId);
  if (date <= etDate(now)) throw new FanPulseError("invalid", "Only a future puzzle can be changed; today's may already have been played.");
  const prev = await repo().puzzleByDate(date);
  const p = generatePuzzle(getProvider(), date, (prev?.regenerated ?? 0) + 1);
  await repo().replacePuzzle(p);
  await audit(ed.id, "regenerate_puzzle", date);
  return p;
}
