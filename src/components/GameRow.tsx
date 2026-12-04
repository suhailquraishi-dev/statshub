import Link from "next/link";
import type { Game, Team } from "@/lib/data/types";
import { matchupPath } from "@/lib/server/view";
import { Crest, record } from "./Team";
import { Chevron } from "./Chevron";

const TZ = "America/New_York";
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: TZ });
const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: TZ });

/**
 * One matchup entry: kickoff, teams stacked, scores in one right-aligned column. The whole entry is one link.
 * `talking` adds a quiet "Discussion open" line when the game has an open fan question.
 */
export function GameRow({ g, home, away, talking = false }: { g: Game; home: Team; away: Team; talking?: boolean }) {
  const final = g.status === "final" && g.score;
  const tie = final && g.score!.home === g.score!.away;
  const state = final ? "Final" : g.status === "postponed" ? "Postponed" : TIME.format(new Date(g.kickoff));
  const side = (t: Team, score?: number) => {
    const win = !!final && !tie && score === Math.max(g.score!.home, g.score!.away);
    return (
      <span className={`fp-game-row__team${win ? " is-win" : ""}`}>
        <Crest team={t} size="sm" />
        <span className="fp-game-row__name">{t.city} {t.name} <span className="fp-meta fp-nowrap">{record(t)}</span></span>
        <span className="fp-game-row__score">{final ? <><span className="sr-only">, </span>{score}</> : ""}</span>
      </span>
    );
  };
  return (
    <li>
      <Link href={matchupPath(g.id)} className="fp-game-row">
        <span className={`fp-game-row__state${final ? " is-final" : g.status === "postponed" ? " is-postponed" : ""}`}>{state}<span className="sr-only">: </span></span>
        <span className="fp-game-row__teams">
          {side(away, g.score?.away)}
          <span className="sr-only"> at </span>
          {side(home, g.score?.home)}
          {talking && <span className="fp-game-row__talk"><span className="sr-only">. </span>Discussion open</span>}
        </span>
        <Chevron className="fp-game-row__chev" />
      </Link>
    </li>
  );
}

/** A list of matchups grouped by day (Eastern), each day under its own heading. */
export function Slate({ games, team, heading: H = "h3", talking }: { games: Game[]; team: (id: string) => Team; heading?: "h2" | "h3"; talking?: Set<string> }) {
  const byDay = new Map<string, Game[]>();
  for (const g of games) {
    const d = DAY.format(new Date(g.kickoff));
    byDay.set(d, [...(byDay.get(d) ?? []), g]);
  }
  return (
    <div className="fp-slate">
      {[...byDay.entries()].map(([d, list]) => (
        <div key={d} className="fp-sched">
          <H className="fp-sched__day">{d}</H>
          <ul className="fp-sched__list fp-sched__list--grid">
            {list.map((g) => <GameRow key={g.id} g={g} home={team(g.homeTeamId)} away={team(g.awayTeamId)} talking={talking?.has(g.id)} />)}
          </ul>
        </div>
      ))}
    </div>
  );
}
