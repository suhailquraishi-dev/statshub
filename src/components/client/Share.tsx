"use client";

import { useState } from "react";
import { Link2, Mail } from "lucide-react";
import { Icon } from "../Icon";
import { track } from "@/lib/analytics";

/** User-initiated sharing only (no auto-posting). Reddit and Facebook are ES's biggest social sources. */
export function ShareButtons({ path, title, id }: { path: string; title: string; id: string }) {
  const [copied, setCopied] = useState(false);
  const url = () => new URL(path, window.location.origin).toString();
  const open = (network: string, href: string) => {
    track("share_clicked", { discussion: id, network });
    window.open(href, "_blank", "noopener,noreferrer,width=640,height=640");
  };
  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      track("share_clicked", { discussion: id, network: "copy" });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.prompt("Copy this link:", url());
    }
  }
  return (
    <div className="fp-share" role="group" aria-label="Share this question">
      <span className="fp-share__label">Share</span>
      <button type="button" className="fp-btn fp-btn--sm" onClick={copy}><Icon icon={Link2} size="sm" />{copied ? "Link copied" : "Copy link"}</button>
      <button type="button" className="fp-btn fp-btn--sm" onClick={() => open("facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url())}`)}>Facebook</button>
      <button type="button" className="fp-btn fp-btn--sm" onClick={() => open("reddit", `https://www.reddit.com/submit?url=${encodeURIComponent(url())}&title=${encodeURIComponent(title)}`)}>Reddit</button>
      <button type="button" className="fp-btn fp-btn--sm" onClick={() => open("x", `https://x.com/intent/post?url=${encodeURIComponent(url())}&text=${encodeURIComponent(title)}`)}>X</button>
      <button type="button" className="fp-btn fp-btn--sm" onClick={() => { track("share_clicked", { discussion: id, network: "email" }); window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(url())}`; }}><Icon icon={Mail} size="sm" />Email</button>
    </div>
  );
}
