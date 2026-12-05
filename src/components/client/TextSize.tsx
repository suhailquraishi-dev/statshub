"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";

/** Text size control (NN/g: let readers enlarge text). Scales every rem-based font. */
export const TEXT_SIZES = [
  { id: "md", label: "Standard", sample: "A", scale: 1 },
  { id: "lg", label: "Large", sample: "A+", scale: 1.15 },
  { id: "xl", label: "Extra large", sample: "A++", scale: 1.3 },
] as const;
export type TextSizeId = (typeof TEXT_SIZES)[number]["id"];

export function applyTextSize(id: TextSizeId) {
  const d = document.documentElement;
  if (id === "md") d.removeAttribute("data-text"); else d.setAttribute("data-text", id);
  try { localStorage.setItem("fp-text", id); } catch { /* blocked storage: applies for this visit only */ }
}

/**
 * A− and A+ buttons (Suhail, 5 Dec 2026): each press steps one size (Standard, Large, Extra large). The current
 * size is announced; a button is disabled at its end of the range.
 */
export function TextSize() {
  const [size, setSize] = useState<TextSizeId>("md");
  useEffect(() => {
    const cur = document.documentElement.getAttribute("data-text");
    setSize(cur === "lg" || cur === "xl" ? cur : "md");
  }, []);
  const idx = TEXT_SIZES.findIndex((s) => s.id === size);
  function step(by: -1 | 1) {
    const next = TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, idx + by))];
    if (next.id === size) return;
    applyTextSize(next.id);
    setSize(next.id);
    track("text_size_changed", { size: next.id });
  }
  return (
    <span className="fp-textsize" role="group" aria-label="Adjust text size">
      <button type="button" className="fp-textsize__btn" onClick={() => step(-1)} disabled={idx === 0} aria-label="A− smaller text">
        A<span className="fp-textsize__sign">−</span>
      </button>
      <button type="button" className="fp-textsize__btn fp-textsize__btn--up" onClick={() => step(1)} disabled={idx === TEXT_SIZES.length - 1} aria-label="A+ larger text">
        A<span className="fp-textsize__sign">+</span>
      </button>
      <span className="sr-only" role="status">{`Text size: ${TEXT_SIZES[idx].label}`}</span>
    </span>
  );
}
