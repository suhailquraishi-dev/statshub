import { getDiscussion } from "@/lib/store/store";
import { getProvider } from "@/lib/data/provider";
import { pathFor } from "./view";

/** Public origin used in embed snippets and oEmbed. */
export function siteOrigin(): string {
  return (process.env.SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export type EmbedTarget =
  | { type: "poll"; id: string; title: string; path: string; height: number }
  | { type: "compare"; id: string; title: string; path: string; height: number };

/** Resolve a FanPulse page URL (absolute or path) to the widget that represents it. */
export async function embedTargetFor(raw: string): Promise<EmbedTarget | null> {
  let path: string;
  try {
    const u = new URL(raw, siteOrigin());
    // Only our own pages can be embedded.
    if (raw.startsWith("http") && u.origin !== siteOrigin() && !u.hostname.endsWith("essentiallysports.com") && u.hostname !== "localhost") return null;
    path = u.pathname;
  } catch {
    return null;
  }
  const disc = path.match(/^\/fanpulse\/(?:verdicts|nfl\/discussions)\/([A-Za-z0-9_-]+?)(?:-[a-z0-9-]*)?\/?$/);
  if (disc) {
    const id = disc[1].split("-")[0];
    const d = await getDiscussion(id);
    if (!d || d.status === "pending" || d.status === "archived") return null;
    return { type: "poll", id: d.id, title: d.question, path: pathFor(d), height: d.kind === "verdict" ? 520 : 460 };
  }
  const game = path.match(/^\/fanpulse\/nfl\/matchups\/([A-Za-z0-9_-]+)\/?$/);
  if (game) {
    const p = getProvider();
    const g = p.game(game[1]);
    if (!g) return null;
    return { type: "compare", id: g.id, title: `${p.team(g.awayTeamId)!.name} at ${p.team(g.homeTeamId)!.name}: key stats`, path, height: 640 };
  }
  return null;
}

export function iframeHtml(t: EmbedTarget, width?: number, height?: number): string {
  const src = `${siteOrigin()}/embed/${t.type}/${encodeURIComponent(t.id)}`;
  const h = Math.max(240, Math.min(height ?? t.height, 1600));
  const w = width ? `${Math.max(280, Math.min(width, 1200))}` : "100%";
  const title = t.title.replace(/"/g, "&quot;");
  return `<iframe class="fanpulse-embed-frame" src="${src}" title="${title} (ES FanPulse)" width="${w}" height="${h}" loading="lazy" style="border:0;width:100%;max-width:${width ? `${w}px` : "100%"}" allow="clipboard-write"></iframe><script async src="${siteOrigin()}/embed.js"></script>`;
}
