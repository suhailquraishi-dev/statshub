"use client";

import { useId, useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { useAuth } from "./AuthProvider";
import type { ReportCardSummary } from "@/lib/reportcard";

const LETTERS = ["F", "D", "C", "B", "A"];
const LABELS: Record<string, string> = { offense: "Offense", defense: "Defense", coaching: "Coaching", overall: "Overall" };

/** Grade your team after the game (A–F), then see how fans graded them. */
export function ReportCardBlock({ initial, teamName, gameLabel }: { initial: ReportCardSummary; teamName: string; gameLabel: string }) {
  const { requireAuth } = useAuth();
  const [summary, setSummary] = useState(initial);
  const [grades, setGrades] = useState<Record<string, number | null>>(
    Object.fromEntries(initial.categories.map((c) => [c.key, initial.mine ? initial.mine[c.key] : null])),
  );
  const [editing, setEditing] = useState(!initial.mine && initial.state === "open");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = useId();
  const complete = Object.values(grades).every((g) => g !== null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!complete) { setError("Give a grade in every row."); return; }
    requireAuth("Sign in to hand in your report card.", async () => {
      setBusy(true); setError("");
      try {
        const r = await api<{ summary: ReportCardSummary }>("/api/v1/report-cards", { body: { gameId: summary.gameId, teamId: summary.teamId, grades } });
        setSummary(r.summary);
        setEditing(false);
        track("report_card_submitted", { game: summary.gameId, team: summary.teamId });
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Your report card didn't save. Try again.");
      } finally {
        setBusy(false);
      }
    });
  }

  return (
    <div className="fp-stack-sm fp-rc">
      <div className="fp-rc__head">
        <h3 className="fp-card-title">{teamName} report card</h3>
        <span className="fp-meta">{gameLabel} · {summary.count} fan{summary.count === 1 ? "" : "s"} graded</span>
      </div>
      {summary.count > 0 && (
        <dl className="fp-rc__results">
          {summary.categories.map((c) => (
            <div key={c.key}>
              <dt>{LABELS[c.key]}</dt>
              <dd><span className="fp-rc__letter">{c.letter}</span><span className="sr-only"> (average {c.average} out of 4)</span></dd>
            </div>
          ))}
        </dl>
      )}
      {summary.state === "closed" && <p className="fp-meta">Report cards for this game are closed.</p>}
      {summary.state === "open" && !editing && (
        <div className="fp-btn-row">
          <p className="fp-meta">{summary.mine ? "Thanks, your grades are in." : "How did they do?"}</p>
          <button type="button" className="fp-btn fp-btn--sm" onClick={() => setEditing(true)}>{summary.mine ? "Change my grades" : "Grade the team"}</button>
        </div>
      )}
      {summary.state === "open" && editing && (
        <form onSubmit={submit} className="fp-stack-sm" noValidate>
          {summary.categories.map((c) => (
            <fieldset key={c.key} className="fp-rc__row">
              <legend className="fp-label">{LABELS[c.key]}</legend>
              <div className="fp-seg fp-rc__grades" role="radiogroup" aria-label={`${LABELS[c.key]} grade`}>
                {[4, 3, 2, 1, 0].map((g) => (
                  <label key={g} className={`fp-seg__item fp-rc__grade${grades[c.key] === g ? " is-on" : ""}`}>
                    <input type="radio" className="sr-only" name={`${id}-${c.key}`} checked={grades[c.key] === g} onChange={() => { setGrades((x) => ({ ...x, [c.key]: g })); setError(""); }} />
                    {LETTERS[g]}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          {error && <p className="fp-error" role="alert">{error}</p>}
          <div className="fp-btn-row">
            <button type="submit" className="fp-btn" disabled={busy}>{busy ? "Saving…" : "Hand in my report card"}</button>
            {summary.mine && <button type="button" className="fp-btn fp-btn--ghost" onClick={() => setEditing(false)}>Cancel</button>}
          </div>
        </form>
      )}
    </div>
  );
}

/** "Make this my team" and the opt-in weekly email, used on team pages and the account page. */
export function FavoriteTeamButton({ teamId, teamName, isFavorite }: { teamId: string; teamName: string; isFavorite: boolean }) {
  const { requireAuth } = useAuth();
  const [fav, setFav] = useState(isFavorite);
  const [msg, setMsg] = useState("");
  function toggle() {
    requireAuth("Sign in to choose your team.", async () => {
      try {
        await api("/api/v1/me/prefs", { body: { favoriteTeamId: fav ? null : teamId } });
        setFav(!fav);
        setMsg(!fav ? `The ${teamName} are now your team. Your home page shows them first.` : "Team removed.");
        if (!fav) track("favorite_team_set", { team: teamId });
      } catch (err) {
        setMsg(err instanceof ApiError ? err.message : "That didn't work. Try again.");
      }
    });
  }
  return (
    <span className="fp-btn-row">
      <button type="button" className="fp-btn fp-btn--sm" aria-pressed={fav} onClick={toggle}>{fav ? "My team" : "Make this my team"}</button>
      <span className="fp-meta" role="status">{msg}</span>
    </span>
  );
}
