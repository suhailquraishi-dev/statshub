import type { MyWeek } from "@/lib/pickem";
import type { Team } from "@/lib/data/types";
import type { PickGame } from "@/components/client/Picks";
import { matchupPath } from "./view";

const KICK = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });
const t = (x: Team) => ({ id: x.id, city: x.city, name: x.name, abbr: x.abbr, colors: x.colors, logoUrl: x.logoUrl, record: x.record });

export function toPickGames(w: MyWeek): PickGame[] {
  return w.games.map((g) => ({
    id: g.game.id, kickoffText: `Locks ${KICK.format(new Date(g.game.kickoff))}`, locked: g.locked, home: t(g.home), away: t(g.away),
    myPick: g.myPick, result: g.result, correct: g.correct, matchupHref: matchupPath(g.game.id),
  }));
}

export function tiebreakLabel(w: MyWeek): string {
  const g = w.games.find((x) => x.game.id === w.tiebreak.gameId);
  return g ? `${g.away.name} at ${g.home.name}` : "the last game";
}
