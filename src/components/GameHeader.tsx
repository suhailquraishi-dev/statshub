import { CalendarDays, Home, MapPin, Plane } from "lucide-react";
import type { Game, Team } from "@/lib/data/types";
import { Crest, kickoff, record } from "./Team";
import { Icon } from "./Icon";

const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "America/New_York" });
const TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });
const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" });

/** "in 2 days", "in 5 hours", "starting now", or "" once it has started. Server time is the reference. */
export function relativeKickoff(iso: string, now: number): string {
  const diff = Date.parse(iso) - now;
  if (diff <= 0) return "";
  const h = diff / 3600_000;
  if (h < 1) return "starting within the hour";
  if (h < 24) return `in ${Math.round(h)} hour${Math.round(h) === 1 ? "" : "s"}`;
  const d = Math.round(h / 24);
  return `in ${d} day${d === 1 ? "" : "s"}`;
}

export function GameHeader({ game, home, away, now }: { game: Game; home: Team; away: Team; now: number }) {
  const status = game.status === "final" ? <span className="fp-badge">Final</span>
    : game.status === "postponed" ? <span className="fp-badge fp-badge--warn">Postponed</span>
    : <span className="fp-badge fp-badge--brand">Upcoming</span>;
  const rel = game.status === "scheduled" ? relativeKickoff(game.kickoff, now) : "";
  const k = new Date(game.kickoff);
  return (
    <div className="fp-card">
      <div className="fp-game">
        <div className="fp-game__team">
          <Crest team={away} />
          <div>
            <p className="fp-game__name"><span className="fp-game__city"><span className="fp-game__side"><Icon icon={Plane} size="sm" /> {away.city} · away</span></span><a className="fp-game__link" href={`/fanpulse/nfl/teams/${away.id}`}>{away.name}</a></p>
            <p className="fp-meta">{record(away)} record</p>
          </div>
        </div>
        <div className="fp-game__mid">
          {game.status === "final" && game.score ? (
            <p className="fp-game__score" aria-label={`Final score: ${away.name} ${game.score.away}, ${home.name} ${game.score.home}`}>{game.score.away}–{game.score.home}</p>
          ) : (
            <p className="fp-game__at" aria-hidden="true">at</p>
          )}
          {status}
        </div>
        <div className="fp-game__team fp-game__team--home">
          <Crest team={home} />
          <div>
            <p className="fp-game__name"><span className="fp-game__city"><span className="fp-game__side"><Icon icon={Home} size="sm" /> {home.city} · home</span></span><a className="fp-game__link" href={`/fanpulse/nfl/teams/${home.id}`}>{home.name}</a></p>
            <p className="fp-meta">{record(home)} record</p>
          </div>
        </div>
      </div>
      <hr className="fp-divider" />
      <div className="fp-stack-sm" style={{ gap: 4 }}>
        {game.status === "scheduled" ? (
          <p className="fp-game__kickoff">
            <time dateTime={game.kickoff}>{DAY.format(k)}, {TIME.format(k)}</time>
            {rel && <span className="fp-game__when"> · {rel}</span>}
          </p>
        ) : (
          <p className="fp-game__kickoff">{game.status === "final" ? "Final" : "Postponed"} · <time dateTime={game.kickoff}>{DATE.format(k)}</time></p>
        )}
        <ul className="fp-meta-list">
          <li><span className="fp-game__side"><Icon icon={CalendarDays} size="sm" /> Week {game.week}, {game.season} {game.seasonType === "regular" ? "regular season" : "postseason"}</span></li>
          <li><span className="fp-game__side"><Icon icon={MapPin} size="sm" /> {game.venue}</span></li>
          {game.status !== "scheduled" && <li><time dateTime={game.kickoff}>{kickoff(game.kickoff)}</time></li>}
        </ul>
      </div>
    </div>
  );
}
