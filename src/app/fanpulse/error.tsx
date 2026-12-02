"use client";

import { useEffect } from "react";
import Link from "next/link";

/**
 * Friendly error state with one way forward. Details go to the console, not the reader.
 * Most often the stats service could not be reached and there is no earlier copy.
 */
export default function FanPulseError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main id="main" className="fp-main">
      <div className="fp-container">
        <div className="fp-card fp-empty" role="alert">
          <h1 className="fp-page-title fp-page-title--sm">Something went wrong on our side</h1>
          <p>The page didn&apos;t load. The stats service may be unavailable right now. Your votes and comments are safe. Please try again in a minute.</p>
          <div className="fp-btn-row" style={{ justifyContent: "center" }}>
            <button type="button" className="fp-btn fp-btn--primary" onClick={reset}>Try again</button>
            <Link href="/fanpulse" className="fp-btn fp-btn--ghost">Go to this week&apos;s games</Link>
          </div>
          {error.digest && <p className="fp-hint">Reference: {error.digest}</p>}
        </div>
      </div>
    </main>
  );
}
