import { ImageResponse } from "next/og";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { getDiscussion, pollResults } from "@/lib/store/store";
import { OG, OgBrand, ogFonts, ogSize } from "@/lib/server/og";

export const runtime = "nodejs";

/** Share/newsletter image for a question or verdict: the question and the current FanPulse split. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  await ensureStats();
  const { id } = await params;
  const d = await getDiscussion(id);
  if (!d || d.status === "pending" || d.status === "archived") return new Response("Not found", { status: 404 });
  const poll = await pollResults(d.id);
  const { width, height, scale: s } = ogSize(req);
  const demo = getProvider().isDemo;
  const rows = poll.options.slice(0, 4);
  return new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", background: OG.bg, padding: 56 * s, fontFamily: "Roboto", color: OG.ink, gap: 22 * s }}>
        <OgBrand s={s} note={d.kind === "verdict" ? "Fan verdict" : "Fan poll"} />
        <div style={{ display: "flex", fontSize: (d.question.length > 70 ? 46 : 54) * s, fontWeight: 700, lineHeight: 1.15 }}>{d.question}</div>
        {poll.total > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 * s, marginTop: 8 * s }}>
            {rows.map((o) => (
              <div key={o.id} style={{ display: "flex", alignItems: "center", gap: 16 * s }}>
                <div style={{ display: "flex", width: 300 * s, fontSize: 26 * s }}>{o.label}</div>
                <div style={{ display: "flex", flex: 1, height: 22 * s, background: OG.track, borderRadius: 999 }}>
                  <div style={{ display: "flex", width: `${Math.max(2, o.pct)}%`, height: "100%", background: OG.blue, borderRadius: 999 }} />
                </div>
                <div style={{ display: "flex", width: 90 * s, justifyContent: "flex-end", fontFamily: "Roboto Condensed", fontWeight: 800, fontSize: 34 * s }}>{o.pct}%</div>
              </div>
            ))}
            <div style={{ display: "flex", fontSize: 22 * s, color: OG.ink3 }}>{poll.total.toLocaleString("en-US")} FanPulse vote{poll.total === 1 ? "" : "s"} | one per account{demo ? " | demo data" : ""}</div>
          </div>
        ) : (
          <div style={{ display: "flex", alignSelf: "flex-start", marginTop: 8 * s, padding: `${14 * s}px ${26 * s}px`, background: OG.blue, color: "#fff", borderRadius: 12 * s, fontSize: 30 * s, fontWeight: 700 }}>Vote now | make your case</div>
        )}
        <div style={{ display: "flex", marginTop: "auto", paddingTop: 18 * s, borderTop: `${2 * s}px solid ${OG.line}`, justifyContent: "space-between", fontSize: 22 * s, color: OG.ink3 }}>
          <div style={{ display: "flex" }}>{d.kind === "verdict" ? "Read the facts, then give your verdict" : "Check the numbers, then make your case"}</div>
          <div style={{ display: "flex" }}>EssentiallySports{demo ? " | demo data" : ""}</div>
        </div>
      </div>
    ),
    { width, height, fonts: await ogFonts(), headers: { "cache-control": "public, max-age=300" } },
  );
}
