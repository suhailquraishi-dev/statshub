"use client";

import { useEffect, useRef, useState } from "react";
import { Type } from "lucide-react";
import { Icon } from "../Icon";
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

export function TextSize() {
  const [size, setSize] = useState<TextSizeId>("md");
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const cur = document.documentElement.getAttribute("data-text");
    setSize(cur === "lg" || cur === "xl" ? cur : "md");
  }, []);
  useEffect(() => {
    const close = (e: MouseEvent | KeyboardEvent) => {
      const el = ref.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) {
        el.open = false;
        if (e instanceof KeyboardEvent) el.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("click", close); document.removeEventListener("keydown", close); };
  }, []);
  function choose(id: TextSizeId) {
    applyTextSize(id);
    setSize(id);
    track("text_size_changed", { size: id });
  }
  return (
    <details className="fp-menu" ref={ref}>
      <summary className="fp-btn fp-btn--ghost fp-btn--sm" aria-label={`Text size: ${TEXT_SIZES.find((s) => s.id === size)!.label}`}>
        <Icon icon={Type} />
        <span className="fp-menu__label">Text size</span>
      </summary>
      <div className="fp-menu__panel" role="radiogroup" aria-label="Text size">
        {TEXT_SIZES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={size === s.id} className="fp-menu__item" onClick={() => choose(s.id)}>
            <span className="fp-menu__sample" style={{ fontSize: `${s.scale}em` }} aria-hidden="true">{s.sample}</span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>
    </details>
  );
}
