/** Calendar helpers in US Eastern time (ES's audience): the Daily Huddle day, report-card windows, emails. */
const ET = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" });

export function etDate(now: Date = new Date()): string {
  return ET.format(now); // YYYY-MM-DD
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86_400_000);
}

/**
 * A US Eastern date/time formatter that labels the zone "ET" all year (never EST/EDT),
 * so every kickoff, lock time and timestamp on the site reads the same way.
 */
export function etFormatter(options: Intl.DateTimeFormatOptions): { format(d: Date | number): string } {
  const f = new Intl.DateTimeFormat("en-US", { ...options, timeZone: "America/New_York", timeZoneName: "short" });
  return { format: (d) => f.format(d).replace(/\bE[SD]T\b/, "ET") };
}

/** The EssentiallySports NFL Games page for a regular-season week: schedules, scores and full game coverage live there. */
export function esGamesUrl(season: number, week: number): string {
  return `https://www.essentiallysports.com/nfl/games/${season}/week-${week}/`;
}
