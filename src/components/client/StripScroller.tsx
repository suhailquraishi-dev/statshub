"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Chevron } from "../Chevron";

/**
 * The scrolling part of the week ticker. Opens on the game being read (or the next game to kick off),
 * and gives mouse users two buttons, since a sideways list with no scrollbar is easy to miss.
 */
export function StripScroller({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const here = el.querySelector<HTMLElement>('[aria-current="page"]')?.closest("li") ?? null;
    const target = here ?? el.querySelector<HTMLElement>("li[data-next]");
    if (target) el.scrollLeft = Math.max(0, target.offsetLeft - (here ? (el.clientWidth - target.offsetWidth) / 2 : 0));
    const update = () => setEdge({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
    el.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => { el.removeEventListener("scroll", update); ro.disconnect(); };
  }, []);

  function move(dir: 1 | -1) {
    const el = ref.current;
    if (!el) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: calm ? "auto" : "smooth" });
  }

  return (
    <div className="fp-strip__scroll">
      <button type="button" className="fp-strip__nav fp-strip__nav--prev" aria-label="Earlier games" disabled={edge.start} onClick={() => move(-1)}><Chevron direction="left" /></button>
      <ul ref={ref} className="fp-strip__list">{children}</ul>
      <button type="button" className="fp-strip__nav fp-strip__nav--next" aria-label="Later games" disabled={edge.end} onClick={() => move(1)}><Chevron /></button>
    </div>
  );
}
