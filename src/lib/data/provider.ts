import type {
  Article, Leaderboard, TeamResult, DataFreshness, Game, PastMeeting, Period, Player, PlayerStatLine, Team, TeamStatLine,
} from "./types";
import { demoProvider } from "./demo-provider";
import { ensureEsData, ensureEsGame, ensureEsTeams, esProvider } from "./es/provider";

/**
 * Provider adapter (PRD §9). UI code talks to this interface only.
 * STATS_PROVIDER=es uses the ES Stats API (src/lib/data/es); anything else uses
 * the demo provider (fictional teams, "Demo data" banner).
 */
export interface StatsProvider {
  readonly name: string;
  /** True when values are sample data, not real statistics. */
  readonly isDemo: boolean;
  freshness(): DataFreshness;
  teams(): Team[];
  team(id: string): Team | undefined;
  games(): Game[];
  game(id: string): Game | undefined;
  teamStats(teamId: string, season: number, period: Period): TeamStatLine;
  players(teamId: string): Player[];
  player(id: string): Player | undefined;
  playerStats(playerId: string, season: number, period: Period): PlayerStatLine;
  headToHead(teamA: string, teamB: string): PastMeeting[];
  relatedArticles(teamIds: string[]): Article[];
  /** League leaders (top 5) for a few headline stats; empty when unavailable. */
  leaders(): Leaderboard[];
  /** A team's latest finished games, newest first. */
  recentResults(teamId: string, n: number): TeamResult[];
  /** A team's next unplayed game this season. */
  nextGame(teamId: string): Game | undefined;
  /** One finished game's own numbers (GAME_METRICS codes) per side, or null when the box score is unavailable. */
  gameStats(gameId: string): { home: Record<string, number | null>; away: Record<string, number | null> } | null;
}

export function usingRealStats(): boolean {
  return process.env.STATS_PROVIDER === "es";
}

const g = globalThis as unknown as { __fpProvider?: StatsProvider };

export function getProvider(): StatsProvider {
  return g.__fpProvider ?? (usingRealStats() ? esProvider : demoProvider);
}

/** Tests only: swap the provider (e.g. to simulate finished games). Pass null to restore. */
export function setProviderForTests(p: StatsProvider | null) {
  g.__fpProvider = p ?? undefined;
}

/**
 * Call before reading stats on the server (pages, API routes). Real providers
 * load their snapshot here; `teams` also loads matchup extras (players, last
 * five games) for those team ids. The demo provider needs nothing.
 */
export async function ensureStats(opts: { teams?: string[]; gameId?: string } = {}): Promise<StatsProvider> {
  if (g.__fpProvider) return g.__fpProvider;
  if (!usingRealStats()) return demoProvider;
  await ensureEsData();
  const teams = [...(opts.teams ?? [])];
  if (opts.gameId) {
    const game = esProvider.game(opts.gameId);
    if (game) teams.push(game.homeTeamId, game.awayTeamId);
  }
  if (teams.length) await ensureEsTeams(teams);
  if (opts.gameId) await ensureEsGame(opts.gameId);
  return esProvider;
}
