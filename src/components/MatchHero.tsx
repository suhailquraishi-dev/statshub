import Link from "next/link";
import type { Game, Team } from "@/lib/data/types";
import type { StadiumPhoto } from "@/lib/stadiums";
import { Crest, record } from "./Team";
import { Icon } from "./Icon";
import { divisionLine } from "./GameHeader";

const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" });
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "America/New_York" });

export interface TapeRow { code: string; label: string; note: string; awayText: string; homeText: string; edge: "home" | "away" | "even" | null }

/** One "tale of the tape" line: away number, what it measures, home number. The better number is heavier. */
export function Tape({ row, away, home, children }: { row: TapeRow; away: Team; home: Team; children?: React.ReactNode }) {
  const num = (t: Team, text: string, where: "away" | "home") => (
    <span className={`fp-key__val fp-key__val--${where}${row.edge === where ? " is-lead" : ""}`}>
      <span className="fp-key__num"><span className="sr-only">{t.name} </span>{text}{row.edge === where && <span className="sr-only"> (better)</span>}</span>
      <span className="fp-key__who" aria-hidden="true">{t.abbr}</span>
    </span>
  );
  return (
    <div className="fp-key">
      {num(away, row.awayText, "away")}
      <span className="fp-key__label"><b>{row.label}</b>{row.note && <span className="fp-meta">{row.note}</span>}</span>
      {num(home, row.homeText, "home")}
      {children}
    </div>
  );
}

/**
 * The scoreboard that opens the home page and every matchup page: away on the left, home on the right,
 * kickoff or final score between them. Sits on the stadium photo when there is one.
 */
export function MatchHero({ game, home, away, photo, titleId, heading: H = "h1", tape, children }: {
  game: Game; home: Team; away: Team; photo?: StadiumPhoto | null; titleId: string; heading?: "h1" | "h2";
  tape?: TapeRow[]; children?: React.ReactNode;
}) {
  const final = game.status === "final" && !!game.score;
  const winner = final ? (game.score!.home > game.score!.away ? "home" : game.score!.away > game.score!.home ? "away" : null) : null;
  const when = new Date(game.kickoff);
  const side = (t: Team, where: "away" | "home") => (
    <div className={`fp-mh__team fp-mh__team--${where}${winner === where ? " is-win" : ""}${final && winner !== where && winner ? " is-loss" : ""}`}>
      <Crest team={t} size="lg" />
      <div className="fp-mh__names">
        <span className="fp-mh__city">{t.city}</span>
        <Link href={`/fanpulse/nfl/teams/${t.id}`} className="fp-mh__name">{t.name}</Link>
        <span className="fp-mh__rec">{record(t)}{divisionLine(t) ? ` · ${divisionLine(t)}` : ""}</span>
      </div>
      {final && <span className="fp-mh__score" aria-hidden="true">{where === "home" ? game.score!.home : game.score!.away}</span>}
    </div>
  );
  return (
    <section id="overview" className={`fp-mh fp-anchor${photo ? " fp-mh--photo" : ""}`} aria-labelledby={titleId}>
      {/* eslint-disable-next-line @next/next/no-img-element -- local stadium photo behind the scoreboard, decorative */}
      {photo && <img className="fp-mh__photo" src={photo.src} alt="" decoding="async" fetchPriority="high" />}
      <H id={titleId} className="sr-only">{away.city} {away.name} at {home.city} {home.name}</H>
      {final && <p className="sr-only">Final score: {away.name} {game.score!.away}, {home.name} {game.score!.home}</p>}
      <p className="fp-mh__meta">
        <span>Week {game.week}</span>
        <time dateTime={game.kickoff}>{DAY.format(when)}</time>
        {game.venue && <span className="fp-mh__venue"><Icon name="venue" size="sm" />{game.venue}</span>}
      </p>
      <div className="fp-mh__board">
        {side(away, "away")}
        <div className="fp-mh__mid">
          {final ? <span className="fp-mh__state">Final</span>
            : game.status === "postponed" ? <span className="fp-mh__state">Postponed</span>
            : <><span className="fp-mh__time">{TIME.format(when)}</span><span className="fp-mh__tz">Eastern</span></>}
        </div>
        {side(home, "home")}
      </div>
      {tape && tape.length > 0 && (
        <div className="fp-keys fp-mh__tape">{tape.map((r) => <Tape key={r.code} row={r} away={away} home={home} />)}</div>
      )}
      {children}
      {photo?.credit && <p className="fp-mh__credit">{photo.href ? <a href={photo.href} rel="noreferrer">{photo.credit}</a> : photo.credit}</p>}
    </section>
  );
}
