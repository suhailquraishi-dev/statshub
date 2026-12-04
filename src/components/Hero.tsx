import type { ReactNode } from "react";

/**
 * The home page's featured block: one navy panel, one headline (the page h1), one primary action.
 *
 * - `debate`: an open fan question on a game still to play. The vote sits under the headline and the
 *   player art is layered at the right on wide screens (it is decorative and the panel is complete without it).
 * - `matchup`: no open question, so the lead matchup with one or two real comparison numbers in `aside`.
 * - `question`: a fan question set in type only. No photo.
 *
 * Colours inside come from the navy token set in `styles/masthead.css` (`.fp-spot` remaps the neutral and
 * brand tokens), so `Poll`, buttons and links placed in it need no variant of their own.
 */
export type HeroVariant = "debate" | "matchup" | "question";

export function Hero({ variant, titleId, kicker, title, meta, aside, children }: {
  variant: HeroVariant;
  titleId: string;
  /** Small line above the headline: what this is, and the game it belongs to. */
  kicker?: ReactNode;
  /** The headline. Rendered as the page h1. */
  title: ReactNode;
  /** Quiet line under the headline: real counts, kickoff. Left out when empty. */
  meta?: ReactNode;
  /** Right-hand column on wide screens (matchup numbers). */
  aside?: ReactNode;
  /** The vote, or the one action. */
  children?: ReactNode;
}) {
  const art = variant === "debate";
  return (
    <section className={`fp-spot fp-spot--${variant}${art ? " has-art" : ""}${aside ? " has-aside" : ""}`} aria-labelledby={titleId}>
      <div className="fp-spot__body">
        {kicker && <div className="fp-spot__kicker">{kicker}</div>}
        <h1 id={titleId} className="fp-spot__title">{title}</h1>
        {meta && <div className="fp-spot__meta">{meta}</div>}
        {children && <div className="fp-spot__act">{children}</div>}
      </div>
      {aside && <div className="fp-spot__aside">{aside}</div>}
      {art && (
        // eslint-disable-next-line @next/next/no-img-element -- local art from the design team's frame, decorative
        <img className="fp-spot__art" src="/brand/masthead-players.webp" width={1044} height={684} alt="" decoding="async" />
      )}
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
