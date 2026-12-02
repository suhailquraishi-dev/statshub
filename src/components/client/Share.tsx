"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";

/**
 * User-initiated sharing only: nothing is posted automatically. Copy the link or
 * open an email draft, or open a share window on Facebook, Reddit or X (ES's
 * biggest social sources).
 */
export function ShareButtons({ path, title, what = "debate", id }: { path: string; title: string; what?: string; id?: string }) {
  const [msg, setMsg] = useState("");
  const url = () => new URL(path, window.location.origin).toString();
  const open = (network: string, href: string) => {
    track("share_clicked", { method: network, network, path, discussion: id });
    window.open(href, "_blank", "noopener,noreferrer,width=640,height=640");
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setMsg("Link copied.");
    } catch {
      setMsg(`Copy this link: ${url()}`);
    }
    track("share_clicked", { method: "copy", network: "copy", path, discussion: id });
  }
  function email() {
    track("share_clicked", { method: "email", network: "email", path, discussion: id });
    window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(`${title}\n\nSee the numbers and have your say on ES FanPulse:\n${url()}`)}`;
  }
  return (
    <div className="fp-btn-row fp-share" role="group" aria-label={`Share this ${what}`}>
      <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={copy}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></svg>
        Copy link
      </button>
      <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={email}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
        Email this {what}
      </button>
      <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => open("facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}>Facebook</button>
      <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => open("reddit", `https://www.reddit.com/submit?url=${encodeURIComponent(url())}&title=${encodeURIComponent(title)}`)}>Reddit</button>
      <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => open("x", `https://x.com/intent/post?url=${encodeURIComponent(url())}&text=${encodeURIComponent(title)}`)}>X</button>
      <span className="fp-meta" role="status">{msg}</span>
    </div>
  );
}
