"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PollResults } from "@/lib/store/types";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { Results } from "./Poll";

/** Host page hostname (the ES article), for analytics only. */
function hostPage(): string {
  try { return document.referrer ? new URL(document.referrer).hostname : "direct"; } catch { return "unknown"; }
}

/**
 * Wraps an embed: tells the host page our height (so the iframe never shows a
 * scrollbar or jumps) and records the view.
 */
export function EmbedFrame({ kind, id, children }: { kind: string; id: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fid = new URLSearchParams(window.location.search).get("fid") ?? "";
    const send = () => {
      const h = Math.ceil(ref.current?.getBoundingClientRect().height ?? document.body.scrollHeight);
      // Height is not sensitive; the loader checks that the message came from our origin.
      window.parent?.postMessage({ type: "fanpulse:resize", fid, height: h }, "*");
    };
    send();
    const ro = new ResizeObserver(send);
    if (ref.current) ro.observe(ref.current);
    track("embed_viewed", { embed: kind, discussion: id, host: hostPage() });
    return () => ro.disconnect();
  }, [kind, id]);
  return <div ref={ref} className="fp-embed">{children}</div>;
}

export function EmbedLink({ href, label, kind, id }: { href: string; label: string; kind: string; id: string }) {
  return (
    <a className="fp-embed__cta" href={href} target="_blank" rel="noopener" onClick={() => track("embed_clickthrough", { embed: kind, discussion: id, host: hostPage() })}>
      {label}<span className="sr-only"> (opens ES FanPulse in a new tab)</span>
    </a>
  );
}

/** Opens FanPulse sign-in in a small window; resolves when that window reports success. */
function signInPopup(): Promise<boolean> {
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

/** The poll inside an ES article. Votes count once per FanPulse account, same as on the site. */
export function EmbedPoll({ discussionId, question, initial, locked, kind }: {
  discussionId: string; question: string; initial: PollResults; locked: boolean; kind: "matchup" | "verdict";
}) {
  const [poll, setPoll] = useState(initial);
  const [choice, setChoice] = useState<string | null>(initial.myVote);
  const [showResults, setShowResults] = useState(!!initial.myVote || locked);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const name = useId();

  async function send(): Promise<"ok" | "signin" | "error"> {
    try {
      const { poll: p } = await api<{ poll: PollResults }>(`/api/v1/polls/${initial.pollId}/vote`, { body: { optionId: choice, channel: "embed" } });
      setPoll(p);
      setShowResults(true);
      track("embed_voted", { embed: kind, discussion: discussionId, host: hostPage() });
      return "ok";
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return "signin";
      setError(err instanceof ApiError ? err.message : "Your vote didn't go through. Try again.");
      return "error";
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!choice) { setError("Pick an answer first."); return; }
    setBusy(true);
    setError("");
    let r = await send();
    if (r === "signin") {
      setError("");
      const ok = await signInPopup();
      if (ok) r = await send();
      else setError("Sign in to count your vote. One vote per account keeps results fair.");
    }
    setBusy(false);
  }

  if (showResults) {
    return (
      <div className="fp-stack-sm">
        <Results poll={poll} />
        {!locked && <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => setShowResults(false)}>{poll.myVote ? "Change my vote" : "Back to voting"}</button>}
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="fp-stack-sm" noValidate>
      <fieldset className="fp-poll">
        <legend className="sr-only">{question}</legend>
        {poll.options.map((o) => (
          <label key={o.id} className="fp-poll__opt">
            <input type="radio" name={name} value={o.id} checked={choice === o.id} onChange={() => { setChoice(o.id); setError(""); }} />
            <span>{o.label}</span>
          </label>
        ))}
      </fieldset>
      {error && <p className="fp-error" role="alert">{error}</p>}
      <div className="fp-btn-row">
        <button type="submit" className="fp-btn fp-btn--primary" disabled={busy}>{busy ? "Saving…" : poll.myVote ? "Update vote" : "Vote"}</button>
        <button type="button" className="fp-btn fp-btn--ghost" onClick={() => setShowResults(true)}>See results</button>
      </div>
    </form>
  );
}

/** Runs inside the sign-in popup once signed in: tell the embed, then close. */
export function SignedInNotifier() {
  const [closed, setClosed] = useState(false);
  useEffect(() => {
    if (window.opener) {
      window.opener.postMessage({ type: "fanpulse:signed-in" }, window.location.origin);
      window.setTimeout(() => { window.close(); setClosed(true); }, 300);
    }
  }, []);
  return <p role="status">You&apos;re signed in.{closed ? "" : " You can close this window and go back to the article."}</p>;
}
