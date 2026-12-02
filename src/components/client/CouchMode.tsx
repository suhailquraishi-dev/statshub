"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Tv } from "lucide-react";
import { Icon } from "../Icon";
import { track } from "@/lib/analytics";

const REFRESH_MS = 60_000;

/**
 * Couch mode: bigger type, one column and stats that refresh every minute,
 * for following a game on a tablet or TV. Lasts for this page only.
 */
export function CouchMode() {
  const router = useRouter();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const d = document.documentElement;
    if (on) d.setAttribute("data-couch", "on"); else d.removeAttribute("data-couch");
    return () => d.removeAttribute("data-couch");
  }, [on]);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [on, router]);
  return (
    <button type="button" className="fp-btn fp-btn--sm" aria-pressed={on} onClick={() => { setOn((v) => !v); if (!on) track("couch_mode_on", {}); }}>
      <Icon icon={Tv} />
      {on ? "Exit couch mode" : "Couch mode"}
    </button>
  );
}
