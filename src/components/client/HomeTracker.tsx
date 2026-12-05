"use client";

import { useEffect } from "react";
import { track } from "@/lib/analytics";

/**
 * Home page engagement (Dec 2026 brief, §18): one delegated listener sends `home_cta_clicked` for every link or
 * button the reader uses on the home page, with the section it sits in (`data-track-section`) and a short name
 * (`data-track`, else the link's path). No text the reader typed, no personal data.
 */
export function HomeTracker() {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest("a, button");
      if (!el || !main.contains(el)) return;
      const section = el.closest("[data-track-section]")?.getAttribute("data-track-section") ?? "other";
      const href = el instanceof HTMLAnchorElement ? el.getAttribute("href") ?? "" : "";
      const cta = el.getAttribute("data-track") ?? (href ? href.split("?")[0].slice(0, 80) : (el.getAttribute("type") ?? "button"));
      track("home_cta_clicked", { section, cta, external: href.startsWith("http") });
    };
    main.addEventListener("click", onClick);
    return () => main.removeEventListener("click", onClick);
  }, []);
  return null;
}
