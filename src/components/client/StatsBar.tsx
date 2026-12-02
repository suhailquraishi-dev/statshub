"use client";

import type { Period } from "@/lib/data/types";
import { PERIOD_LABEL } from "@/lib/data/metrics";
import { PeriodToggle, usePeriod } from "./Stats";
import { CouchMode } from "./CouchMode";

/** One sticky stats control for the whole matchup page (replaces repeated toggles). */
export function StatsBar({ samples, homeAbbr, awayAbbr, couch = true }: {
  samples: Record<Period, { home: number; away: number }>; homeAbbr: string; awayAbbr: string; couch?: boolean;
}) {
  const { period } = usePeriod();
  const s = samples[period];
  return (
    <div className="fp-statsbar" role="region" aria-label="Stats settings">
      <div className="fp-statsbar__row">
        <PeriodToggle label="Stats period for this page" />
        <p className="fp-statsbar__summary" aria-live="polite">
          <span className="fp-statsbar__label">Showing</span> {PERIOD_LABEL[period]} · {awayAbbr} {s.away} games, {homeAbbr} {s.home} games
        </p>
        {couch && <div className="fp-statsbar__couch"><CouchMode /></div>}
      </div>
    </div>
  );
}
