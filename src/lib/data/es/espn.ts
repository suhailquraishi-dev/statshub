import { espnCode } from "./map";

/**
 * Player headshots from ESPN. The stats API has photos for few players, so each club's public ESPN roster is read
 * (one request per club, cached for a day) and players are matched by name within their own team. A name that
 * appears twice on a roster, or not at all, gets no ESPN photo (never a guess). Only images on ESPN's own image
 * host are kept. Any failure, tests, or `ESPN_HEADSHOTS=off` give an empty map, and the provider's photo or the
 * club logo shows instead.
 */

const ROSTER = (code: string) => `https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams/${code}/roster`;
const IMAGE_HOST = "a.espncdn.com";

/** Lower case, no accents or punctuation, no Jr./Sr./II-V suffix: "D.J. Moore Jr." and "DJ Moore" match. */
export function normName(name: string): string {
  return name
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[.'’`-]/g, "")
    .replace(/\b(jr|sr|ii|iii|iv|v)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface RawRoster { athletes?: { items?: { fullName?: string; displayName?: string; headshot?: { href?: string } }[] }[] }

/** Headshot address by normalised name, resized by ESPN's image service. Names that occur twice are left out. */
export function parseEspnRoster(raw: RawRoster): Map<string, string> {
  const out = new Map<string, string>();
  const dupes = new Set<string>();
  for (const group of raw.athletes ?? []) {
    for (const a of group.items ?? []) {
      const key = normName(a.fullName ?? a.displayName ?? "");
      if (!key) continue;
      if (out.has(key) || dupes.has(key)) { out.delete(key); dupes.add(key); continue; }
      const href = a.headshot?.href;
      let u: URL | null = null;
      try { u = href ? new URL(href) : null; } catch { u = null; }
      if (!u || u.protocol !== "https:" || u.hostname !== IMAGE_HOST || !/^\/i\/headshots\/nfl\/players\/full\/\d+\.png$/.test(u.pathname)) continue;
      out.set(key, `https://${IMAGE_HOST}/combiner/i?img=${u.pathname}&w=200&h=146`);
    }
  }
  return out;
}

const cache = globalThis as unknown as { __espnRosters?: Map<string, Promise<Map<string, string>>> };

/** One club's ESPN headshots by normalised name; empty on any failure. */
export function espnRoster(abbr: string): Promise<Map<string, string>> {
  const code = espnCode(abbr);
  if (!code || process.env.VITEST || process.env.ESPN_HEADSHOTS === "off") return Promise.resolve(new Map());
  const rosters = (cache.__espnRosters ??= new Map<string, Promise<Map<string, string>>>());
  let p = rosters.get(code);
  if (!p) {
    p = fetch(ROSTER(code), { next: { revalidate: 24 * 3600 }, signal: AbortSignal.timeout(5000) })
      .then((r) => (r.ok ? r.json() : {}))
      .then((j) => parseEspnRoster(j as RawRoster))
      .catch(() => new Map<string, string>());
    // A failed or empty load is retried on a later request rather than remembered.
    p.then((m) => { if (!m.size) rosters.delete(code); });
    rosters.set(code, p);
  }
  return p;
}

/** ESPN's photo for a player, by team abbreviation and name, or undefined. */
export async function espnHeadshot(abbr: string, name: string): Promise<string | undefined> {
  return (await espnRoster(abbr)).get(normName(name));
}
