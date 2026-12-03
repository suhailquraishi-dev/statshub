import type { Team, TeamResult } from "@/lib/data/types";

const ORD = ["th", "st", "nd", "rd"];
export function ordinal(n: number) {
  const v = n % 100;
  return `${n}${ORD[(v - 20) % 10] ?? ORD[v] ?? ORD[0]}`;
}

/** "2nd in AFC East", when the provider knows the division. */
export function divisionLine(t: Team) {
  return t.division && t.divisionRank ? `${ordinal(t.divisionRank)} in ${t.division}` : null;
}

/** Last results as W/L chips: "W 34–22 vs IND". Colour always paired with the letter. */
export function FormChips({ results, abbrOf }: { results: TeamResult[]; abbrOf: (id: string) => string }) {
  if (results.length === 0) return <p className="fp-meta">No finished games yet.</p>;
  return (
    <ul className="fp-form" aria-label="Latest results, newest first">
      {results.map((r) => (
        <li key={r.gameId} className={`fp-form__chip fp-form__chip--${r.result.toLowerCase()}`}>
          <b>{r.result}</b> {r.pf}–{r.pa} <span>{r.home ? "vs" : "at"} {abbrOf(r.opponentId)}</span>
        </li>
      ))}
    </ul>
  );
}
