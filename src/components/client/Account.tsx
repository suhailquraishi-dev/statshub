"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";

export function AccountPrefs({ teams, initial }: { teams: { id: string; label: string }[]; initial: { favoriteTeamId: string | null; digestOptIn: boolean } }) {
  const [team, setTeam] = useState(initial.favoriteTeamId ?? "");
  const [digest, setDigest] = useState(initial.digestOptIn);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(""); setError("");
    try {
      await api("/api/v1/me/prefs", { body: { favoriteTeamId: team || null, digestOptIn: digest } });
      if (team && team !== initial.favoriteTeamId) track("favorite_team_set", { team });
      if (digest && !initial.digestOptIn) track("digest_opt_in", {});
      setMsg("Saved.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="fp-stack-sm" onSubmit={save}>
      <div className="fp-field" style={{ maxWidth: 420 }}>
        <label className="fp-label" htmlFor="ac-team">My team</label>
        <select id="ac-team" className="fp-select" value={team} onChange={(e) => { setTeam(e.target.value); setMsg(""); }}>
          <option value="">No team chosen</option>
          {teams.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </select>
        <span className="fp-hint">Your home page and weekly email put this team first.</span>
      </div>
      <label className="fp-check">
        <input type="checkbox" checked={digest} onChange={(e) => { setDigest(e.target.checked); setMsg(""); }} />
        <span><strong>Weekly FanPulse email</strong><br /><span className="fp-meta">Your team&apos;s results and report card, your Sunday Six standing, your puzzle streak and replies to discussions you follow. Plus a Saturday reminder if you haven&apos;t made your picks. Separate from ES newsletters; turn it off any time.</span></span>
      </label>
      {error && <p className="fp-error" role="alert">{error}</p>}
      {msg && <p className="fp-alert fp-alert--good" role="status">{msg}</p>}
      <div><button type="submit" className="fp-btn fp-btn--primary" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button></div>
    </form>
  );
}

export function UnsubscribeButton({ token }: { token: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  const [error, setError] = useState("");
  async function go() {
    setState("busy");
    try { await api("/api/v1/unsubscribe", { body: { t: token } }); setState("done"); }
    catch (err) { setError(err instanceof ApiError ? err.message : "That didn't work. Try again."); setState("error"); }
  }
  if (state === "done") return <p className="fp-alert fp-alert--good" role="status">You&apos;re unsubscribed from the weekly FanPulse email. You can turn it back on from your account page.</p>;
  return (
    <div className="fp-stack-sm">
      <div><button type="button" className="fp-btn fp-btn--primary" onClick={go} disabled={state === "busy"}>Unsubscribe from the weekly email</button></div>
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}
