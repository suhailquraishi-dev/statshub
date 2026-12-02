import Link from "next/link";
import { getProvider } from "@/lib/data/provider";
import type { User } from "@/lib/store/types";
import { AuthButton } from "./client/AuthProvider";
import { ThemeToggle } from "./client/ThemeToggle";
import { TextSize } from "./client/TextSize";
import { OfflineNotice } from "./client/Offline";
import { ShieldCheck } from "lucide-react";
import { Icon } from "./Icon";

export function BrandMark() {
  // ES mark from the ES design system (read-only copy in public/brand/).
  return <img className="fp-brand__mark" src="/brand/es-mark.svg" alt="" width={42} height={36} />;
}

export type NavKey = "home" | "editor" | "verdicts" | "daily" | "picks" | "account";

export function SiteHeader({ user, current }: { user: User | null; current?: NavKey }) {
  return (
    <header className="fp-header">
      <div className="fp-container fp-header__row">
        <Link href="/fanpulse" className="fp-brand">
          <BrandMark />
          <span className="fp-brand__name"><span>FanPulse</span><span className="fp-brand__sub">NFL stats and fan debate</span></span>
        </Link>
        <nav className="fp-nav" aria-label="Main">
          <Link href="/fanpulse" aria-current={current === "home" ? "page" : undefined}>Matchups</Link>
          <Link href="/fanpulse/verdicts" aria-current={current === "verdicts" ? "page" : undefined}>Verdicts</Link>
          <Link href="/fanpulse/daily" aria-current={current === "daily" ? "page" : undefined}>Daily</Link>
          <Link href="/fanpulse/picks" aria-current={current === "picks" ? "page" : undefined}>Picks</Link>
          {user?.role === "editor" && <Link href="/fanpulse/editor" aria-current={current === "editor" ? "page" : undefined}>Editor tools</Link>}
        </nav>
        <div className="fp-header__tools">
          <TextSize />
          <ThemeToggle />
          <AuthButton />
        </div>
      </div>
    </header>
  );
}

export function SiteChrome({ user, current }: { user: User | null; current?: NavKey }) {
  return (
    <>
      <SiteHeader user={user} current={current} />
      <OfflineNotice />
      <DemoBanner />
    </>
  );
}

export function DemoBanner() {
  if (!getProvider().isDemo) return null;
  return (
    <div className="fp-demo" role="note">
      <div className="fp-container">
        <strong>Demo data.</strong>
        <span>Teams, players and numbers on this prototype are fictional. A licensed stats provider replaces them before launch.</span>
      </div>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="fp-footer">
      <div className="fp-container">
        <p>ES FanPulse prototype · an EssentiallySports concept. Evidence cards show statistics; they are not editorial endorsements.</p>
        <p>Not a betting, fantasy or gambling product.</p>
        <p className="fp-btn-row"><Link href="/fanpulse/glossary">What the stats mean</Link><span aria-hidden="true">·</span><Link href="/fanpulse/privacy">Your data</Link></p>
      </div>
    </footer>
  );
}

function ago(iso: string, now: number) {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h < 24) return m ? `${h} hr ${m} min ago` : `${h} hr ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export function Freshness({ period, explain = true }: { period?: string; explain?: boolean }) {
  const f = getProvider().freshness();
  // eslint-disable-next-line react-hooks/purity -- server render time is the reference point
  const now = Date.now();
  const stale = now - Date.parse(f.ingestedAt) > f.staleAfterMinutes * 60000;
  const at = new Date(f.ingestedAt);
  const line = (
    <p className="fp-fresh">
      {period && <span>{period}</span>}
      {period && <span aria-hidden="true">·</span>}
      <span>Updated <time dateTime={f.ingestedAt} title={at.toUTCString()}>{ago(f.ingestedAt, now)}</time></span>
      <span aria-hidden="true">·</span>
      <span>Source: {f.source}</span>
      {stale && <span className="fp-fresh__stale" role="status">Stats may be out of date. We&apos;re checking for an update.</span>}
    </p>
  );
  if (!explain) return line;
  return (
    <div className="fp-stack-sm" style={{ gap: 4 }}>
      {line}
      <details className="fp-trust">
        <summary><Icon icon={ShieldCheck} size="sm" /> How we get these numbers</summary>
        <div className="fp-trust__body">
          <ul>
            <li><strong>Source:</strong> {f.source}{getProvider().isDemo ? " (sample data with fictional teams for this prototype)" : ""}.</li>
            <li><strong>Refresh:</strong> checked every 10 minutes. If the numbers are more than {Math.round(f.staleAfterMinutes / 60)} hours old, we say so at the top of the stats.</li>
            <li><strong>Periods:</strong> &ldquo;Full season&rdquo; is every regular-season game so far; &ldquo;Last 5 games&rdquo; is each team&apos;s five most recent. We never mix seasons or regular season with playoffs.</li>
            <li><strong>Corrections:</strong> when the provider corrects a number, stat cards in comments keep the original value and are marked &ldquo;Corrected since posting&rdquo;.</li>
            <li><strong>Explanations</strong> under each table are written by software from these numbers only. Questions are written by ES editors.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
