/**
 * Latest NFL stories from EssentiallySports, read from the site's public NFL RSS feed. Used by the home
 * page globe so readers go on to essentiallysports.com. Pure parsing lives here; the fetch is in
 * `esStories()` and is cached for 15 minutes. Any failure returns an empty list (the globe then shows
 * stats callouts instead). No dependencies: the feed is plain RSS 2.0 written by WordPress.
 */

export const ES_NFL_FEED = "https://www.essentiallysports.com/category/nfl/feed/";
const LINK_HOST = "www.essentiallysports.com";
const IMAGE_HOST = "image-cdn.essentiallysports.com";
/** Tells EssentiallySports analytics the visit came from FanPulse. */
const UTM = "utm_source=fanpulse&utm_medium=referral&utm_campaign=around_the_league";

/** The 32 clubs by the full name the feed uses as a category, with their abbreviation. */
export const NFL_TEAMS: Record<string, { abbr: string; city: string; name: string }> = Object.fromEntries(
  ([
    ["ARI", "Arizona", "Cardinals"], ["ATL", "Atlanta", "Falcons"], ["BAL", "Baltimore", "Ravens"], ["BUF", "Buffalo", "Bills"],
    ["CAR", "Carolina", "Panthers"], ["CHI", "Chicago", "Bears"], ["CIN", "Cincinnati", "Bengals"], ["CLE", "Cleveland", "Browns"],
    ["DAL", "Dallas", "Cowboys"], ["DEN", "Denver", "Broncos"], ["DET", "Detroit", "Lions"], ["GB", "Green Bay", "Packers"],
    ["HOU", "Houston", "Texans"], ["IND", "Indianapolis", "Colts"], ["JAX", "Jacksonville", "Jaguars"], ["KC", "Kansas City", "Chiefs"],
    ["LV", "Las Vegas", "Raiders"], ["LAC", "Los Angeles", "Chargers"], ["LAR", "Los Angeles", "Rams"], ["MIA", "Miami", "Dolphins"],
    ["MIN", "Minnesota", "Vikings"], ["NE", "New England", "Patriots"], ["NO", "New Orleans", "Saints"], ["NYG", "New York", "Giants"],
    ["NYJ", "New York", "Jets"], ["PHI", "Philadelphia", "Eagles"], ["PIT", "Pittsburgh", "Steelers"], ["SF", "San Francisco", "49ers"],
    ["SEA", "Seattle", "Seahawks"], ["TB", "Tampa Bay", "Buccaneers"], ["TEN", "Tennessee", "Titans"], ["WSH", "Washington", "Commanders"],
  ] as const).map(([abbr, city, name]) => [`${city} ${name}`, { abbr, city, name }]),
);

export interface EsStory {
  id: string;
  title: string;
  /** Article address on essentiallysports.com, with FanPulse referral tags. */
  href: string;
  /** The article's lead photo, only from the EssentiallySports image host. */
  imageUrl?: string;
  /** The first NFL club the story is tagged with. */
  team: { abbr: string; city: string; name: string };
  /** ISO time the story was published. */
  published: string;
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodeEntities(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n.toLowerCase()] ?? m);
}

const cdata = (s: string) => s.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1").trim();
const tag = (item: string, name: string) => {
  const m = item.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? cdata(m[1]) : "";
};

function onHost(url: string, host: string): URL | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname === host ? u : null;
  } catch {
    return null;
  }
}

/** Stories tagged NFL and with at least one club, newest first as the feed gives them. Anything off-site is dropped. */
export function parseEsFeed(xml: string): EsStory[] {
  const out: EsStory[] = [];
  for (const item of xml.split(/<item>/).slice(1)) {
    const cats = [...item.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((m) => decodeEntities(cdata(m[1])));
    if (!cats.includes("NFL")) continue;
    const title0 = decodeEntities(tag(item, "title"));
    const clubs = cats.map((c) => NFL_TEAMS[c]).filter((t) => !!t);
    // The club named in the headline is the story's subject; otherwise the first club tag.
    const team = clubs.find((t) => title0.includes(t.name)) ?? clubs[0];
    const link = onHost(decodeEntities(tag(item, "link")), LINK_HOST);
    const title = title0.replace(/\s+/g, " ").trim();
    if (!team || !link || !title) continue;
    link.search = link.search ? `${link.search.slice(1)}&${UTM}` : UTM;
    const media = item.match(/<media:content[^>]*url="([^"]+)"/)?.[1];
    const image = media ? onHost(decodeEntities(media), IMAGE_HOST) : null;
    const date = new Date(tag(item, "pubDate"));
    const guid = tag(item, "guid").match(/[?&]p=(\d+)/)?.[1];
    out.push({
      id: `es-${guid ?? link.pathname.replace(/\W+/g, "-").slice(1, 60)}`,
      title,
      href: link.toString(),
      ...(image ? { imageUrl: image.toString() } : {}),
      team,
      published: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
    });
  }
  return out;
}

/** Latest EssentiallySports NFL stories. Empty on any error, in tests, or with `ES_NEWS=off`. */
export async function esStories(): Promise<EsStory[]> {
  if (process.env.ES_NEWS === "off" || process.env.VITEST) return [];
  try {
    const res = await fetch(ES_NFL_FEED, {
      headers: { accept: "application/rss+xml, application/xml" },
      next: { revalidate: 900 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return [];
    return parseEsFeed(await res.text());
  } catch {
    return [];
  }
}
