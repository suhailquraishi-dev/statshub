import { NextResponse } from "next/server";
import { ensureStats } from "@/lib/data/provider";
import { embedTargetFor, iframeHtml, siteOrigin } from "@/lib/server/embed";

/** oEmbed (https://oembed.com): paste a FanPulse link into a CMS and get the widget. JSON only. */
export async function GET(req: Request) {
  await ensureStats();
  const q = new URL(req.url).searchParams;
  const url = q.get("url");
  if ((q.get("format") ?? "json") !== "json") return NextResponse.json({ error: "Only JSON is supported." }, { status: 501 });
  if (!url) return NextResponse.json({ error: "Missing url." }, { status: 400 });
  const t = await embedTargetFor(url);
  if (!t) return NextResponse.json({ error: "Not an embeddable FanPulse page." }, { status: 404 });
  const maxW = Number(q.get("maxwidth")) || undefined;
  const maxH = Number(q.get("maxheight")) || undefined;
  const height = Math.min(t.height, maxH ?? t.height);
  return NextResponse.json(
    {
      version: "1.0", type: "rich", provider_name: "ES FanPulse", provider_url: `${siteOrigin()}/fanpulse`,
      title: t.title, html: iframeHtml(t, maxW, height), width: maxW ?? 600, height,
      cache_age: 300,
    },
    { headers: { "cache-control": "public, max-age=300" } },
  );
}
