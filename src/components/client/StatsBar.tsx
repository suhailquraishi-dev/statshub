"use client";

import type { Period } from "@/lib/data/types";
import { PeriodToggle, usePeriod } from "./Stats";

/** One sticky stats control for the whole matchup page (replaces repeated toggles). */
export function StatsBar({ samples, homeAbbr, awayAbbr }: {
  samples: Record<Period, { home: number; away: number }>; homeAbbr: string; awayAbbr: string;
}) {
  const { period } = usePeriod();
  const s = samples[period];
  return (
    <div className="fp-statsbar" role="region" aria-label="Stats settings">
      <div className="fp-statsbar__row">
        <PeriodToggle label="Stats period for this page" />
        <p className="fp-statsbar__summary" aria-live="polite">
          {awayAbbr} {s.away} games, {homeAbbr} {s.home} games
        </p>
      </div>
    </div>
  );
}
