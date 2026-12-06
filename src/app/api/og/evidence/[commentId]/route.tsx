import { ImageResponse } from "next/og";
import { ensureStats } from "@/lib/data/provider";
import { formatValue, PLAYER_METRICS, TEAM_METRICS } from "@/lib/data/metrics";
import { repo } from "@/lib/store/store";
import { OG, OgBrand, ogFonts, ogSize } from "@/lib/server/og";

export const runtime = "nodejs";

/** Share image for a stat evidence card, drawn from the stored (immutable) snapshot. */
export async function GET(req: Request, { params }: { params: Promise<{ commentId: string }> }) {
  await ensureStats();
  const { commentId } = await params;
  const c = await repo().commentById(commentId);
  if (!c || c.status !== "visible" || !c.evidence) return new Response("Not found", { status: 404 });
  const ev = c.evidence;
  const m = [...TEAM_METRICS, ...PLAYER_METRICS].find((x) => x.code === ev.metricCode)!;
  const { width, height, scale: s } = ogSize(req);
  const max = Math.max(...ev.entities.map((e) => Math.abs(e.value ?? 0)), 1e-9);
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: OG.bg, padding: 56 * s, fontFamily: "Roboto", color: OG.ink, gap: 20 * s }}>
        <OgBrand s={s} note="Stat evidence" />
        <div style={{ display: "flex", fontSize: 48 * s, fontWeight: 700 }}>{ev.metricLabel}</div>
        <div style={{ display: "flex", fontSize: 24 * s, color: OG.ink3 }}>{ev.windowLabel} | {ev.season} {ev.seasonType === "regular" ? "regular season" : "postseason"} | {ev.higherIsBetter ? "higher is better" : "lower is better"}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 * s, marginTop: 10 * s }}>
          {ev.entities.map((e) => (
            <div key={e.id} style={{ display: "flex", flexDirection: "column", gap: 8 * s }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div style={{ display: "flex", fontSize: 30 * s }}>{e.label} ({e.sampleSize} games)</div>
                <div style={{ display: "flex", fontFamily: "Roboto Condensed", fontWeight: 800, fontSize: 52 * s }}>{formatValue(m, e.value)}</div>
              </div>
              <div style={{ display: "flex", height: 16 * s, background: OG.track, borderRadius: 999 }}>
                <div style={{ display: "flex", width: `${Math.max(3, (Math.abs(e.value ?? 0) / max) * 100)}%`, height: "100%", background: OG.blue, borderRadius: 999 }} />
              </div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: "auto", fontSize: 20 * s, color: OG.ink3 }}>Source: {ev.provider}{ev.isDemo ? " (fictional demo data)" : ""} | Evidence supports an argument; it doesn&apos;t prove it.</div>
      </div>
    ),
    { width, height, fonts: await ogFonts(), headers: { "cache-control": "public, max-age=3600" } },
  );
}
