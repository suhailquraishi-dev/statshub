import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { createVerdict, moderateDiscussion, resetDB, signIn } from "@/lib/store/store";
import { embedTargetFor, iframeHtml } from "@/lib/server/embed";
import { runJob } from "@/lib/jobs";

beforeEach(async () => { await resetDB(); });

describe("oEmbed targets", () => {
  it("maps discussion, verdict and matchup URLs to widgets", async () => {
    const d = await embedTargetFor("/fanpulse/nfl/discussions/d101-which-offense-would-you-trust-in-a-close-game");
    expect(d).toMatchObject({ type: "poll", id: "d101" });
    const m = await embedTargetFor("http://localhost:3000/fanpulse/nfl/matchups/2026-w12-hcm-rvh");
    expect(m).toMatchObject({ type: "compare", id: "2026-w12-hcm-rvh" });
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    const v = await createVerdict(ed.id, {
      question: "Was the fine for that late hit fair?", sourceUrl: "https://www.essentiallysports.com/x/",
      facts: [{ text: "The league reviewed the play.", sourceUrl: "https://www.essentiallysports.com/x/" }], options: ["Yes", "No"], attest: true,
    });
    expect(await embedTargetFor(`/fanpulse/verdicts/${v.id}-${v.slug}`)).toBeNull(); // still a draft
    await moderateDiscussion(ed.id, v.id, "approve_discussion");
    expect(await embedTargetFor(`/fanpulse/verdicts/${v.id}-${v.slug}`)).toMatchObject({ type: "poll", id: v.id });
  });

  it("refuses other sites and unknown pages", async () => {
    expect(await embedTargetFor("https://evil.example.com/fanpulse/nfl/discussions/d101-x")).toBeNull();
    expect(await embedTargetFor("/fanpulse/glossary")).toBeNull();
    expect(await embedTargetFor("/fanpulse/nfl/matchups/nope")).toBeNull();
  });

  it("builds a lazy, titled iframe with bounded size and escaped title", async () => {
    const html = iframeHtml({ type: "poll", id: "d101", title: 'Say "hi"', path: "/x", height: 9999 }, 100);
    expect(html).toContain('loading="lazy"');
    expect(html).toContain("&quot;hi&quot;");
    expect(html).toContain('height="1600"');
    expect(html).toContain('width="280"');
    expect(html).toContain("/embed.js");
  });
});

describe("embed loader script", () => {
  const src = readFileSync("public/embed.js", "utf8");
  it("stays small and checks message origin and source", () => {
    expect(Buffer.byteLength(src)).toBeLessThan(30_000);
    expect(src).toContain("e.origin !== f.origin");
    expect(src).toContain("e.source !== f.iframe.contentWindow");
    expect(src).toContain('loading = "lazy"');
    expect(src).toContain("min-height");
  });
});

describe("newsletter sync job", () => {
  it("skips cleanly without an API key", async () => {
    delete process.env.BEEHIIV_API_KEY;
    const r = await runJob("sync-newsletter-polls");
    expect(r.ok).toBe(true);
    expect(r.summary).toMatch(/^skipped/);
  });
});
