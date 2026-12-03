import type { Team } from "@/lib/data/types";

const ORD = ["th", "st", "nd", "rd"];
export function ordinal(n: number) {
  const v = n % 100;
  return `${n}${ORD[(v - 20) % 10] ?? ORD[v] ?? ORD[0]}`;
}

/** "2nd in AFC East", when the provider knows the division. */
export function divisionLine(t: Team) {
  return t.division && t.divisionRank ? `${ordinal(t.divisionRank)} in ${t.division}` : null;
}
