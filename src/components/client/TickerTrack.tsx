"use client";

import { useState, type ReactNode } from "react";

/**
 * The moving part of the week ticker: the list of games drifts left in a loop (a second,
 * hidden-from-assistive-tech copy follows it so the loop has no gap). It stops under the pointer,
 * while a link in it has keyboard focus, and from the Pause button. With reduced motion it does
 * not move at all and becomes a plain sideways list.
 */
export function TickerTrack({ children, seconds }: { children: ReactNode; seconds: number }) {
  const [paused, setPaused] = useState(false);
  return (
    <>
      <div className="fp-tick__view" data-paused={paused ? "" : undefined}>
        <div className="fp-tick__track" style={{ animationDuration: `${seconds}s` }}>
          <ul className="fp-tick__list">{children}</ul>
          <ul className="fp-tick__list fp-tick__list--copy" aria-hidden="true" inert>{children}</ul>
        </div>
      </div>
      <button type="button" className="fp-tick__pause" onClick={() => setPaused((v) => !v)}>
        {paused ? "Play" : "Pause"}<span className="sr-only"> the scores ticker</span>
      </button>
    </>
  );
}
