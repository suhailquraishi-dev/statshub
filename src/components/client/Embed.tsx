"use client";

import { useEffect, useRef, useState } from "react";
import type { PollResults } from "@/lib/store/types";
import { track } from "@/lib/analytics";
import { Poll, type PollTeam } from "./Poll";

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
      {label}<span className="sr-only"> (opens FanPulse in a new tab)</span>
    </a>
  );
}

/** The poll inside an ES article: the same Poll as the site (same states, same one-vote-per-account rule). */
export function EmbedPoll({ discussionId, question, initial, locked, kind, teams, signedIn }: {
  discussionId: string; question: string; initial: PollResults; locked: boolean; kind: "matchup" | "verdict"; teams?: PollTeam[]; signedIn: boolean;
}) {
  return <Poll channel="embed" discussionId={discussionId} question={question} initial={initial} locked={locked} gameId="" kind={kind} teams={teams} signedIn={signedIn} />;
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
