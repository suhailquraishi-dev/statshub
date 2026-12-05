"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PollResults } from "@/lib/store/types";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { useAuth } from "./AuthProvider";
import { NewsletterCard } from "./Newsletter";
import { Icon } from "../Icon";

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

export function Results({ poll }: { poll: PollResults }) {
  return (
    <div className="fp-stack-sm" role="group" aria-label="Poll results">
      {poll.options.map((o) => (
        <div key={o.id} className={`fp-result${poll.myVote === o.id ? " fp-result--mine" : ""}`}>
          <div className="fp-result__row">
            <span>{poll.myVote === o.id && <Icon name="check" size="sm" className="fp-result__check" />}{o.label}{poll.myVote === o.id && <span className="fp-result__mine">Your vote</span>}</span>
            <strong><Tick value={o.pct} />%</strong>
          </div>
          <div className="fp-result__bar" aria-hidden="true"><span style={{ width: `${o.pct}%` }} /></div>
          <span className="sr-only">{o.votes} votes</span>
        </div>
      ))}
      <p className="fp-meta">{poll.total === 0 ? "No votes yet" : `${poll.total.toLocaleString("en-US")} FanPulse vote${poll.total === 1 ? "" : "s"} · one per account`}</p>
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

export function Poll({ discussionId, question, initial, locked, gameId, kind = "matchup" }: { discussionId: string; question: string; initial: PollResults; locked?: boolean; gameId: string; kind?: "matchup" | "verdict" }) {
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
    if (!choice) { setError("Pick an answer first."); return; }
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
        setError(err instanceof ApiError ? err.message : "Your vote didn't go through. Try again.");
      } finally {
        setBusy(false);
      }
    });
  }

  if (showResults) {
    return (
      <div className="fp-stack-sm">
        <Results poll={poll} />
        {justVoted && <p className="fp-alert fp-alert--good" role="status">Vote counted.</p>}
        {!locked && (
          <div className="fp-btn-row">
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => { setShowResults(false); setJustVoted(false); }}>
              {poll.myVote ? "Change my vote" : "Back to voting"}
            </button>
          </div>
        )}
        {locked && <p className="fp-meta">Voting is closed.</p>}
        {justVoted && <NewsletterCard context="poll" />}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="fp-stack-sm" noValidate>
      <fieldset className="fp-poll" aria-describedby={error ? `${name}-err` : undefined}>
        <legend className="sr-only">{question}</legend>
        {poll.options.map((o) => (
          <label key={o.id} className="fp-poll__opt">
            <input type="radio" name={name} value={o.id} checked={choice === o.id} onChange={() => { if (!choice) track("poll_vote_started", { matchup: gameId, discussion: discussionId }); setChoice(o.id); setError(""); }} />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
      {error && <p id={`${name}-err`} className="fp-error" role="alert">{error}</p>}
      <div className="fp-btn-row">
        <button type="submit" className="fp-btn fp-btn--primary" disabled={busy}>{busy ? "Saving…" : poll.myVote ? "Update vote" : "Cast your vote"}</button>
        <button type="button" className="fp-btn fp-btn--ghost" onClick={() => setShowResults(true)}>See results</button>
      </div>
    </form>
  );
}
