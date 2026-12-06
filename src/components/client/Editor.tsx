"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiError } from "@/lib/client-api";
import { Chevron } from "@/components/Chevron";
import type { Signal } from "@/lib/stats/signals";
import type { CommentStatus, DiscussionStatus } from "@/lib/store/types";

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(url: string, body: unknown) {
    setBusy(true);
    setError("");
    try {
      await api(url, { body });
      router.refresh();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't work. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, run };
}

export function DiscussionActions({ id, status, featured }: { id: string; status: DiscussionStatus; featured: boolean }) {
  const { busy, error, run } = useAction();
  const act = (action: string) => run(`/api/v1/editor/discussions/${id}`, { action });
  const [verdict, setVerdict] = useState("");
  return (
    <div className="fp-stack-sm">
      <div className="fp-btn-row">
        {status === "pending" && <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("approve_discussion")}>Approve and publish</button>}
        {status === "published" && !featured && <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("feature")}>Feature</button>}
        {featured && <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("unfeature")}>Unfeature</button>}
        {status === "published" && <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("lock")}>Close</button>}
        {status === "locked" && <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("unlock")}>Reopen</button>}
        <button className="fp-btn fp-btn--sm fp-btn--danger" disabled={busy} onClick={() => act("archive")}>{status === "pending" ? "Reject" : "Archive"}</button>
      </div>
      {(status === "published" || status === "locked") && (
        <details className="fp-details">
          <summary>Postgame verdict <Chevron direction="down" /></summary>
          <form className="fp-stack-sm" onSubmit={async (e) => { e.preventDefault(); if (await run(`/api/v1/editor/discussions/${id}`, { action: "verdict", text: verdict })) setVerdict(""); }}>
            <div className="fp-field">
              <label className="fp-label" htmlFor={`verdict-${id}`}>How did the question play out? (20 to 600 characters)</label>
              <textarea id={`verdict-${id}`} className="fp-textarea" value={verdict} maxLength={600} onChange={(e) => setVerdict(e.target.value)} />
            </div>
            <div><button type="submit" className="fp-btn fp-btn--sm" disabled={busy}>Publish verdict</button></div>
          </form>
        </details>
      )}
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}

export function CommentActions({ commentId, status }: { commentId: string; status: CommentStatus }) {
  const { busy, error, run } = useAction();
  const act = (action: string) => run(`/api/v1/editor/comments/${commentId}`, { action });
  return (
    <div className="fp-stack-sm">
      <div className="fp-btn-row">
        <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("restore_comment")}>{status === "held" ? "Approve" : "Keep"}</button>
        <button className="fp-btn fp-btn--sm" disabled={busy} onClick={() => act("hide_comment")}>Hide</button>
        <button className="fp-btn fp-btn--sm fp-btn--danger" disabled={busy} onClick={() => act("remove_comment")}>Remove</button>
        <button className="fp-btn fp-btn--sm fp-btn--danger" disabled={busy} onClick={() => { if (confirm("Suspend this member? Their comment is removed and they can no longer post.")) act("suspend_user"); }}>Suspend member</button>
      </div>
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}

export function SignalDraft({ signal, matchupLabel }: { signal: Signal; matchupLabel: string }) {
  const { busy, error, run } = useAction();
  const [done, setDone] = useState(false);
  return (
    <div className="fp-stack-sm">
      <p>{signal.summary}</p>
      <p className="fp-meta">{matchupLabel} | Change {Math.round(signal.relChange * 100)}% | Draft: “{signal.draftQuestion}”</p>
      {done ? <p className="fp-meta" role="status">Draft added to the approval list.</p> : (
        <div>
          <button className="fp-btn fp-btn--sm" disabled={busy} onClick={async () => {
            if (await run("/api/v1/editor/discussions", { gameId: signal.gameId, question: signal.draftQuestion, context: signal.summary, options: signal.draftOptions, statCodes: [signal.metricCode], period: "last5", source: "signal" })) setDone(true);
          }}>Create draft</button>
        </div>
      )}
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}

export function CreateDiscussion({ games }: { games: { id: string; label: string }[] }) {
  const { busy, error, run } = useAction();
  const [sent, setSent] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await run("/api/v1/editor/discussions", {
      gameId: f.get("gameId"), question: f.get("question"), context: f.get("context"),
      options: [f.get("o1"), f.get("o2"), f.get("o3"), f.get("o4")].map((x) => String(x ?? "")),
    });
    if (!ok) return;
    form.reset();
    setSent(true);
  }
  return (
    <form className="fp-stack-sm" onSubmit={submit} onChange={() => setSent(false)}>
      <div className="fp-field">
        <label className="fp-label" htmlFor="nd-game">Matchup</label>
        <select id="nd-game" name="gameId" className="fp-select">{games.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}</select>
      </div>
      <div className="fp-field">
        <label className="fp-label" htmlFor="nd-q">Question</label>
        <input id="nd-q" name="question" className="fp-input" maxLength={160} placeholder="Which defense would you rather have in January?" />
        <span className="fp-hint">Neutral wording that allows more than one reasonable answer.</span>
      </div>
      <div className="fp-field">
        <label className="fp-label" htmlFor="nd-c">What the numbers say</label>
        <textarea id="nd-c" name="context" className="fp-textarea" placeholder="Last 5 games: Mariners allow 17.2 points per game, Hawks 22.8." />
        <span className="fp-hint">Use only numbers shown on the matchup page, with the period and sample size.</span>
      </div>
      <fieldset className="fp-poll">
        <legend className="fp-label">Answer choices (2 to 4)</legend>
        {[1, 2, 3, 4].map((n) => <input key={n} name={`o${n}`} className="fp-input" aria-label={`Choice ${n}${n > 2 ? " (optional)" : ""}`} placeholder={n > 2 ? "Optional" : `Choice ${n}`} />)}
      </fieldset>
      {error && <p className="fp-error" role="alert">{error}</p>}
      {sent && !error && <p className="fp-alert fp-alert--good" role="status">Draft saved. Approve it above to publish.</p>}
      <div><button className="fp-btn" type="submit" disabled={busy}>Save as draft</button></div>
    </form>
  );
}

export function CreateVerdict({ teams, hosts }: { teams: { id: string; label: string }[]; hosts: string[] }) {
  const { busy, error, run } = useAction();
  const [sent, setSent] = useState(false);
  const [facts, setFacts] = useState([{ text: "", sourceUrl: "" }]);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const ok = await run("/api/v1/editor/verdicts", {
      question: f.get("question"), context: f.get("context"), sourceUrl: f.get("sourceUrl"),
      facts, options: [f.get("v1"), f.get("v2"), f.get("v3"), f.get("v4")].map((x) => String(x ?? "")),
      teamIds: f.getAll("teamIds").map(String), attest: f.get("attest") === "on",
    });
    if (!ok) return;
    form.reset();
    setFacts([{ text: "", sourceUrl: "" }]);
    setSent(true);
  }
  const setFact = (i: number, k: "text" | "sourceUrl", v: string) => setFacts((list) => list.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <form className="fp-stack-sm" onSubmit={submit} onChange={() => setSent(false)}>
      <div className="fp-grid-2" style={{ gap: 12 }}>
        <div className="fp-field">
          <label className="fp-label" htmlFor="nv-q">Question</label>
          <input id="nv-q" name="question" className="fp-input" maxLength={160} placeholder="Was the league right to fine him for that hit?" />
          <span className="fp-hint">About an action, a rule or a decision. Neutral wording.</span>
        </div>
        <div className="fp-field">
          <label className="fp-label" htmlFor="nv-src">ES article link</label>
          <input id="nv-src" name="sourceUrl" type="url" inputMode="url" className="fp-input" placeholder="https://www.essentiallysports.com/…" />
          <span className="fp-hint">Must be on {hosts.join(", ")}.</span>
        </div>
      </div>
      <div className="fp-field">
        <label className="fp-label" htmlFor="nv-ctx">Short intro (optional)</label>
        <input id="nv-ctx" name="context" className="fp-input" maxLength={240} placeholder="What happened, in one sentence." />
      </div>
      <fieldset className="fp-poll">
        <legend className="fp-label">The facts (1 to 4), each with its source</legend>
        {facts.map((x, i) => (
          <div key={i} className="fp-grid-2" style={{ gap: 8 }}>
            <input className="fp-input" aria-label={`Fact ${i + 1}`} value={x.text} onChange={(e) => setFact(i, "text", e.target.value)} maxLength={280} placeholder="What the rulebook or the league said" />
            <input className="fp-input" aria-label={`Source link for fact ${i + 1}`} type="url" inputMode="url" value={x.sourceUrl} onChange={(e) => setFact(i, "sourceUrl", e.target.value)} placeholder="https://… source" />
          </div>
        ))}
        <div className="fp-btn-row">
          {facts.length < 4 && <button type="button" className="fp-btn fp-btn--sm" onClick={() => setFacts((l) => [...l, { text: "", sourceUrl: "" }])}>Add a fact</button>}
          {facts.length > 1 && <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => setFacts((l) => l.slice(0, -1))}>Remove last fact</button>}
        </div>
      </fieldset>
      <fieldset className="fp-poll">
        <legend className="fp-label">Verdict choices (2 to 4)</legend>
        <div className="fp-grid-2" style={{ gap: 8 }}>
          {[1, 2, 3, 4].map((n) => <input key={n} name={`v${n}`} className="fp-input" aria-label={`Choice ${n}${n > 2 ? " (optional)" : ""}`} placeholder={n === 1 ? "Fair call" : n === 2 ? "Too harsh" : "Optional"} />)}
        </div>
      </fieldset>
      <fieldset className="fp-poll">
        <legend className="fp-label">Teams involved (optional)</legend>
        <div className="fp-btn-row">
          {teams.map((t) => <label key={t.id} className="fp-check" style={{ minHeight: 44 }}><input type="checkbox" name="teamIds" value={t.id} /> {t.label}</label>)}
        </div>
      </fieldset>
      <label className="fp-check">
        <input type="checkbox" name="attest" />
        <span>This is about actions, rules or decisions, not anyone&apos;s character. It doesn&apos;t involve family members or private people.</span>
      </label>
      {error && <p className="fp-error" role="alert">{error}</p>}
      {sent && !error && <p className="fp-alert fp-alert--good" role="status">Verdict saved as a draft. Approve it above to publish.</p>}
      <div><button className="fp-btn" type="submit" disabled={busy}>Save verdict as draft</button></div>
    </form>
  );
}

interface DistItem { id: string; question: string; path: string; options: { id: string; label: string }[] }

export function DistributionTools({ discussions }: { discussions: DistItem[] }) {
  const [id, setId] = useState(discussions[0]?.id ?? "");
  const [origin, setOrigin] = useState("");
  const [copied, setCopied] = useState(false);
  const [format, setFormat] = useState<"json" | "csv">("json");
  const [text, setText] = useState("");
  const [name, setName] = useState("The Huddle");
  const [result, setResult] = useState("");
  const { busy, error, run } = useAction();
  useEffect(() => setOrigin(window.location.origin), []);
  const d = discussions.find((x) => x.id === id);
  if (!d) return <p className="fp-meta">Publish a question or verdict first.</p>;
  const snippet = `<script async src="${origin}/embed.js"></script>\n<div class="fanpulse-embed" data-src="${origin}/embed/poll/${d.id}" data-height="460"></div>`;
  async function copy() {
    try { await navigator.clipboard.writeText(snippet); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copy the embed code:", snippet); }
  }
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFormat(f.name.toLowerCase().endsWith(".csv") ? "csv" : "json");
    setText(await f.text());
  }
  async function importResults(e: React.FormEvent) {
    e.preventDefault();
    setResult("");
    const ok = await run(`/api/v1/editor/discussions/${d!.id}/newsletter`, { format, text, channelLabel: name });
    if (ok) { setResult(`Imported. Newsletter results now show on the question as "Newsletter readers (${name})".`); setText(""); }
  }
  return (
    <div className="fp-stack-sm">
      <div className="fp-field">
        <label className="fp-label" htmlFor="dt-d">Question or verdict</label>
        <select id="dt-d" className="fp-select" value={id} onChange={(e) => { setId(e.target.value); setResult(""); }}>
          {discussions.map((x) => <option key={x.id} value={x.id}>{x.question}</option>)}
        </select>
      </div>
      <div className="fp-grid-2">
        <div className="fp-stack-sm">
          <h3 className="fp-card-title">Embed in an ES article</h3>
          <label className="fp-label" htmlFor="dt-code">Embed code</label>
          <textarea id="dt-code" className="fp-textarea" readOnly value={snippet} rows={4} style={{ fontSize: "0.875rem" }} />
          <div className="fp-btn-row">
            <button type="button" className="fp-btn fp-btn--sm" onClick={copy}>{copied ? "Copied" : "Copy embed code"}</button>
            <a className="fp-btn fp-btn--sm fp-btn--ghost" href={`/embed/poll/${d.id}`} target="_blank" rel="noreferrer">Preview embed</a>
          </div>
          <p className="fp-hint">Or paste the question&apos;s link into WordPress once FanPulse is added as an oEmbed provider: {origin}{d.path}</p>
        </div>
        <form className="fp-stack-sm" onSubmit={importResults}>
          <h3 className="fp-card-title">Newsletter poll results</h3>
          <div className="fp-field">
            <label className="fp-label" htmlFor="dt-nl">Newsletter name</label>
            <input id="dt-nl" className="fp-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
          </div>
          <div className="fp-field">
            <label className="fp-label" htmlFor="dt-file">beehiiv export (JSON or CSV)</label>
            <input id="dt-file" type="file" accept=".json,.csv,application/json,text/csv" className="fp-input" onChange={onFile} style={{ paddingTop: 10 }} />
          </div>
          <div className="fp-field">
            <label className="fp-label" htmlFor="dt-text">Or paste it</label>
            <textarea id="dt-text" className="fp-textarea" value={text} onChange={(e) => { setText(e.target.value); setFormat(e.target.value.trim().startsWith("{") ? "json" : "csv"); }} rows={4} placeholder='{"id":"poll_…","choices":[{"label":"Yes","votes":120}]}' style={{ fontSize: "0.875rem" }} />
            <span className="fp-hint">Choices are matched to this question&apos;s answers by name: {d.options.map((o) => o.label).join(" / ")}. Others show as &ldquo;Other answers&rdquo;. Only totals are kept.</span>
          </div>
          {error && <p className="fp-error" role="alert">{error}</p>}
          {result && <p className="fp-alert fp-alert--good" role="status">{result}</p>}
          <div><button type="submit" className="fp-btn fp-btn--sm" disabled={busy || !text.trim()}>Import results</button></div>
        </form>
      </div>
    </div>
  );
}

export function RegeneratePuzzle({ date }: { date: string }) {
  const { busy, error, run } = useAction();
  return (
    <div className="fp-stack-sm">
      <div><button type="button" className="fp-btn fp-btn--sm" disabled={busy} onClick={() => run(`/api/v1/editor/puzzles/${date}/regenerate`, {})}>Make a different puzzle for this day</button></div>
      {error && <p className="fp-error" role="alert">{error}</p>}
    </div>
  );
}

export function RunJobButton({ job, label }: { job: string; label: string }) {
  const { busy, error, run } = useAction();
  return (
    <span className="fp-stack-sm">
      <button type="button" className="fp-btn fp-btn--sm" disabled={busy} onClick={() => run(`/api/v1/editor/jobs/${job}`, {})}>{label}</button>
      {error && <span className="fp-error" role="alert">{error}</span>}
    </span>
  );
}
