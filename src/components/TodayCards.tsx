import { etFormatter } from "@/lib/time";
import Link from "next/link";
import { getProvider } from "@/lib/data/provider";
import type { User } from "@/lib/store/types";
import { myWeek } from "@/lib/pickem";
import { getPuzzle, puzzleStats } from "@/lib/puzzle";
import { lastFinalFor, nextGameFor, reportCardSummary, windowState } from "@/lib/reportcard";
import { etDate } from "@/lib/time";
import { Crest, kickoff } from "./Team";

const KICK = etFormatter({ weekday: "short", hour: "numeric", minute: "2-digit" });

/** Home "Today": one reason to come back each day (puzzle), each week (picks), each game (my team). */
export async function TodayCards({ user, title = "Play", verdicts = false }: { user: User | null; title?: string; verdicts?: boolean }) {
  const p = getProvider();
  const puzzle = await getPuzzle(etDate());
  const stats = user ? await puzzleStats(user.id) : null;
  const week = await myWeek(user?.id ?? null);
  const team = user?.favoriteTeamId ? p.team(user.favoriteTeamId) : undefined;
  const next = team ? nextGameFor(team.id) : null;
  const last = team ? lastFinalFor(team.id) : null;
  const rc = team && last ? await reportCardSummary(last.id, team.id, user?.id) : null;
  const canGrade = rc && last && windowState(last, new Date()) === "open" && !rc.mine;
  const openGames = week.games.filter((r) => !r.locked);
  const pickedOpen = openGames.filter((r) => r.myPick).length;
  const sixCta = openGames.length === 0 ? "View weekly results" : user && pickedOpen > 0 ? "View my picks" : "Make my predictions";
  const opp = (g: NonNullable<typeof next>) => p.team(g.homeTeamId === team!.id ? g.awayTeamId : g.homeTeamId)!;
  return (
    <section aria-labelledby="today-h" className="fp-rail fp-acts">
      <h2 id="today-h" className="fp-section-title fp-section-title--sm">{title}</h2>
      <ul className="fp-acts__list">
        <li className="fp-act">
          <div className="fp-act__body">
            <h3 className="fp-act__title">Daily Huddle #{puzzle.number}: test your football knowledge</h3>
            <p className="fp-meta">
              {stats?.today.played ? `You scored ${stats.today.score} of 5 today. ` : "Pick the team with the higher number, five times. No timer. "}
              {stats && (stats.currentStreak > 0 ? `${stats.currentStreak}-day streak.` : !stats.today.played ? "Start a streak today." : "")}
            </p>
          </div>
          <Link href="/fanpulse/daily" className="fp-btn fp-btn--sm">{stats?.today.played ? "View today's results" : "Play today's challenge"}</Link>
        </li>
        <li className="fp-act">
          <div className="fp-act__body">
            <h3 className="fp-act__title">Sunday Six · Week {week.week}: predict the winners</h3>
            <p className="fp-meta">
              {user && openGames.length > 0 ? `${pickedOpen} of ${openGames.length} open games picked. ` : openGames.length > 0 ? "Choose the teams you think will win. Free, no betting. " : ""}
              {week.nextLock ? `Each pick locks at kickoff. Next: ${KICK.format(new Date(week.nextLock))}.` : "Every game this week has kicked off."}
            </p>
          </div>
          <Link href="/fanpulse/picks" className="fp-btn fp-btn--sm">{sixCta}</Link>
        </li>
        {verdicts && (
          <li className="fp-act">
            <div className="fp-act__body">
              <h3 className="fp-act__title">Fan verdicts</h3>
              <p className="fp-meta">Read the facts behind a big call or coaching decision, then give your verdict.</p>
            </div>
            <Link href="/fanpulse/verdicts" className="fp-btn fp-btn--sm">View fan verdicts</Link>
          </li>
        )}
        {team && (
          <li className="fp-act">
            <span className="fp-act__icon"><Crest team={team} size="sm" /></span>
            <div className="fp-act__body">
              <h3 className="fp-act__title">{team.city} {team.name}</h3>
              <p className="fp-meta">{next ? `Next: ${next.homeTeamId === team.id ? "vs" : "at"} the ${opp(next).name}, ${kickoff(next.kickoff)}.` : "No game scheduled."}{canGrade ? " Your report card for the last game is open." : ""}</p>
            </div>
            <Link href={`/fanpulse/nfl/teams/${team.id}`} className="fp-btn fp-btn--sm">{canGrade ? "Grade last game" : "View my team"}</Link>
          </li>
        )}
      </ul>
    </section>
  );
}
