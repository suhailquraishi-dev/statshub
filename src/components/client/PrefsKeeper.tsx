"use client";

import { useEffect } from "react";

/** Re-applies the reader's saved text size on the <html> element. The site is light mode only. */
export function applySavedPrefs() {
  const d = document.documentElement;
  try {
    const s = localStorage.getItem("fp-text");
    if (s === "lg" || s === "xl") d.setAttribute("data-text", s); else d.removeAttribute("data-text");
  } catch {
    /* storage blocked: standard size */
  }
}

/**
 * Applies the saved text size after hydration (no pre-paint script: it caused
 * hydration warnings). If React ever re-renders the document after a recovered
 * hydration error, this restores the attribute. Rendered first in <body>.
 */
export function PrefsKeeper() {
  useEffect(() => {
    applySavedPrefs();
  }, []);
  return null;
}
