import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="fp-main fp-inner">
      <div className="fp-container">
        <div className="fp-card fp-empty">
          <h1 className="fp-page-title fp-page-title--sm">Page not found</h1>
          <p>The matchup or discussion may have moved or been archived.</p>
          <Link href="/fanpulse" className="fp-btn fp-btn--primary">This week&apos;s games</Link>
        </div>
      </div>
    </main>
  );
}
