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
    <main id="main" className="fp-main fp-inner">
      <div className="fp-container">
        <div className="fp-card fp-empty" role="alert">
          <h1 className="fp-page-title fp-page-title--sm">Couldn&apos;t load this page</h1>
          <p>The stats service may be down. Your votes and comments are safe. Try again in a minute.</p>
          <div className="fp-btn-row" style={{ justifyContent: "center" }}>
            <button type="button" className="fp-btn fp-btn--primary" onClick={reset}>Try again</button>
            <Link href="/fanpulse" className="fp-btn fp-btn--ghost">This week&apos;s games</Link>
          </div>
          {error.digest && <p className="fp-hint">Reference: {error.digest}</p>}
        </div>
      </div>
    </main>
  );
}
