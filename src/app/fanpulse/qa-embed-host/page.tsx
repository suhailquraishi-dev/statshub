import { notFound } from "next/navigation";
import Script from "next/script";
import { listDiscussions } from "@/lib/store/store";

export const dynamic = "force-dynamic";

/**
 * QA only: a fake article page that embeds FanPulse widgets with the real loader.
 * The article body is plain HTML (not React-managed), like a real ES article, so the
 * loader can replace the placeholders without disturbing React.
 */
export default async function QaEmbedHost({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  if (process.env.NODE_ENV === "production" && process.env.FANPULSE_QA_ROUTES !== "1") notFound();
  const { id } = await searchParams;
  const target = (id ?? (await listDiscussions({ kind: "verdict" }))[0]?.id ?? "d101").replace(/[^A-Za-z0-9_-]/g, "");
  const article = `
    <p class="fp-eyebrow">Sample ES article (QA host page)</p>
    <h1 class="fp-page-title">A sample story with a FanPulse poll inside</h1>
    <p>This page stands in for an EssentiallySports article. The widget below loads through the embed script, reserves its space, then resizes to fit.</p>
    <div class="fanpulse-embed" data-src="/embed/poll/${target}" data-height="460" data-title="FanPulse poll"></div>
    <p>The story continues after the poll. The text below must not jump when the widget loads.</p>
    <div class="fanpulse-embed" data-src="/embed/compare/2026-w12-hcm-rvh" data-height="640" data-title="FanPulse matchup stats"></div>`;
  return (
    <main id="main" className="fp-main fp-inner">
      <article className="fp-container fp-stack" style={{ maxWidth: 720 }} dangerouslySetInnerHTML={{ __html: article }} />
      <Script src="/embed.js" strategy="afterInteractive" />
    </main>
  );
}
