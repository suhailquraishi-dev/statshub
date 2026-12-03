import Link from "next/link";
import { getProvider } from "@/lib/data/provider";
import type { User } from "@/lib/store/types";
import { AuthButton } from "./client/AuthProvider";
import { SourceMark } from "./SourceMark";
import { matchupPath, teamSummaries } from "@/lib/server/view";
import { MyTeam } from "./client/Home";
import { Crest, kickoffBrief, record } from "./Team";
import { StripScroller } from "./client/StripScroller";
import { TextSize } from "./client/TextSize";
import { OfflineNotice } from "./client/Offline";
import { SiteNav } from "./client/SiteNav";
import { Icon } from "./Icon";

export function BrandMark() {
  return (
    <svg className="fp-brand__mark" viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="10" fill="var(--es-blue-600)" />
      <path d="M6 19h6l3-7 5 13 3-6h7" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export type NavKey = "home" | "editor" | "verdicts" | "daily" | "picks" | "account";

export function SiteHeader({ user, current, gameId }: { user: User | null; current?: NavKey; gameId?: string }) {
  return (
    <>
    <header className="fp-header">
      <div className="fp-container fp-header__row">
        <Link href="/fanpulse" className="fp-brand">
          <BrandMark />
          <span className="fp-brand__name">ES <span>FanPulse</span><span className="sr-only"> home</span></span>
        </Link>
        <SiteNav />
        <div className="fp-header__tools">
          <span className="fp-tool fp-tool--text"><TextSize /></span>
          <span className="fp-tool fp-tool--team"><MyTeam teams={teamSummaries()} /></span>
          <span className="fp-tool fp-tool--auth"><AuthButton /></span>
        </div>
      </div>
    </header>
    <ScoreStrip current={gameId} />
    </>
  );
}

/** Header plus the offline notice and demo banner: the standard top of every page. */
export function SiteChrome({ user, current, gameId }: { user: User | null; current?: NavKey; gameId?: string }) {
  return (
    <>
      <SiteHeader user={user} current={current} gameId={gameId} />
      <OfflineNotice />
      <DemoBanner />
    </>
  );
}

/** Week ticker under the masthead on every page: each game with logos, kickoff time or final score. */
export function ScoreStrip({ current }: { current?: string }) {
  const p = getProvider();
  const all = p.games();
  // This week only: the latest week in the provider's window.
  const week = Math.max(...all.map((g) => g.week));
  const games = all.filter((g) => g.week === week).sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  if (games.length === 0) return null;
  const nextUp = games.find((g) => g.status !== "final")?.id;
  return (
    <nav className="fp-strip" aria-label={`Week ${week} games`}>
      <div className="fp-container fp-strip__row">
        <p className="fp-strip__lead"><b>Week {week}</b><span><span className="fp-strip__wide">Times </span>Eastern</span></p>
        <StripScroller>
          {games.map((g) => {
            const away = p.team(g.awayTeamId)!;
            const home = p.team(g.homeTeamId)!;
            const final = g.status === "final" && g.score ? g.score : null;
            const row = (t: typeof away, score?: number, other?: number) => (
              <span className={`fp-strip__team${final ? (score! >= other! ? " is-winner" : " is-loser") : ""}`}>
                <Crest team={t} size="xs" />
                <b><abbr title={`${t.city} ${t.name}`}>{t.abbr}</abbr></b>
                <span className="fp-strip__val">{final ? score : record(t)}</span>
              </span>
            );
            return (
              <li key={g.id} data-next={g.id === nextUp ? "" : undefined}>
                <Link href={matchupPath(g.id)} className="fp-strip__game" aria-current={current === g.id ? "page" : undefined}>
                  <span className={`fp-strip__when${final ? " is-final" : ""}`}>{final ? "Final" : g.status === "postponed" ? "Postponed" : kickoffBrief(g.kickoff)}</span>
                  {row(away, final?.away, final?.home)}
                  <span className="sr-only"> at </span>
                  {row(home, final?.home, final?.away)}
                </Link>
              </li>
            );
          })}
        </StripScroller>
      </div>
    </nav>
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

export function SiteFooter({ user }: { user?: User | null }) {
  const demo = getProvider().isDemo;
  return (
    <footer className="fp-footer">
      <div className="fp-container">
        <div className="fp-footer__cols">
          <nav aria-label="FanPulse sections">
            <h2 className="fp-footer__h">FanPulse</h2>
            <ul>
              <li><Link href="/fanpulse">This week&apos;s games</Link></li>
              <li><Link href="/fanpulse/nfl/discussions">Fan discussions</Link></li>
              <li><Link href="/fanpulse/nfl/teams">Teams</Link></li>
              <li><Link href="/fanpulse/nfl/standings">Standings and leaders</Link></li>
            </ul>
          </nav>
          <nav aria-label="Activities">
            <h2 className="fp-footer__h">Activities</h2>
            <ul>
              <li><Link href="/fanpulse/daily">Daily Huddle</Link></li>
              <li><Link href="/fanpulse/picks">Sunday Six picks</Link></li>
              <li><Link href="/fanpulse/verdicts">Fan verdicts</Link></li>
            </ul>
          </nav>
          <nav aria-label="About">
            <h2 className="fp-footer__h">About</h2>
            <ul>
              <li><Link href="/fanpulse/glossary">Stat glossary</Link></li>
              <li><Link href="/fanpulse/privacy">Your data</Link></li>
              {user && <li><Link href="/fanpulse/account">My account</Link></li>}
              {user?.role === "editor" && <li><Link href="/fanpulse/editor">Editor tools</Link></li>}
            </ul>
          </nav>
        </div>
        <div className="fp-footer__legal">
          <p className="fp-footer__brand"><BrandMark /> <span className="fp-brand__name">ES <span>FanPulse</span></span></p>
          <p>ES FanPulse prototype · an EssentiallySports concept. Evidence cards show statistics; they are not editorial endorsements.</p>
          <p>Stats come from {getProvider().freshness().source}{demo ? " (fictional sample data)" : ""} and are checked every 10 minutes. Explanations under the tables are written by software from those numbers only.</p>
          <p>Not a betting, fantasy or gambling product.</p>
        </div>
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
      <span className="fp-source"><SourceMark />Source: {f.source}</span>
      {stale && <span className="fp-fresh__stale" role="status">Stats may be out of date. We&apos;re checking for an update.</span>}
    </p>
  );
  if (!explain) return line;
  return (
    <div className="fp-stack-sm" style={{ gap: 4 }}>
      {line}
      <details className="fp-trust">
        <summary><Icon name="info" size="sm" /> Data sources</summary>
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
