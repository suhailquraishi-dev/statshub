"use client";

import { useEffect } from "react";

/** Re-applies the reader's saved theme and text size on the <html> element. */
export function applySavedPrefs() {
  const d = document.documentElement;
  try {
    let t = localStorage.getItem("fp-theme");
    if (t !== "light" && t !== "dark") t = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    d.setAttribute("data-theme", t);
    const s = localStorage.getItem("fp-text");
    if (s === "lg" || s === "xl") d.setAttribute("data-text", s); else d.removeAttribute("data-text");
  } catch {
    if (!d.getAttribute("data-theme")) d.setAttribute("data-theme", "light");
  }
}

/**
 * The boot script applies preferences before first paint. If React ever has to
 * re-render the document (a recovered hydration error), it drops those
 * attributes; this restores them so a dark-mode or large-text reader is never
 * switched back to the defaults. Rendered first in <body> so it runs first.
 */
export function PrefsKeeper() {
  useEffect(() => {
    applySavedPrefs();
  }, []);
  return null;
}
