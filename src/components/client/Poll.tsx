"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PollResults } from "@/lib/store/types";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { useAuthOptional } from "./AuthProvider";
import { NewsletterCard } from "./Newsletter";
import { Icon } from "../Icon";
import { TeamLogo } from "../TeamLogo";
import type { Team } from "@/lib/data/types";

export type PollTeam = Pick<Team, "id" | "city" | "name" | "abbr" | "colors" | "logoUrl" | "record">;

/** The team an option names ("Atlanta Falcons", "Falcons"), if any. */
function teamFor(label: string, teams?: PollTeam[]) {
  const l = label.trim().toLowerCase();
  return teams?.find((t) => l === `${t.city} ${t.name}`.toLowerCase() || l === t.name.toLowerCase());
}
const rec = (t: PollTeam) => `${t.record.w}-${t.record.l}${t.record.t ? `-${t.record.t}` : ""}`;

/** Every instance of the same poll on a page (and in other tabs' later loads via the server) shows the same result. */
const POLL_EVENT = "fanpulse:poll";
function broadcast(poll: PollResults) {
  window.dispatchEvent(new CustomEvent(POLL_EVENT, { detail: poll }));
}

/**
 * Real results only. Numbers show at once; bars grow once (CSS, off under reduced motion). No votes: a neutral
 * line, never 0% bars. "Your vote" (a check) is marked apart from the leading option (bold, "leading" for screen
 * readers). Results are fans' opinions, not a forecast.
 */
export function Results({ poll, teams }: { poll: PollResults; teams?: PollTeam[] }) {
  const max = Math.max(0, ...poll.options.map((o) => o.votes));
  const leaders = poll.options.filter((o) => o.votes === max).length;
  return (
    <div className="fp-vote-results" role="group" aria-label="Poll results">
      {poll.total === 0 ? (
        <p className="fp-vote-results__none">No votes yet.</p>
      ) : poll.options.map((o) => {
        const t = teamFor(o.label, teams);
        const mine = poll.myVote === o.id;
        const lead = o.votes === max && leaders === 1;
        return (
          <div key={o.id} className={`fp-result${mine ? " fp-result--mine" : ""}${lead ? " is-lead" : ""}`}>
            <div className="fp-result__row">
              <span className="fp-result__who">
                {t && <TeamLogo team={t} size="xs" />}
                <span>{t ? t.name : o.label}</span>
                {mine && <span className="fp-result__mine"><Icon name="check" size="xs" />Your vote</span>}
              </span>
              <strong>{o.pct}%{lead && <span className="sr-only"> (leading)</span>}</strong>
            </div>
            <div className="fp-result__bar" aria-hidden="true"><span style={{ width: `${o.pct}%` }} /></div>
            <span className="sr-only">{o.votes.toLocaleString("en-US")} vote{o.votes === 1 ? "" : "s"}</span>
          </div>
        );
      })}
      {poll.total > 0 && <p className="fp-meta">{poll.total.toLocaleString("en-US")} vote{poll.total === 1 ? "" : "s"} | one per account</p>}
      {(poll.external ?? []).map((x) => <ExternalBlock key={x.channel} x={x} />)}
    </div>
  );
}

const SYNCED = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });

/** Newsletter poll results, shown separately: they are not one-per-account FanPulse votes. */
function ExternalBlock({ x }: { x: PollResults["external"][number] }) {
  return (
    <div className="fp-external" role="group" aria-label={x.label}>
      <p className="fp-external__title">{x.label} | {x.total.toLocaleString("en-US")} vote{x.total === 1 ? "" : "s"}</p>
      <ul className="fp-external__list">
        {x.options.map((o) => (
          <li key={o.id}>
            <span className="fp-external__label">{o.label}</span>
            <span className="fp-result__bar fp-external__bar" aria-hidden="true"><span style={{ width: `${o.pct}%` }} /></span>
            <strong>{o.pct}%</strong>
          </li>
        ))}
      </ul>
      <p className="fp-hint">Voted in the newsletter poll{x.syncedAt ? ` | updated ${SYNCED.format(new Date(x.syncedAt))}` : ""}. Counted separately from FanPulse accounts.</p>
    </div>
  );
}

/** Opens FanPulse sign-in in a small window (embeds); resolves true when that window reports success. */
export function signInPopup(): Promise<boolean> {
  return new Promise((resolve) => {
    const w = window.open("/fanpulse/signin?popup=1", "fanpulse-signin", "width=480,height=640");
    if (!w) { resolve(false); return; }
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "fanpulse:signed-in") return;
      window.removeEventListener("message", onMsg);
      clearInterval(timer);
      resolve(true);
    };
    window.addEventListener("message", onMsg);
    const timer = window.setInterval(() => {
      if (w.closed) { window.removeEventListener("message", onMsg); clearInterval(timer); resolve(false); }
    }, 500);
  });
}

/**
 * The one poll, on the site and in embeds. States: nothing chosen → chosen (pending, changeable) → sign-in if
 * needed (asked only on Submit; the choice stays) → submitting → counted (results in place) or failed (choice
 * kept, retry). Already voted and closed polls open on results. The server counts one vote per account; a second
 * submit changes the choice, never the count.
 */
export function Poll({ discussionId, question, initial, locked, gameId, kind = "matchup", teams, channel = "site", signedIn }: {
  discussionId: string; question: string; initial: PollResults; locked?: boolean; gameId: string; kind?: "matchup" | "verdict";
  /** Away team first, then home, so cards follow the site's away-left rule. */
  teams?: PollTeam[];
  /** "embed": inside an ES article (sign-in opens a small window, votes are tagged as embed votes). */
  channel?: "site" | "embed";
  /** Embeds only (the site knows from its sign-in state). */
  signedIn?: boolean;
}) {
  const auth = useAuthOptional();
  const isIn = channel === "embed" ? !!signedIn : !!auth?.user;
  const [poll, setPoll] = useState(initial);
  const [choice, setChoice] = useState<string | null>(initial.myVote);
  const [view, setView] = useState<"vote" | "results">(initial.myVote || locked ? "results" : "vote");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [justVoted, setJustVoted] = useState(false);
  const inFlight = useRef(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  const name = useId();

  // Another instance of this poll on the page was voted on: show the same result.
  useEffect(() => {
    const on = (e: Event) => {
      const p = (e as CustomEvent<PollResults>).detail;
      if (p.pollId !== initial.pollId) return;
      setPoll(p);
      if (p.myVote) { setChoice(p.myVote); setView("results"); }
    };
    window.addEventListener(POLL_EVENT, on);
    return () => window.removeEventListener(POLL_EVENT, on);
  }, [initial.pollId]);

  const choiceLabel = (id: string | null) => {
    const o = poll.options.find((x) => x.id === id);
    return o ? (teamFor(o.label, teams)?.name ?? o.label) : "";
  };

  async function send() {
    if (!choice || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      let p: PollResults;
      try {
        ({ poll: p } = await api<{ poll: PollResults }>(`/api/v1/polls/${initial.pollId}/vote`, { body: { optionId: choice, channel } }));
      } catch (err) {
        // Embeds learn they need sign-in from the server; the visitor already pressed Submit, so retry once after it.
        if (channel === "embed" && err instanceof ApiError && err.status === 401) {
          if (!(await signInPopup())) { setError("Sign in to vote. Your choice is still selected."); return; }
          ({ poll: p } = await api<{ poll: PollResults }>(`/api/v1/polls/${initial.pollId}/vote`, { body: { optionId: choice, channel } }));
        } else throw err;
      }
      setPoll(p);
      setView("results");
      setJustVoted(true);
      broadcast(p);
      track(channel === "embed" ? "embed_voted" : kind === "verdict" ? "verdict_voted" : "poll_vote_submitted", { matchup: gameId, discussion: discussionId, auth: "signed_in" });
    } catch (err) {
      const known = err instanceof ApiError && err.status < 500 && err.status !== 401;
      setError(known ? `${(err as ApiError).message} Try again.` : "Couldn't submit your vote. Try again.");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!choice || busy) return;
    // Sign-in is asked for only now, on Submit. The choice stays selected; the vote goes in once signed in,
    // because pressing Submit was the confirmation. Closing sign-in leaves the choice pending.
    if (channel === "site" && auth && !auth.user) {
      auth.requireAuth(`Sign in to submit your vote for ${choiceLabel(choice)}. Your choice is kept.`, () => { void send(); });
      return;
    }
    void send();
  }

  function choose(id: string) {
    if (!choice) track("poll_vote_started", { matchup: gameId, discussion: discussionId });
    setChoice(id);
    setError("");
    // On a phone the button can land below the fold: bring it into view without jumping the page.
    requestAnimationFrame(() => submitRef.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }

  if (view === "results") {
    return (
      <div className="fp-vote fp-stack-sm">
        <Results poll={poll} teams={teams} />
        <p className={justVoted ? "fp-confirm" : "sr-only"} role="status">{justVoted && <><Icon name="correct" size="sm" />Your vote is counted.</>}</p>
        {locked ? (
          <p className="fp-meta fp-vote__closed"><Icon name="locked" size="sm" />Voting closed</p>
        ) : (
          <div>
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => { setView("vote"); setJustVoted(false); }}>
              {poll.myVote ? "Change vote" : "Back to voting"}
            </button>
          </div>
        )}
        {justVoted && channel === "site" && <NewsletterCard context="poll" />}
      </div>
    );
  }

  // Ready: something chosen that differs from the vote already counted.
  const ready = !!choice && choice !== poll.myVote;
  const cards = poll.options.map((o) => ({ o, t: teamFor(o.label, teams) }));
  const teamCards = cards.filter((c) => c.t);
  const useTeams = teamCards.length >= 2;
  const others = useTeams ? cards.filter((c) => !c.t) : cards;
  const option = ({ o, t }: (typeof cards)[number]) => {
    const on = choice === o.id;
    return (
      <label key={o.id} className={`fp-vote__opt${t && useTeams ? " fp-vote__opt--team" : ""}${on ? " is-on" : ""}`}>
        <input type="radio" className="fp-vote__input" name={name} value={o.id} checked={on} onChange={() => choose(o.id)} />
        <span className="fp-vote__dot" aria-hidden="true">{on && <Icon name="check" size="xs" />}</span>
        {t && useTeams ? (
          <>
            <TeamLogo team={t} size="md" className="fp-vote__logo" />
            <span className="fp-vote__name">{t.name}</span>
            <span className="fp-vote__rec"><span className="sr-only">record </span>{rec(t)}</span>
          </>
        ) : <span className="fp-vote__name">{o.label}</span>}
        {poll.myVote === o.id && <span className="fp-vote__was">Your vote</span>}
      </label>
    );
  };

  return (
    <form onSubmit={submit} className="fp-vote" noValidate aria-busy={busy || undefined}>
      <fieldset className="fp-vote__set" aria-describedby={error ? `${name}-err` : undefined}>
        <legend className="sr-only">{question}</legend>
        {useTeams && <div className="fp-vote__teams">{teamCards.map(option)}</div>}
        {others.length > 0 && <div className="fp-vote__list">{others.map(option)}</div>}
      </fieldset>
      {error && <p id={`${name}-err`} className="fp-error" role="alert">{error}</p>}
      <div className="fp-vote__foot">
        {ready && (
          <button ref={submitRef} type="submit" className="fp-btn fp-btn--primary fp-vote__submit" disabled={busy}>
            {busy ? "Submitting…" : error ? "Try again" : poll.myVote ? "Update vote" : "Submit vote"}
          </button>
        )}
        {ready && !isIn && <span className="fp-meta">Sign in to vote</span>}
        <button type="button" className="fp-btn fp-btn--ghost fp-btn--sm" onClick={() => setView("results")}>See results</button>
      </div>
    </form>
  );
}
