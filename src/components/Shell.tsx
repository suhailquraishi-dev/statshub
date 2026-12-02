import Link from "next/link";
import { getProvider } from "@/lib/data/provider";
import type { User } from "@/lib/store/types";
import { AuthButton } from "./client/AuthProvider";
import { SourceMark } from "./SourceMark";
import { matchupPath, teamSummaries } from "@/lib/server/view";
import { MyTeam } from "./client/Home";
import { Crest, kickoffShort, record } from "./Team";
import { TextSize } from "./client/TextSize";
import { OfflineNotice } from "./client/Offline";
import { ShieldCheck } from "lucide-react";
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
        <Link href="/fanpulse" className="fp-brand" aria-label="ES FanPulse home">
          <BrandMark />
          <span className="fp-brand__name">ES <span>FanPulse</span><span className="fp-brand__sub">NFL stats and fan debate</span></span>
        </Link>
        <div className="fp-header__tools">
          <TextSize />
          <MyTeam teams={teamSummaries()} />
          <AuthButton />
        </div>
      </div>
    </header>
    {/* Home has the full schedule list, so the strip shows on inner pages only. */}
    {current !== "home" && <ScoreStrip current={gameId} />}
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

/** Week scoreboard under the masthead: every game with logos, kickoff or final score. */
export function ScoreStrip({ current }: { current?: string }) {
  const p = getProvider();
  const all = p.games();
  // This week only: the latest week in the provider's window.
  const week = Math.max(...all.map((g) => g.week));
  const games = all.filter((g) => g.week === week).sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  if (games.length === 0) return null;
  return (
    <nav className="fp-strip" aria-label="Games this week">
      <div className="fp-container">
        <ul className="fp-strip__list">
          {games.map((g) => {
            const away = p.team(g.awayTeamId)!;
            const home = p.team(g.homeTeamId)!;
            const final = g.status === "final" && g.score;
            const row = (t: typeof away, score?: number, win?: boolean) => (
              <span className={`fp-strip__team${final && !win ? " is-loser" : ""}`}>
                <Crest team={t} size="xs" />
                <b>{t.abbr}</b>
                <span className="fp-strip__val">{final ? score : record(t)}</span>
              </span>
            );
            return (
              <li key={g.id}>
                <Link href={matchupPath(g.id)} className="fp-strip__game" aria-current={current === g.id ? "page" : undefined}
                  aria-label={`${away.city} ${away.name} at ${home.city} ${home.name}${final ? `, final ${g.score!.away} to ${g.score!.home}` : `, ${kickoffShort(g.kickoff)}`}`}>
                  <span className="fp-strip__when">{final ? "Final" : g.status === "postponed" ? "Postponed" : kickoffShort(g.kickoff)}</span>
                  {row(away, g.score?.away, !!final && g.score!.away >= g.score!.home)}
                  {row(home, g.score?.home, !!final && g.score!.home >= g.score!.away)}
                </Link>
              </li>
            );
          })}
        </ul>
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
  return (
    <footer className="fp-footer">
      <div className="fp-container">
        {/* The header stays empty apart from the logo and sign-in; staff links live here. */}
        <nav className="fp-footer__nav" aria-label="FanPulse sections">
          <Link href="/fanpulse">This week&apos;s games</Link>
          <Link href="/fanpulse/verdicts">Fan verdicts</Link>
          <Link href="/fanpulse/daily">Daily Huddle</Link>
          <Link href="/fanpulse/picks">Sunday Six picks</Link>
          <Link href="/fanpulse/glossary">What the stats mean</Link>
          <Link href="/fanpulse/privacy">Your data</Link>
          {user && <Link href="/fanpulse/account">My account</Link>}
          {user?.role === "editor" && <Link href="/fanpulse/editor">Editor tools</Link>}
        </nav>
        <p className="fp-footer__brand"><BrandMark /> <span className="fp-brand__name">ES <span>FanPulse</span></span></p>
        <p>ES FanPulse prototype · an EssentiallySports concept. Evidence cards show statistics; they are not editorial endorsements.</p>
        <p>Not a betting, fantasy or gambling product.</p>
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
