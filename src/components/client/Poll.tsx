"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PollResults } from "@/lib/store/types";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { useAuth } from "./AuthProvider";
import { NewsletterCard } from "./Newsletter";
import { Icon } from "../Icon";
import { TeamLogo } from "../TeamLogo";
import type { Team } from "@/lib/data/types";

/** Count up to the new percentage (ES progress duration); instant under reduced motion. */
function Tick({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    const t0 = performance.now();
    const dur = 420;
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{shown}</>;
}

export type PollTeam = Pick<Team, "id" | "city" | "name" | "abbr" | "colors" | "logoUrl" | "record">;

/** The team an option names ("Atlanta Falcons", "Falcons"), if any. */
function teamFor(label: string, teams?: PollTeam[]) {
  const l = label.trim().toLowerCase();
  return teams?.find((t) => l === `${t.city} ${t.name}`.toLowerCase() || l === t.name.toLowerCase());
}
const rec = (t: PollTeam) => `${t.record.w}-${t.record.l}${t.record.t ? `-${t.record.t}` : ""}`;

export function Results({ poll, teams }: { poll: PollResults; teams?: PollTeam[] }) {
  return (
    <div className="fp-vote-results" role="group" aria-label="Poll results">
      {poll.options.map((o) => {
        const t = teamFor(o.label, teams);
        const mine = poll.myVote === o.id;
        return (
          <div key={o.id} className={`fp-result${mine ? " fp-result--mine" : ""}`}>
            <div className="fp-result__row">
              <span className="fp-result__who">
                {t && <TeamLogo team={t} size="xs" />}
                <span>{t ? t.name : o.label}</span>
                {mine && <span className="fp-result__mine"><Icon name="check" size="xs" />Your vote</span>}
              </span>
              <strong><Tick value={o.pct} />%</strong>
            </div>
            <div className="fp-result__bar" aria-hidden="true"><span style={{ width: `${o.pct}%` }} /></div>
            <span className="sr-only">{o.votes} votes</span>
          </div>
        );
      })}
      <p className="fp-meta">{poll.total === 0 ? "No votes yet" : `${poll.total.toLocaleString("en-US")} vote${poll.total === 1 ? "" : "s"} · one per account`}</p>
      {(poll.external ?? []).map((x) => <ExternalBlock key={x.channel} x={x} />)}
    </div>
  );
}

const SYNCED = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });

/** Newsletter poll results, shown separately: they are not one-per-account FanPulse votes. */
function ExternalBlock({ x }: { x: PollResults["external"][number] }) {
  return (
    <div className="fp-external" role="group" aria-label={x.label}>
      <p className="fp-external__title">{x.label} · {x.total.toLocaleString("en-US")} vote{x.total === 1 ? "" : "s"}</p>
      <ul className="fp-external__list">
        {x.options.map((o) => (
          <li key={o.id}>
            <span className="fp-external__label">{o.label}</span>
            <span className="fp-result__bar fp-external__bar" aria-hidden="true"><span style={{ width: `${o.pct}%` }} /></span>
            <strong>{o.pct}%</strong>
          </li>
        ))}
      </ul>
      <p className="fp-hint">Voted in the newsletter poll{x.syncedAt ? ` · updated ${SYNCED.format(new Date(x.syncedAt))}` : ""}. Counted separately from FanPulse accounts.</p>
    </div>
  );
}

/**
 * The one poll used everywhere (home, discussions, matchups, verdicts). Two steps: choose an option, then
 * "Submit vote", which appears only once something is chosen. Options that name one of the game's teams
 * show as equal team cards (logo, name, record); any other option ("Too close to call") is a plain card.
 */
export function Poll({ discussionId, question, initial, locked, gameId, kind = "matchup", teams }: {
  discussionId: string; question: string; initial: PollResults; locked?: boolean; gameId: string; kind?: "matchup" | "verdict";
  /** Away team first, then home, so cards follow the site's away-left rule. */
  teams?: PollTeam[];
}) {
  const { requireAuth } = useAuth();
  const [poll, setPoll] = useState(initial);
  const [choice, setChoice] = useState<string | null>(initial.myVote);
  const [showResults, setShowResults] = useState(!!initial.myVote || !!locked);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [justVoted, setJustVoted] = useState(false);
  const name = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!choice || busy) return;
    requireAuth("Sign in to vote. One vote per account keeps results fair.", async () => {
      setBusy(true);
      setError("");
      try {
        const { poll: p } = await api<{ poll: PollResults }>(`/api/v1/polls/${initial.pollId}/vote`, { body: { optionId: choice } });
        setPoll(p);
        setShowResults(true);
        setJustVoted(true);
        track(kind === "verdict" ? "verdict_voted" : "poll_vote_submitted", { matchup: gameId, discussion: discussionId, auth: "signed_in" });
      } catch (err) {
        setError(`${err instanceof ApiError ? err.message : "Your vote didn't go through."} Your choice is still selected. Try again.`);
      } finally {
        setBusy(false);
      }
    });
  }

  if (showResults) {
    return (
      <div className="fp-vote fp-stack-sm">
        <Results poll={poll} teams={teams} />
        {justVoted && <p className="fp-confirm" role="status"><Icon name="correct" size="sm" />Your vote has been counted.</p>}
        {!locked && (
          <div>
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => { setShowResults(false); setJustVoted(false); }}>
              {poll.myVote ? "Change vote" : "Back to voting"}
            </button>
          </div>
        )}
        {locked && <p className="fp-meta"><Icon name="locked" size="sm" /> Voting closed</p>}
        {justVoted && <NewsletterCard context="poll" />}
      </div>
    );
  }

  // Ready to submit: something chosen that differs from the vote already counted.
  const ready = !!choice && choice !== poll.myVote;
  const cards = poll.options.map((o) => ({ o, t: teamFor(o.label, teams) }));
  const teamCards = cards.filter((c) => c.t);
  const others = cards.filter((c) => !c.t);
  const option = ({ o, t }: (typeof cards)[number]) => {
    const on = choice === o.id;
    return (
      <label key={o.id} className={`fp-vote__opt${t ? " fp-vote__opt--team" : ""}${on ? " is-on" : ""}`}>
        <input
          type="radio" className="fp-vote__input" name={name} value={o.id} checked={on}
          onChange={() => { if (!choice) track("poll_vote_started", { matchup: gameId, discussion: discussionId }); setChoice(o.id); setError(""); }}
        />
        <span className="fp-vote__dot" aria-hidden="true">{on && <Icon name="check" size="xs" />}</span>
        {t ? (
          <>
            <TeamLogo team={t} size="md" className="fp-vote__logo" />
            <span className="fp-vote__name">{t.name}</span>
            <span className="fp-vote__rec">{rec(t)}</span>
          </>
        ) : <span className="fp-vote__name">{o.label}</span>}
      </label>
    );
  };

  return (
    <form onSubmit={submit} className="fp-vote" noValidate>
      <fieldset className="fp-vote__set" aria-describedby={error ? `${name}-err` : undefined}>
        <legend className="sr-only">{question}</legend>
        {teamCards.length >= 2 && <div className="fp-vote__teams">{teamCards.map(option)}</div>}
        <div className="fp-vote__list">{(teamCards.length >= 2 ? others : cards).map(option)}</div>
      </fieldset>
      {error && <p id={`${name}-err`} className="fp-error" role="alert">{error}</p>}
      <div className="fp-vote__foot">
        {ready && (
          <button type="submit" className="fp-btn fp-btn--primary fp-vote__submit" disabled={busy} aria-busy={busy || undefined}>
            {busy ? "Submitting vote…" : poll.myVote ? "Update vote" : "Submit vote"}
          </button>
        )}
        <button type="button" className="fp-btn fp-btn--ghost fp-btn--sm" onClick={() => setShowResults(true)}>See results</button>
      </div>
    </form>
  );
}
