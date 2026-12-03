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
import { Breadcrumbs } from "@/components/Misc";
import { divisionLine, FormChips } from "@/components/GameHeader";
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

  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <PageView props={{ page: "team", team: team.id }} />
        <div className="fp-container fp-stack">
          <Breadcrumbs items={[{ label: "NFL home", href: "/fanpulse" }, { label: "Teams", href: "/fanpulse/nfl/teams" }, { label: team.name }]} />
          <section className="fp-card fp-team-head" style={{ "--team": team.colors[0] } as React.CSSProperties}>
            <Crest team={team} size="lg" />
            <div className="fp-team-head__id">
              <h1 className="fp-page-title">{team.city} {team.name}</h1>
              <p className="fp-team-head__rec"><b>{record(team)}</b>{divisionLine(team) ? ` · ${divisionLine(team)}` : ""} · {season} regular season</p>
            </div>
            <div className="fp-team-head__fav"><FavoriteTeamButton teamId={team.id} teamName={team.name} isFavorite={user?.favoriteTeamId === team.id} /></div>
            <div className="fp-team-head__form">
              <h2 className="fp-board__formh">Last {form.length} {form.length === 1 ? "game" : "games"}</h2>
              <FormChips results={form} abbrOf={(id) => p.team(id)?.abbr ?? id.toUpperCase()} />
            </div>
          </section>

          <div className="fp-grid-2">
            <section className="fp-card fp-stack-sm" aria-labelledby="next-h">
              <h2 id="next-h" className="fp-section-title fp-section-title--sm">Next game</h2>
              {next ? (
                <>
                  <p className="fp-card-title">{next.homeTeamId === team.id ? "vs" : "at"} {opp(next).city} {opp(next).name}</p>
                  <p className="fp-meta">{kickoff(next.kickoff)} · Week {next.week}</p>
                  <div><Link className="fp-btn fp-btn--sm fp-btn--primary" href={matchupPath(next.id)}>Compare matchup</Link></div>
                </>
              ) : <p className="fp-meta">No upcoming game on the schedule.</p>}
            </section>
            <section className="fp-card fp-stack-sm" aria-labelledby="last-h">
              <h2 id="last-h" className="fp-section-title fp-section-title--sm">Last game</h2>
              {last ? (
                <>
                  <p className="fp-card-title">{resultText(last)} {last.homeTeamId === team.id ? "vs" : "at"} the {opp(last).name}</p>
                  <p className="fp-meta">Week {last.week} · Final</p>
                  <div><Link className="fp-btn fp-btn--sm" href={matchupPath(last.id)}>Game page</Link></div>
                </>
              ) : <p className="fp-meta">No completed games yet.</p>}
            </section>
          </div>

          {last && rc && (
            <section className="fp-card" aria-label="Report card">
              <ReportCardBlock initial={rc} teamName={team.name} gameLabel={`${resultText(last)} vs the ${opp(last).name}`} />
            </section>
          )}

          <section className="fp-card fp-stack-sm" aria-labelledby="stats-h">
            <h2 id="stats-h" className="fp-section-title">Season stats</h2>
            <p className="fp-meta">Per game unless noted</p>
            <div className="fp-table-wrap" tabIndex={0} role="region" aria-label="Season stats table (scrolls sideways)">
              <table className="fp-table">
                <caption className="sr-only">{team.name} season stats compared with league average</caption>
                <thead><tr><th scope="col">Stat</th><th scope="col">{team.abbr}</th><th scope="col">League avg</th><th scope="col">Rank</th><th scope="col">Last 5 games</th></tr></thead>
                <tbody>
                  {stats.map((s) => (
                    <tr key={s.metric.code}>
                      <th scope="row" className="fp-team-stat">{s.metric.label}<small>{s.metric.higherIsBetter ? "Higher is better" : "Lower is better"}</small></th>
                      <td><strong>{s.value}</strong>{s.better !== null && <span className={`fp-badge ${s.better ? "fp-badge--good" : ""}`} style={{ marginLeft: 6 }}>{s.better ? "Better than avg" : "Below avg"}</span>}</td>
                      <td>{s.league}</td>
                      <td>{s.rank ? `${s.rank} of ${s.of}` : "—"}</td>
                      <td>{s.recent}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Freshness explain={false} />
          </section>

          <div className="fp-grid-2">
            <section className="fp-card fp-stack-sm" aria-labelledby="pl-h">
              <h2 id="pl-h" className="fp-section-title fp-section-title--sm">Key players</h2>
              <ul className="fp-list">
                {players.map(({ pl, line }) => (
                  <li key={pl.id} className="fp-player-row">
                    <PlayerAvatar name={pl.name} imageUrl={pl.imageUrl} team={team} size="sm" photo={players.every((x) => !!x.pl.imageUrl)} />
                    <div><strong>{pl.name}</strong> <span className="fp-meta">{pl.position}</span>
                    <div className="fp-meta">{PLAYER_METRICS.filter((m) => line.values[m.code] !== null).slice(0, 3).map((m) => `${m.short} ${formatValue(m, line.values[m.code])}`).join(" · ")}</div></div>
                  </li>
                ))}
              </ul>
            </section>
            <section className="fp-card fp-stack-sm" aria-labelledby="talk-h">
              <h2 id="talk-h" className="fp-section-title fp-section-title--sm">Fan discussions</h2>
              {talk.length === 0 ? <p className="fp-meta">No open questions.</p> : (
                <ul className="fp-list">{talk.map((d) => <li key={d.id}><Link href={pathFor(d)}>{d.question}</Link>{d.kind === "verdict" && <span className="fp-badge" style={{ marginLeft: 6 }}>Verdict</span>}</li>)}</ul>
              )}
            </section>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
