import Link from "next/link";
import { CalendarCheck, Puzzle, Trophy } from "lucide-react";
import { getProvider } from "@/lib/data/provider";
import type { User } from "@/lib/store/types";
import { myWeek } from "@/lib/pickem";
import { getPuzzle, puzzleStats } from "@/lib/puzzle";
import { lastFinalFor, nextGameFor, reportCardSummary, windowState } from "@/lib/reportcard";
import { etDate } from "@/lib/time";
import { matchupPath } from "@/lib/server/view";
import { Crest, kickoff } from "./Team";
import { Icon } from "./Icon";

const KICK = new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });

/** Home "Today": one reason to come back each day (puzzle), each week (picks), each game (my team). */
export async function TodayCards({ user }: { user: User | null }) {
  const p = getProvider();
  const puzzle = await getPuzzle(etDate());
  const stats = user ? await puzzleStats(user.id) : null;
  const week = await myWeek(user?.id ?? null);
  const team = user?.favoriteTeamId ? p.team(user.favoriteTeamId) : undefined;
  const next = team ? nextGameFor(team.id) : null;
  const last = team ? lastFinalFor(team.id) : null;
  const rc = team && last ? await reportCardSummary(last.id, team.id, user?.id) : null;
  const canGrade = rc && last && windowState(last, new Date()) === "open" && !rc.mine;
  const opp = (g: NonNullable<typeof next>) => p.team(g.homeTeamId === team!.id ? g.awayTeamId : g.homeTeamId)!;
  return (
    <section aria-labelledby="today-h" className="fp-stack-sm">
      <h2 id="today-h" className="fp-section-title">Today</h2>
      <div className="fp-today">
        <article className="fp-card fp-stack-sm fp-today__card">
          <p className="fp-eyebrow fp-today__eyebrow"><Icon icon={Puzzle} size="sm" /> Daily Huddle #{puzzle.number}</p>
          <h3 className="fp-card-title">{stats?.today.played ? `You scored ${stats.today.score} of 5 today` : "Today's puzzle is ready"}</h3>
          <p className="fp-meta">{stats ? (stats.currentStreak > 0 ? `${stats.currentStreak}-day streak` : "Start a streak today") : "Five rounds of higher or lower. About three minutes."}</p>
          <div><Link href="/fanpulse/daily" className="fp-btn fp-btn--sm">{stats?.today.played ? "See today's answers" : "Play now"}</Link></div>
        </article>
        <article className="fp-card fp-stack-sm fp-today__card">
          <p className="fp-eyebrow fp-today__eyebrow"><Icon icon={Trophy} size="sm" /> Sunday Six · Week {week.week}</p>
          <h3 className="fp-card-title">{user ? `${week.picked} of ${week.games.length} games picked` : "Pick this week's winners"}</h3>
          <p className="fp-meta">{week.nextLock ? `Next pick locks ${KICK.format(new Date(week.nextLock))}.` : "This week's games have started."} No prizes, no betting.</p>
          <div><Link href="/fanpulse/picks" className="fp-btn fp-btn--sm">{user && week.picked === week.games.length ? "See standings" : "Make my picks"}</Link></div>
        </article>
        <article className="fp-card fp-stack-sm fp-today__card">
          <p className="fp-eyebrow fp-today__eyebrow"><Icon icon={CalendarCheck} size="sm" /> My team</p>
          {team ? (
            <>
              <div className="fp-matchup-row"><Crest team={team} size="sm" /><h3 className="fp-card-title">{team.city} {team.name}</h3></div>
              {next && <p className="fp-meta">Next: {next.homeTeamId === team.id ? "vs" : "at"} the {opp(next).name}, {kickoff(next.kickoff)}</p>}
              <div className="fp-btn-row">
                {canGrade ? <Link href={`/fanpulse/nfl/teams/${team.id}`} className="fp-btn fp-btn--sm">Grade last game</Link> : <Link href={`/fanpulse/nfl/teams/${team.id}`} className="fp-btn fp-btn--sm">Team page</Link>}
                {next && <Link href={matchupPath(next.id)} className="fp-btn fp-btn--sm fp-btn--ghost">Next matchup</Link>}
              </div>
            </>
          ) : (
            <>
              <h3 className="fp-card-title">Choose your team</h3>
              <p className="fp-meta">We&apos;ll put their games, report cards and fan debates first.</p>
              <div><Link href={user ? "/fanpulse/account" : "#teams-title"} className="fp-btn fp-btn--sm">{user ? "Choose my team" : "Find your team"}</Link></div>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
