import { randomInt } from "node:crypto";
import { getProvider, type StatsProvider } from "@/lib/data/provider";
import type { Game, Team } from "@/lib/data/types";
import { audit, FanPulseError, newId, repo, requireUser } from "@/lib/store/store";
import type { League, PickemPick } from "@/lib/store/types";

/**
 * Sunday Six: free weekly pick'em. Pick the winner of each game on the slate,
 * plus a total-points tiebreaker. Picks lock at kickoff. No odds, no spreads,
 * no prizes (gambling is a PRD non-goal).
 */
export const SLATE_SIZE = 6;
export const MAX_LEAGUES_PER_USER = 10;
export const MAX_LEAGUE_MEMBERS = 200;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no I, O, 0, 1 (easy to read aloud)

export const weekKeyOf = (g: Pick<Game, "season" | "week">) => `${g.season}-w${g.week}`;

/** The week to pick: the earliest week that still has games to play, else the latest week. */
export function currentWeek(provider: StatsProvider = getProvider()): { season: number; week: number; key: string } {
  const games = provider.games();
  const open = games.filter((g) => g.status === "scheduled");
  const pool = open.length ? open : games;
  const pick = pool.reduce((a, g) => (open.length ? (g.week < a.week ? g : a) : (g.week > a.week ? g : a)), pool[0]);
  return { season: pick.season, week: pick.week, key: weekKeyOf(pick) };
}

export function slateFor(weekKey: string, provider: StatsProvider = getProvider()): Game[] {
  return provider.games()
    .filter((g) => weekKeyOf(g) === weekKey && g.status !== "postponed")
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff) || a.id.localeCompare(b.id))
    .slice(0, SLATE_SIZE);
}

export function isLocked(g: Game, now: Date): boolean {
  return g.status !== "scheduled" || now.getTime() >= Date.parse(g.kickoff);
}

/** Winner team id, "tie", or null if the game isn't final. */
export function resultOf(g: Game): string | "tie" | null {
  if (g.status !== "final" || !g.score) return null;
  if (g.score.home === g.score.away) return "tie";
  return g.score.home > g.score.away ? g.homeTeamId : g.awayTeamId;
}

export interface SlateGame {
  game: Game;
  home: Team;
  away: Team;
  locked: boolean;
  myPick: string | null;
  result: string | "tie" | null;
  correct: boolean | null;
}

export interface MyWeek {
  weekKey: string;
  week: number;
  games: SlateGame[];
  tiebreak: { gameId: string; total: number | null; locked: boolean; actual: number | null };
  points: number;
  picked: number;
  nextLock: string | null;
}

export async function myWeek(userId: string | null, now = new Date(), weekKey?: string): Promise<MyWeek> {
  const p = getProvider();
  const wk = weekKey ?? currentWeek(p).key;
  const games = slateFor(wk, p);
  const picks = userId ? (await repo().picksForUser(userId)).filter((x) => x.weekKey === wk) : [];
  const tb = userId ? (await repo().tiebreaksForWeek(wk)).find((t) => t.userId === userId) : undefined;
  const rows: SlateGame[] = games.map((g) => {
    const myPick = picks.find((x) => x.gameId === g.id)?.teamId ?? null;
    const result = resultOf(g);
    return {
      game: g, home: p.team(g.homeTeamId)!, away: p.team(g.awayTeamId)!, locked: isLocked(g, now), myPick, result,
      correct: result === null || myPick === null ? null : result !== "tie" && myPick === result,
    };
  });
  const last = games[games.length - 1];
  const open = rows.filter((r) => !r.locked).map((r) => r.game.kickoff).sort();
  return {
    weekKey: wk,
    week: games[0]?.week ?? 0,
    games: rows,
    tiebreak: {
      gameId: last?.id ?? "",
      total: tb?.total ?? null,
      locked: last ? isLocked(last, now) : true,
      actual: last?.status === "final" && last.score ? last.score.home + last.score.away : null,
    },
    points: rows.filter((r) => r.correct).length,
    picked: rows.filter((r) => r.myPick).length,
    nextLock: open[0] ?? null,
  };
}

export async function submitPicks(
  userId: string | null,
  input: { picks?: Record<string, string>; tiebreak?: number | null },
  now = new Date(),
): Promise<MyWeek> {
  const user = await requireUser(userId);
  const p = getProvider();
  const wk = currentWeek(p).key;
  const games = slateFor(wk, p);
  const picks = input.picks ?? {};
  const locked: string[] = [];
  for (const [gameId, teamId] of Object.entries(picks)) {
    const g = games.find((x) => x.id === gameId);
    if (!g) throw new FanPulseError("invalid", "That game isn't on this week's slate.");
    if (teamId !== g.homeTeamId && teamId !== g.awayTeamId) throw new FanPulseError("invalid", "Pick one of the two teams.");
    if (isLocked(g, now)) { locked.push(`${p.team(g.awayTeamId)!.name} at ${p.team(g.homeTeamId)!.name}`); continue; }
    const t = now.toISOString();
    await repo().upsertPick({ userId: user.id, gameId, weekKey: wk, teamId, createdAt: t, updatedAt: t });
  }
  if (input.tiebreak !== undefined && input.tiebreak !== null) {
    const total = Number(input.tiebreak);
    if (!Number.isInteger(total) || total < 0 || total > 200) throw new FanPulseError("invalid", "Enter the total points as a whole number from 0 to 200.");
    const last = games[games.length - 1];
    if (last && isLocked(last, now)) locked.push("the tiebreaker");
    else await repo().upsertTiebreak({ userId: user.id, weekKey: wk, total, updatedAt: now.toISOString() });
  }
  if (locked.length) throw new FanPulseError("locked", `Picks are locked once a game starts: ${locked.join(", ")}. Your other picks were saved.`);
  return myWeek(user.id, now, wk);
}

export interface StandingRow {
  userId: string;
  name: string;
  points: number;
  picks: number;
  tiebreakError: number | null;
  rank: number;
}

/** Standings for one week (with tiebreaker) or the season so far, optionally limited to a league. */
export async function standings(opts: { weekKey?: string; userIds?: string[] } = {}): Promise<StandingRow[]> {
  const p = getProvider();
  const games = new Map(p.games().map((g) => [g.id, g]));
  const all: PickemPick[] = opts.weekKey ? await repo().picksForWeek(opts.weekKey) : await repo().allPicks();
  const allowed = opts.userIds ? new Set(opts.userIds) : null;
  const by = new Map<string, { points: number; picks: number; first: string }>();
  for (const pk of all) {
    if (allowed && !allowed.has(pk.userId)) continue;
    const row = by.get(pk.userId) ?? { points: 0, picks: 0, first: pk.createdAt };
    row.picks++;
    if (pk.createdAt < row.first) row.first = pk.createdAt;
    const g = games.get(pk.gameId);
    const res = g ? resultOf(g) : null;
    if (res && res !== "tie" && res === pk.teamId) row.points++;
    by.set(pk.userId, row);
  }
  // League members with no picks yet still appear (with zero).
  if (opts.userIds) for (const id of opts.userIds) if (!by.has(id)) by.set(id, { points: 0, picks: 0, first: "9999" });
  let tbErr = new Map<string, number>();
  if (opts.weekKey) {
    const slate = slateFor(opts.weekKey, p);
    const last = slate[slate.length - 1];
    if (last?.status === "final" && last.score) {
      const actual = last.score.home + last.score.away;
      tbErr = new Map((await repo().tiebreaksForWeek(opts.weekKey)).map((t) => [t.userId, Math.abs(t.total - actual)]));
    }
  }
  const rows = await Promise.all([...by.entries()].map(async ([userId, r]) => ({
    userId, name: (await repo().userById(userId))?.displayName ?? "Former member", points: r.points, picks: r.picks,
    tiebreakError: tbErr.has(userId) ? tbErr.get(userId)! : null, first: r.first,
  })));
  rows.sort((a, b) => b.points - a.points
    || (a.tiebreakError ?? Infinity) - (b.tiebreakError ?? Infinity)
    || a.first.localeCompare(b.first));
  let rank = 0;
  return rows.map((r, i) => {
    const prev = rows[i - 1];
    if (!prev || prev.points !== r.points || prev.tiebreakError !== r.tiebreakError) rank = i + 1;
    return { userId: r.userId, name: r.name, points: r.points, picks: r.picks, tiebreakError: r.tiebreakError, rank };
  });
}

/* ───── Private leagues (family, friends, church groups) ───── */

export function normalizeCode(raw: string) {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function isValidCode(code: string) {
  return code.length === 6 && [...code].every((c) => CODE_ALPHABET.includes(c));
}

function newCode() {
  let c = "";
  for (let i = 0; i < 6; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return c;
}

export async function createLeague(userId: string | null, nameRaw: string): Promise<League> {
  const user = await requireUser(userId);
  const name = (nameRaw ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 3 || name.length > 40) throw new FanPulseError("invalid", "League name must be 3 to 40 characters.");
  if ((await repo().leaguesForUser(user.id)).length >= MAX_LEAGUES_PER_USER) throw new FanPulseError("invalid", `You can be in up to ${MAX_LEAGUES_PER_USER} leagues.`);
  for (let i = 0; i < 10; i++) {
    const league: League = { id: newId("l"), name, code: newCode(), ownerId: user.id, createdAt: new Date().toISOString() };
    if (await repo().insertLeague(league)) {
      await repo().addLeagueMember(league.id, user.id);
      await audit(user.id, "create_league", league.id);
      return league;
    }
  }
  throw new FanPulseError("invalid", "Couldn't create a league code. Try again.");
}

export async function joinLeague(userId: string | null, codeRaw: string): Promise<League> {
  const user = await requireUser(userId);
  const code = normalizeCode(codeRaw ?? "");
  if (!isValidCode(code)) throw new FanPulseError("invalid", "League codes are 6 letters and numbers, like K7M2QX.");
  const league = await repo().leagueByCode(code);
  if (!league) throw new FanPulseError("not_found", "No league has that code. Check it with the person who invited you.");
  const members = await repo().leagueMemberIds(league.id);
  if (members.includes(user.id)) return league;
  if (members.length >= MAX_LEAGUE_MEMBERS) throw new FanPulseError("invalid", "That league is full.");
  if ((await repo().leaguesForUser(user.id)).length >= MAX_LEAGUES_PER_USER) throw new FanPulseError("invalid", `You can be in up to ${MAX_LEAGUES_PER_USER} leagues.`);
  await repo().addLeagueMember(league.id, user.id);
  return league;
}

export async function leaveLeague(userId: string | null, leagueId: string): Promise<void> {
  const user = await requireUser(userId);
  await repo().removeLeagueMember(leagueId, user.id);
}

export async function myLeagues(userId: string | null) {
  if (!userId) return [];
  const leagues = await repo().leaguesForUser(userId);
  return Promise.all(leagues.map(async (l) => ({ league: l, members: (await repo().leagueMemberIds(l.id)).length })));
}

export async function leagueDetail(codeRaw: string, viewerId: string | null) {
  const code = normalizeCode(codeRaw);
  const league = isValidCode(code) ? await repo().leagueByCode(code) : null;
  if (!league) throw new FanPulseError("not_found", "League not found.");
  const memberIds = await repo().leagueMemberIds(league.id);
  const wk = currentWeek().key;
  return {
    league,
    isMember: !!viewerId && memberIds.includes(viewerId),
    memberCount: memberIds.length,
    week: await standings({ weekKey: wk, userIds: memberIds }),
    season: await standings({ userIds: memberIds }),
  };
}
