import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { formatValue, PLAYER_METRICS } from "@/lib/data/metrics";
import { currentUser } from "@/lib/server/session";
import { matchupPath, pathFor } from "@/lib/server/view";
import { teamVsLeague } from "@/lib/server/team-view";
import { listDiscussions } from "@/lib/store/store";
import { lastFinalFor, nextGameFor, reportCardSummary } from "@/lib/reportcard";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { divisionLine, ordinal } from "@/components/GameHeader";
import { Chevron } from "@/components/Chevron";
import { Crest, kickoff, record } from "@/components/Team";
import { Freshness } from "@/components/Shell";
import { FavoriteTeamButton, ReportCardBlock } from "@/components/client/ReportCard";
import { PageView } from "@/components/client/PageView";
import { PlayerAvatar } from "@/components/client/PlayerAvatar";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ teamId: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  await ensureStats({ teams: [(await params).teamId] });
  const { teamId } = await params;
  const t = getProvider().team(teamId);
  if (!t) return { title: "Team not found" };
  return { title: `${t.city} ${t.name}: stats, games and fan debate`, alternates: { canonical: `/fanpulse/nfl/teams/${t.id}` } };
}

/** A missing stat reads "Unavailable", not a dash (formatValue returns a dash for null). */
const na = (text: string) => (text === "—" ? <span className="fp-meta">Unavailable</span> : text);

export default async function TeamPage({ params }: Params) {
  await ensureStats({ teams: [(await params).teamId] });
  const { teamId } = await params;
  const p = getProvider();
  const team = p.team(teamId);
  if (!team) notFound();
  const user = await currentUser();
  const next = nextGameFor(team.id);
  const last = lastFinalFor(team.id);
  const stats = teamVsLeague(team.id);
  const season = p.games()[0]?.season ?? 2026;
  const players = p.players(team.id).map((pl) => ({ pl, line: p.playerStats(pl.id, season, "season") }));
  const all = await listDiscussions({ kind: "all" });
  const talk = all.filter((d) => (d.gameId && [p.game(d.gameId)?.homeTeamId, p.game(d.gameId)?.awayTeamId].includes(team.id)) || d.teamIds?.includes(team.id)).slice(0, 6);
  const form = p.recentResults(team.id, 5);
  const rc = last ? await reportCardSummary(last.id, team.id, user?.id) : null;
  const opp = (g: NonNullable<typeof next>) => p.team(g.homeTeamId === team.id ? g.awayTeamId : g.homeTeamId)!;
  const resultText = (g: NonNullable<typeof last>) => {
    const mine = g.homeTeamId === team.id ? g.score!.home : g.score!.away;
    const theirs = g.homeTeamId === team.id ? g.score!.away : g.score!.home;
    return `${mine > theirs ? "Won" : mine < theirs ? "Lost" : "Tied"} ${mine}–${theirs}`;
  };

  const showRc = last && rc && !(rc.state === "closed" && rc.count === 0);
  const photos = players.every((x) => !!x.pl.imageUrl);

  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <PageView props={{ page: "team", team: team.id }} />
        <div className="fp-container fp-stack">
          <header className="fp-teamtop" style={{ "--team": team.colors[0] } as React.CSSProperties}>
            <Crest team={team} size="lg" />
            <div className="fp-teamtop__id">
              <p className="fp-teamtop__city">{team.city}</p>
              <h1 className="fp-teamtop__name"><span className="sr-only">{team.city} </span>{team.name}</h1>
              <p className="fp-teamtop__rec"><b>{record(team)}</b>{divisionLine(team) ? <span>{divisionLine(team)}</span> : null}</p>
            </div>
            <div className="fp-teamtop__fav"><FavoriteTeamButton teamId={team.id} teamName={team.name} isFavorite={user?.favoriteTeamId === team.id} /></div>
          </header>

          <div className="fp-layout">
            <div className="fp-stack">
              <div className="fp-fixtures">
                <section aria-labelledby="next-h">
                  <h2 id="next-h" className="fp-fixtures__h">Next game</h2>
                  {next ? (
                    <>
                      <p className="fp-fixtures__opp"><Crest team={opp(next)} size="sm" /><span><span className="fp-meta">{next.homeTeamId === team.id ? "vs" : "at"}</span> {opp(next).city} {opp(next).name}</span></p>
                      <p className="fp-meta">{kickoff(next.kickoff)} · Week {next.week}</p>
                      <div><Link className="fp-btn fp-btn--sm fp-btn--primary" href={matchupPath(next.id)}>Compare matchup</Link></div>
                    </>
                  ) : <p className="fp-meta">No upcoming game on the schedule.</p>}
                </section>
                <section aria-labelledby="last-h">
                  <h2 id="last-h" className="fp-fixtures__h">Last game</h2>
                  {last ? (
                    <>
                      <p className="fp-fixtures__opp"><Crest team={opp(last)} size="sm" /><span>{resultText(last)} <span className="fp-meta">{last.homeTeamId === team.id ? "vs" : "at"}</span> {opp(last).name}</span></p>
                      <p className="fp-meta">Week {last.week} · Final</p>
                      <div><Link className="fp-link-chev fp-link-chev--tap" href={matchupPath(last.id)}>Game page <Chevron /></Link></div>
                    </>
                  ) : <p className="fp-meta">No completed games yet.</p>}
                </section>
              </div>

              {showRc && (
                <section className="fp-card" aria-label="Report card">
                  <ReportCardBlock initial={rc} teamName={team.name} gameLabel={`${resultText(last)} vs the ${opp(last).name}`} />
                </section>
              )}

              {talk.length > 0 && (
                <section aria-labelledby="talk-h">
                  <div className="fp-ruled">
                    <h2 id="talk-h" className="fp-section-title">Fan discussions</h2>
                    <Link href="/fanpulse/nfl/discussions" className="fp-link-chev fp-link-chev--tap">All discussions <Chevron /></Link>
                  </div>
                  <ul className="fp-talk">
                    {talk.map((d) => {
                      const g = d.gameId ? p.game(d.gameId) : null;
                      const other = g ? p.team(g.homeTeamId === team.id ? g.awayTeamId : g.homeTeamId) : null;
                      return (
                        <li key={d.id}>
                          <Link href={pathFor(d)} className="fp-talk__q">{d.question}</Link>
                          <span className="fp-meta">
                            {d.kind === "verdict" ? "Fan verdict" : other && g ? `${g.homeTeamId === team.id ? "vs" : "at"} ${other.name} · Week ${g.week}` : "Fan discussion"}
                            {d.status === "locked" ? " · Closed" : ""}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}

              <section className="fp-stack-sm" aria-labelledby="stats-h">
                <div className="fp-ruled">
                  <h2 id="stats-h" className="fp-section-title">Season stats</h2>
                  <span className="fp-meta">{season} regular season</span>
                </div>
                <div className="fp-table-wrap" tabIndex={0} role="region" aria-label="Season stats table (scrolls sideways)">
                  <table className="fp-table fp-teamstats">
                    <caption className="sr-only">{team.name} season stats with league rank and league average</caption>
                    <thead><tr><th scope="col">Stat</th><th scope="col">{team.abbr}</th><th scope="col">NFL rank</th><th scope="col">League avg</th><th scope="col">Last 5 games</th></tr></thead>
                    <tbody>
                      {stats.map((s) => (
                        <tr key={s.metric.code}>
                          <th scope="row" className="fp-team-stat">{s.metric.label}{!s.metric.higherIsBetter && <small>Lower is better</small>}</th>
                          <td className="fp-teamstats__val">{na(s.value)}</td>
                          <td>{s.rank ? <>{ordinal(s.rank)} <span className="fp-meta">of {s.of}</span></> : na("—")}</td>
                          <td>{na(s.league)}</td>
                          <td>{na(s.recent)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Freshness explain={false} />
              </section>
            </div>

            <aside className="fp-aside" aria-label={`${team.name} form and players`}>
              <section className="fp-rail" aria-labelledby="form-h">
                <h2 id="form-h" className="fp-section-title fp-section-title--sm">Last {form.length === 1 ? "game" : `${form.length || 5} games`}</h2>
                {form.length === 0 ? <p className="fp-meta">No finished games yet.</p> : (
                  <ol className="fp-formcols__list fp-formcols__list--logos">
                    {form.map((r) => {
                      const o = p.team(r.opponentId);
                      return (
                        <li key={r.gameId}>
                          <b className={`fp-res fp-res--${r.result.toLowerCase()}`}>{r.result}<span className="sr-only">{r.result === "W" ? "on" : r.result === "L" ? "ost" : "ied"}</span></b>
                          <span className="fp-formcols__score">{r.pf}–{r.pa}</span>
                          <span className="fp-formcols__opp"><span className="fp-meta">{r.home ? "vs" : "at"}</span>{o && <Crest team={o} size="xs" />}{o?.name ?? r.opponentId.toUpperCase()}</span>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              {players.length > 0 && (
                <section className="fp-rail" aria-labelledby="pl-h">
                  <h2 id="pl-h" className="fp-section-title fp-section-title--sm">Key players</h2>
                  <ul className="fp-list">
                    {players.map(({ pl, line }) => (
                      <li key={pl.id} className="fp-player-row">
                        {photos && <PlayerAvatar name={pl.name} imageUrl={pl.imageUrl} size="sm" />}
                        <div><strong>{pl.name}</strong> <span className="fp-meta">{pl.position}</span>
                        <div className="fp-meta">{PLAYER_METRICS.filter((m) => line.values[m.code] !== null).slice(0, 3).map((m) => `${m.short} ${formatValue(m, line.values[m.code])}`).join(" · ")}</div></div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </aside>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
