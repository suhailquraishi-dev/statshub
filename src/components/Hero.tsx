import type { ReactNode } from "react";
import type { WatchPlayer } from "@/lib/server/players";
import { PlayerAvatar } from "./client/PlayerAvatar";
import { TeamLogo } from "./TeamLogo";

/**
 * The home page's featured card (Dec 2026 brief): a white card under the "Where Fans Have Their Say" heading,
 * built to start a fan conversation. Its headline is an h2 (the intro heading is the page h1).
 *
 * - `debate`: an open fan question on a game still to play. A short factual line, the vote (the primary
 *   action), real vote and comment counts, then "Join discussion" and "View team comparison" as secondary buttons.
 * - `matchup`: no open question, so the lead matchup with one or two real comparison numbers in `aside`.
 * - `question`: a fan question set in type only.
 */
export type HeroVariant = "debate" | "matchup" | "question";

export function Hero({ variant, titleId, kicker, title, lede, meta, actions, aside, players, track, children }: {
  variant: HeroVariant;
  titleId: string;
  /** Small line above the headline: what this is, and the game it belongs to. */
  kicker?: ReactNode;
  /** The headline (h2). */
  title: ReactNode;
  /** One or two factual sentences under the headline. */
  lede?: ReactNode;
  /** Secondary links under the vote (join the discussion, compare the teams). */
  actions?: ReactNode;
  /** Analytics section name for clicks inside the card (`data-track-section`). */
  track?: string;
  /** Quiet line under the headline: real counts, kickoff. Left out when empty. */
  meta?: ReactNode;
  /** Right-hand column on wide screens (matchup numbers). */
  aside?: ReactNode;
  /** The vote, or the one action. */
  children?: ReactNode;
  /** Full-width row under everything: the game's players to watch. */
  players?: ReactNode;
}) {
  return (
    <section className={`fp-spot fp-spot--${variant}${aside ? " has-aside" : ""}${players ? " has-players" : ""}`} aria-labelledby={titleId} data-track-section={track}>
      <div className="fp-spot__body">
        {kicker && <div className="fp-spot__kicker">{kicker}</div>}
        <h2 id={titleId} className="fp-spot__title">{title}</h2>
        {lede && <p className="fp-spot__lede">{lede}</p>}
        {children && <div className="fp-spot__act">{children}</div>}
        {meta && <div className="fp-spot__meta">{meta}</div>}
        {actions && <div className="fp-spot__links">{actions}</div>}
      </div>
      {aside && <div className="fp-spot__aside">{aside}</div>}
      {players}
    </section>
  );
}

export interface HeroNumber { code: string; label: string; note?: string; awayText: string; homeText: string; edge: "home" | "away" | "even" | null }

/** One or two comparison numbers for the `matchup` hero: away value, what it measures, home value. */
export function HeroNumbers({ rows, away, home }: { rows: HeroNumber[]; away: { abbr: string; name: string }; home: { abbr: string; name: string } }) {
  if (rows.length === 0) return null;
  const val = (text: string, t: { abbr: string; name: string }, lead: boolean) => (
    <span className={`fp-spot__val${lead ? " is-lead" : ""}`}>
      <span className="fp-spot__num"><span className="sr-only">{t.name} </span>{text}{lead && <span className="sr-only"> (better)</span>}</span>
      <span className="fp-spot__who" aria-hidden="true">{t.abbr}</span>
    </span>
  );
  return (
    <ul className="fp-spot__nums">
      {rows.map((r) => (
        <li key={r.code}>
          <span className="fp-spot__stat"><b>{r.label}</b>{r.note && <span>{r.note}</span>}</span>
          {val(r.awayText, away, r.edge === "away")}
          {val(r.homeText, home, r.edge === "home")}
        </li>
      ))}
    </ul>
  );
}

/**
 * Players to watch, under the hero: headshot with the club logo, name, position and team, and two season
 * numbers. Away team's players first. Every number is from the provider; nothing shows without data.
 */
export function HeroPlayers({ players }: { players: WatchPlayer[] }) {
  if (players.length < 2) return null;
  // Each player's headshot where the provider has one; otherwise the club logo in the same circle.
  return (
    <div className="fp-spot__players">
      <h3 className="fp-spot__label fp-spot__players-h">Players to watch <span>Season numbers</span></h3>
      <ul>
        {players.map(({ player, team, stats }) => (
          <li key={player.id} className="fp-spot__player">
            <span className={`fp-spot__head${player.imageUrl ? "" : " is-logo"}`}>
              <PlayerAvatar name={player.name} imageUrl={player.imageUrl} team={team} />
              {player.imageUrl && <TeamLogo team={team} size="xs" />}
            </span>
            <span className="fp-spot__who-is">
              <b>{player.name}</b>
              <span>{player.position} · {team.abbr}</span>
            </span>
            <span className="fp-spot__pstats">
              {stats.map((st) => (
                <span key={st.code}><b>{st.value}</b> <span>{st.label}</span></span>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
