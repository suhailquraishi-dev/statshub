import { getProvider } from "@/lib/data/provider";
import type { Game } from "@/lib/data/types";
import { FanPulseError, repo, requireUser } from "@/lib/store/store";
import type { Grade, ReportCard } from "@/lib/store/types";

/**
 * Report Card: after the final whistle, fans grade their team A–F on offense,
 * defense, coaching and overall. Open until 4 days after kickoff.
 */
export const CATEGORIES = ["offense", "defense", "coaching", "overall"] as const;
export type Category = (typeof CATEGORIES)[number];
export const LETTERS = ["F", "D", "C", "B", "A"] as const;
export const WINDOW_DAYS = 4;

export function letterFor(avg: number): string {
  if (avg >= 3.5) return "A";
  if (avg >= 2.5) return "B";
  if (avg >= 1.5) return "C";
  if (avg >= 0.5) return "D";
  return "F";
}

export function windowState(g: Game, now: Date): "not_final" | "open" | "closed" {
  if (g.status !== "final") return "not_final";
  return now.getTime() <= Date.parse(g.kickoff) + WINDOW_DAYS * 86_400_000 ? "open" : "closed";
}

const isGrade = (x: unknown): x is Grade => Number.isInteger(x) && (x as number) >= 0 && (x as number) <= 4;

export async function submitReportCard(
  userId: string | null, gameId: string, teamId: string, grades: Record<Category, unknown>, now = new Date(),
): Promise<ReportCardSummary> {
  const user = await requireUser(userId);
  const g = getProvider().game(gameId);
  if (!g || (teamId !== g.homeTeamId && teamId !== g.awayTeamId)) throw new FanPulseError("not_found", "That game or team isn't available.");
  const state = windowState(g, now);
  if (state === "not_final") throw new FanPulseError("invalid", "Report cards open when the game is final.");
  if (state === "closed") throw new FanPulseError("locked", `Report cards close ${WINDOW_DAYS} days after the game.`);
  for (const c of CATEGORIES) if (!isGrade(grades?.[c])) throw new FanPulseError("invalid", "Give a grade from A to F in every category.");
  await repo().upsertReportCard({
    gameId, teamId, userId: user.id, offense: grades.offense as Grade, defense: grades.defense as Grade,
    coaching: grades.coaching as Grade, overall: grades.overall as Grade, updatedAt: now.toISOString(),
  });
  return reportCardSummary(gameId, teamId, user.id, now);
}

export interface ReportCardSummary {
  gameId: string;
  teamId: string;
  count: number;
  state: "not_final" | "open" | "closed";
  categories: { key: Category; average: number | null; letter: string | null; counts: number[] }[];
  mine: Record<Category, Grade> | null;
}

export async function reportCardSummary(gameId: string, teamId: string, viewerId?: string | null, now = new Date()): Promise<ReportCardSummary> {
  const g = getProvider().game(gameId);
  if (!g) throw new FanPulseError("not_found", "Game not found.");
  const cards: ReportCard[] = await repo().reportCards(gameId, teamId);
  const mineCard = viewerId ? cards.find((c) => c.userId === viewerId) : undefined;
  return {
    gameId, teamId, count: cards.length, state: windowState(g, now),
    categories: CATEGORIES.map((key) => {
      const counts = [0, 0, 0, 0, 0];
      for (const c of cards) counts[c[key]]++;
      const avg = cards.length ? cards.reduce((a, c) => a + c[key], 0) / cards.length : null;
      return { key, average: avg === null ? null : Math.round(avg * 100) / 100, letter: avg === null ? null : letterFor(avg), counts };
    }),
    mine: mineCard ? { offense: mineCard.offense, defense: mineCard.defense, coaching: mineCard.coaching, overall: mineCard.overall } : null,
  };
}

/** A team's most recent final game, if any. */
export function lastFinalFor(teamId: string): Game | null {
  return getProvider().games()
    .filter((g) => g.status === "final" && (g.homeTeamId === teamId || g.awayTeamId === teamId))
    .sort((a, b) => b.kickoff.localeCompare(a.kickoff))[0] ?? null;
}

export function nextGameFor(teamId: string): Game | null {
  return getProvider().games()
    .filter((g) => g.status === "scheduled" && (g.homeTeamId === teamId || g.awayTeamId === teamId))
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff))[0] ?? null;
}
