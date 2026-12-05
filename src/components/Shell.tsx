import Link from "next/link";
import { getProvider } from "@/lib/data/provider";
import type { User } from "@/lib/store/types";
import { AuthButton } from "./client/AuthProvider";
import { matchupPath, teamSummaries } from "@/lib/server/view";
import { MyTeam } from "./client/Home";
import { Crest, kickoffBrief, record } from "./Team";
import { TickerTrack } from "./client/TickerTrack";
import { TextSize } from "./client/TextSize";
import { OfflineNotice } from "./client/Offline";
import { SiteNav } from "./client/SiteNav";
import { Masthead } from "./Masthead";

export type NavKey = "home" | "editor" | "verdicts" | "daily" | "picks" | "account";

export function SiteHeader({ user, current, gameId, masthead }: { user: User | null; current?: NavKey; gameId?: string; masthead?: boolean }) {
  return (
    <>
    <header className={`fp-header${masthead ? " fp-header--home" : ""}`}>
      <div className="fp-container fp-header__row">
        {/* Home carries the brand in its masthead, so the header shows none there. */}
        {!masthead && (
          <Link href="/fanpulse" className="fp-lockup fp-lockup--bar">
            {/* eslint-disable-next-line @next/next/no-img-element -- local SVG wordmark, fixed size */}
            <img className="fp-lockup__es" src="/brand/es-wordmark.svg" width={296} height={35} alt="EssentiallySports" />
            <span className="fp-lockup__name">FanPulse</span>
            <span className="sr-only"> home</span>
          </Link>
        )}
        <SiteNav />
        <div className="fp-header__tools">
          <span className="fp-tool fp-tool--text"><TextSize /></span>
          <span className="fp-tool fp-tool--team"><MyTeam teams={teamSummaries()} /></span>
          <span className="fp-tool fp-tool--auth"><AuthButton /></span>
        </div>
      </div>
    </header>
    {/* Home only: the masthead sits between the header and the ticker. */}
    {masthead && <Masthead />}
    <ScoreStrip current={gameId} />
    </>
  );
}

/** Header plus the offline notice and demo banner: the standard top of every page. */
export function SiteChrome({ user, current, gameId, masthead }: { user: User | null; current?: NavKey; gameId?: string; masthead?: boolean }) {
  return (
    <>
      <SiteHeader user={user} current={current} gameId={gameId} masthead={masthead} />
      <OfflineNotice />
      <DemoBanner />
    </>
  );
}

/** Week ticker on every page: one moving line of this week's games, each a link to its matchup. */
export function ScoreStrip({ current }: { current?: string }) {
  const p = getProvider();
  const all = p.games();
  // This week only: the latest week in the provider's window.
  const week = Math.max(...all.map((g) => g.week));
  const games = all.filter((g) => g.week === week).sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff));
  if (games.length === 0) return null;
  return (
    <nav className="fp-tick" aria-label={`Week ${week} games`}>
      <div className="fp-container fp-tick__row">
        <p className="fp-tick__lead"><b>Week {week}</b><span><span className="fp-tick__wide">Times </span>Eastern</span></p>
        <TickerTrack seconds={games.length * 6}>
          {games.map((g) => {
            const away = p.team(g.awayTeamId)!;
            const home = p.team(g.homeTeamId)!;
            const final = g.status === "final" && g.score ? g.score : null;
            const side = (t: typeof away, score?: number, other?: number) => (
              <span className={`fp-tick__team${final ? (score! >= other! ? " is-winner" : " is-loser") : ""}`}>
                <Crest team={t} size="xs" />
                <b><abbr title={`${t.city} ${t.name}`}>{t.abbr}</abbr></b>
                {final && <span className="fp-tick__score">{score}</span>}
              </span>
            );
            return (
              <li key={g.id}>
                <Link href={matchupPath(g.id)} className="fp-tick__game" aria-current={current === g.id ? "page" : undefined}>
                  {side(away, final?.away, final?.home)}
                  <span className="sr-only"> at </span>
                  {side(home, final?.home, final?.away)}
                  <span className="fp-tick__when">{final ? "Final" : g.status === "postponed" ? "Postponed" : kickoffBrief(g.kickoff)}</span>
                </Link>
              </li>
            );
          })}
        </TickerTrack>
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
      <div className="fp-container fp-foot">
        <div className="fp-foot__top">
          <Link href="/fanpulse" className="fp-lockup fp-lockup--sm">
            {/* eslint-disable-next-line @next/next/no-img-element -- local SVG wordmark, fixed size */}
            <img className="fp-lockup__es" src="/brand/es-wordmark.svg" width={296} height={35} alt="EssentiallySports" loading="lazy" />
            <span className="fp-lockup__name">FanPulse</span>
            <span className="sr-only"> home</span>
          </Link>
          <nav aria-label="Footer">
            <ul className="fp-foot__links">
              <li><Link href="/fanpulse/nfl/discussions">Discussions</Link></li>
              <li><Link href="/fanpulse/nfl/matchups">Matchups</Link></li>
              <li><Link href="/fanpulse/play">Play</Link></li>
              <li><Link href="/fanpulse/nfl/teams">Teams</Link></li>
              <li><Link href="/fanpulse/nfl/standings">Standings</Link></li>
              <li><Link href="/fanpulse/daily">Daily Huddle</Link></li>
              <li><Link href="/fanpulse/picks">Sunday Six</Link></li>
              <li><Link href="/fanpulse/verdicts">Fan verdicts</Link></li>
              <li><Link href="/fanpulse/glossary">Stat glossary</Link></li>
              <li><Link href="/fanpulse/privacy">Privacy and your data</Link></li>
              {user && <li><Link href="/fanpulse/account">My account</Link></li>}
              {user?.role === "editor" && <li><Link href="/fanpulse/editor">Editor tools</Link></li>}
            </ul>
          </nav>
        </div>
        <p className="fp-foot__about">
          FanPulse is a football fan experience from EssentiallySports, where you can compare teams, explore statistics and share your opinions.
        </p>
        <p className="fp-foot__legal">
          Stats come from {getProvider().freshness().source}{demo ? " (fictional sample data)" : ""} and are checked every 10 minutes. Stat explanations are written by software from those numbers only and are not editorial endorsements. Not a betting, fantasy or gambling product.
        </p>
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
      <span className="fp-source">Source: {f.source}</span>
      {stale && <span className="fp-fresh__stale" role="status">Stats may be out of date. We&apos;re checking for an update.</span>}
    </p>
  );
  if (!explain) return line;
  return (
    <div className="fp-stack-sm" style={{ gap: 4 }}>
      {line}
      <details className="fp-trust">
        <summary>Data sources</summary>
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
