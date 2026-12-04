"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "../Icon";
import { Chevron } from "../Chevron";
import { TeamLogo } from "../TeamLogo";
import type { Team } from "@/lib/data/types";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { useAuth } from "./AuthProvider";

type TeamLite = Pick<Team, "id" | "city" | "name" | "abbr" | "colors" | "logoUrl" | "record">;
export interface PickGame {
  id: string; kickoffText: string; locked: boolean; home: TeamLite; away: TeamLite;
  myPick: string | null; result: string | null; correct: boolean | null; matchupHref: string;
}

/** Make this week's picks. Each game is a two-choice radio group; locked games are read-only. */
export function PicksForm({ games, tiebreak, weekLabel }: {
  games: PickGame[]; weekLabel: string;
  tiebreak: { gameId: string; total: number | null; locked: boolean; label: string };
}) {
  const { user, requireAuth } = useAuth();
  const router = useRouter();
  const [picks, setPicks] = useState<Record<string, string>>(Object.fromEntries(games.filter((g) => g.myPick).map((g) => [g.id, g.myPick!])));
  const [total, setTotal] = useState(tiebreak.total === null ? "" : String(tiebreak.total));
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const open = games.filter((g) => !g.locked);

  function save(e: React.FormEvent) {
    e.preventDefault();
    requireAuth("Sign in to save your picks. It's free: no prizes, no betting.", async () => {
      setBusy(true); setError(""); setMsg("");
      try {
        const body: { picks: Record<string, string>; tiebreak?: number } = { picks: Object.fromEntries(Object.entries(picks).filter(([id]) => open.some((g) => g.id === id))) };
        if (total.trim() !== "" && !tiebreak.locked) body.tiebreak = Number(total);
        await api("/api/v1/picks", { body });
        track("pickem_submitted", { picks: Object.keys(body.picks).length });
        setMsg(`Saved. You've picked ${Object.keys(picks).length} of ${games.length} games. You can change picks until each game starts.`);
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Your picks didn't save. Try again.");
      } finally {
        setBusy(false);
      }
    });
  }

  return (
    <form onSubmit={save} className="fp-stack-sm" noValidate>
      <ol className="fp-picks">
        {games.map((g) => (
          <li key={g.id} className="fp-pick">
            <fieldset className="fp-poll" disabled={g.locked}>
              <legend className="fp-pick__legend">
                <span>{g.away.city} {g.away.name} at {g.home.city} {g.home.name}</span>
                <span className="fp-meta">{g.locked ? <><Icon name="locked" size="sm" /> Locked</> : g.kickoffText}</span>
              </legend>
              <div className="fp-pick__choices">
                {[g.away, g.home].map((t, k) => {
                  const chosen = picks[g.id] === t.id;
                  const res = g.result === t.id ? "Won" : g.result && g.result !== "tie" ? "" : g.result === "tie" ? "Tie" : "";
                  return (
                    <label key={t.id} className={`fp-poll__opt fp-pick__opt${chosen ? " is-chosen" : ""}`}>
                      <input type="radio" name={`pick-${g.id}`} value={t.id} checked={chosen} onChange={() => { setPicks((p) => ({ ...p, [g.id]: t.id })); setMsg(""); }} />
                      <TeamLogo team={t} size="sm" />
                      <span className="fp-pick__team"><strong>{t.name}</strong><span className="fp-meta">{t.record.w}-{t.record.l}{t.record.t ? `-${t.record.t}` : ""} · {k === 0 ? "away" : "home"}</span></span>
                      {res && <span className="fp-pick__res">{res === "Won" && <Icon name="check" size="sm" />}{res}</span>}
                    </label>
                  );
                })}
              </div>
              {g.correct !== null && <p className={`fp-pick__grade${g.correct ? " is-right" : ""}`}><Icon name={g.correct ? "correct" : "wrong"} size="sm" />{g.correct ? "Correct pick" : "Missed"}</p>}
              <a className="fp-link-chev fp-link-chev--tap" href={g.matchupHref}>Compare matchup<span className="sr-only">: {g.away.name} at {g.home.name}</span> <Chevron /></a>
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="fp-field" style={{ maxWidth: 420 }}>
        <label className="fp-label" htmlFor="tb">Tiebreaker: total points in {tiebreak.label}</label>
        <input id="tb" className="fp-input" inputMode="numeric" pattern="[0-9]*" value={total} disabled={tiebreak.locked} onChange={(e) => setTotal(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))} placeholder="44" />
        <span className="fp-hint">Only used to break ties in the {weekLabel} standings.</span>
      </div>
      {error && <p className="fp-error" role="alert">{error}</p>}
      {msg && <p className="fp-alert fp-alert--good" role="status">{msg}</p>}
      <div className="fp-btn-row">
        <button type="submit" className="fp-btn fp-btn--primary" disabled={busy || open.length === 0}>{busy ? "Saving…" : open.length === 0 ? "All games have started" : user ? "Save picks" : "Sign in to save picks"}</button>
        <span className="fp-meta">{Object.keys(picks).length} of {games.length} picked</span>
      </div>
    </form>
  );
}

export function LeagueTools({ leagues }: { leagues: { name: string; code: string; members: number }[] }) {
  const { requireAuth } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function create(e: React.FormEvent) {
    e.preventDefault();
    requireAuth("Sign in to start a league.", async () => {
      setBusy(true); setError("");
      try {
        const { league } = await api<{ league: { code: string } }>("/api/v1/leagues", { body: { name } });
        track("league_created", {});
        router.push(`/fanpulse/picks/leagues/${league.code}`);
      } catch (err) { setError(err instanceof ApiError ? err.message : "That didn't work. Try again."); setBusy(false); }
    });
  }
  function join(e: React.FormEvent) {
    e.preventDefault();
    requireAuth("Sign in to join a league.", async () => {
      setBusy(true); setError("");
      try {
        const { league } = await api<{ league: { code: string } }>("/api/v1/leagues/join", { body: { code } });
        track("league_joined", {});
        router.push(`/fanpulse/picks/leagues/${league.code}`);
      } catch (err) { setError(err instanceof ApiError ? err.message : "That didn't work. Try again."); setBusy(false); }
    });
  }
  return (
    <div className="fp-stack-sm">
      {leagues.length > 0 && (
        <ul className="fp-list">
          {leagues.map((l) => <li key={l.code}><a href={`/fanpulse/picks/leagues/${l.code}`}>{l.name}</a> <span className="fp-meta">· {l.members} member{l.members === 1 ? "" : "s"}</span></li>)}
        </ul>
      )}
      <form className="fp-stack-sm" onSubmit={create}>
        <div className="fp-field">
          <label className="fp-label" htmlFor="lg-name">Start a league</label>
          <input id="lg-name" className="fp-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="The Miller Family" />
        </div>
        <div><button type="submit" className="fp-btn" disabled={busy}>Create league</button></div>
      </form>
      <form className="fp-stack-sm" onSubmit={join}>
        <div className="fp-field">
          <label className="fp-label" htmlFor="lg-code">Join with a code</label>
          <input id="lg-code" className="fp-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={9} placeholder="K7M2QX" autoCapitalize="characters" />
        </div>
        <div><button type="submit" className="fp-btn" disabled={busy}>Join league</button></div>
      </form>
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}

export function LeagueMembership({ leagueId, code, name, isMember }: { leagueId: string; code: string; name: string; isMember: boolean }) {
  const { requireAuth } = useAuth();
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  async function copy() {
    // Built on click (not during render) so server and browser render the same HTML.
    const link = `${window.location.origin}/fanpulse/picks/join/${code}`;
    try { await navigator.clipboard.writeText(`Join my Sunday Six league "${name}" on FanPulse: ${link} (code ${code})`); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copy the invite:", `${window.location.origin}/fanpulse/picks/join/${code}`); }
  }
  function join() {
    requireAuth("Sign in to join this league.", async () => {
      try { await api("/api/v1/leagues/join", { body: { code } }); track("league_joined", {}); router.refresh(); }
      catch (err) { setError(err instanceof ApiError ? err.message : "That didn't work. Try again."); }
    });
  }
  async function leave() {
    if (!confirm(`Leave "${name}"? You can join again with the code.`)) return;
    try { await api(`/api/v1/leagues/${leagueId}/leave`, { method: "POST" }); router.push("/fanpulse/picks"); }
    catch (err) { setError(err instanceof ApiError ? err.message : "That didn't work. Try again."); }
  }
  return (
    <div className="fp-stack-sm">
      <p>League code: <strong className="fp-code">{code}</strong></p>
      <div className="fp-btn-row">
        <button type="button" className="fp-btn" onClick={copy}>{copied ? "Invite copied" : "Copy invite"}</button>
        {!isMember && <button type="button" className="fp-btn fp-btn--primary" onClick={join}>Join this league</button>}
        {isMember && <button type="button" className="fp-btn fp-btn--ghost" onClick={leave}>Leave league</button>}
      </div>
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}
