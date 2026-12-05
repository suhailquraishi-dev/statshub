"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Team } from "@/lib/data/types";
import { TeamLogo } from "@/components/TeamLogo";

type LogoTeam = Pick<Team, "id" | "abbr" | "colors" | "logoUrl">;

const SHOWN = 4;
const STEP_MS = 2600;

/**
 * Home masthead: four overlapping team logos that cycle through every team. Each step the row
 * moves one place left, the first logo leaves and a new one arrives, and each ring takes its
 * team's colour. Decorative (the link beside it names the destination). It holds still for
 * readers who ask for reduced motion, while the pointer is over it and while the tab is hidden.
 */
export function TeamCluster({ teams }: { teams: LogoTeam[] }) {
  const [start, setStart] = useState(0);
  const paused = useRef(false);
  const n = teams.length;

  useEffect(() => {
    if (n <= SHOWN) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      if (paused.current || document.hidden) return;
      setStart((s) => (s + 1) % n);
    }, STEP_MS);
    return () => window.clearInterval(id);
  }, [n]);

  if (n === 0) return null;
  // One extra on each side: the logo that just left and the one about to arrive.
  const slots = n > SHOWN ? [-1, 0, 1, 2, 3, 4] : teams.map((_, i) => i);

  return (
    <span
      className="fp-cluster"
      aria-hidden="true"
      onPointerEnter={() => { paused.current = true; }}
      onPointerLeave={() => { paused.current = false; }}
    >
      {slots.map((slot) => {
        const t = teams[(((start + slot) % n) + n) % n];
        const off = slot < 0 || slot >= SHOWN;
        return (
          <span
            key={t.id}
            className={`fp-cluster__item${off ? " is-off" : ""}`}
            style={{ "--slot": Math.min(Math.max(slot, 0), SHOWN - 1), "--ring": t.colors[0], zIndex: slot + 2 } as CSSProperties}
          >
            <TeamLogo team={t} size="md" />
          </span>
        );
      })}
    </span>
  );
}
