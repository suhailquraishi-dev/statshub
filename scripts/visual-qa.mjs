// Visual QA: screenshots every page at 375/768/820/1024/1440 in light and dark,
// flags horizontal overflow, clipped text, tap targets under 44px, console
// errors and axe accessibility violations (serious/critical fail the run);
// then text size A++, 200% zoom and couch mode passes; then the core
// participation flow end to end. Baseline diffs warn on visual changes.
// Usage: BASE=http://localhost:3100 OUT=qa-shots node scripts/visual-qa.mjs
//        QA_APPROVE=1 ... saves the current shots as the baseline.
// The server needs FANPULSE_QA_ROUTES=1 for the error-state check.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(require.resolve("playwright", { paths: [process.env.NODE_PATH ?? "", "/usr/lib/node_modules", "/usr/local/lib/node_modules"] }))); }
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
const { AxeBuilder } = require("@axe-core/playwright");
const { PNG } = require("pngjs");
const pixelmatch = (await import("pixelmatch")).default;

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "qa-shots";
mkdirSync(OUT, { recursive: true });
const WIDTHS = [375, 768, 820, 1024, 1440];
const ALL_PAGES = [
  ["home", "/fanpulse"],
  ["matchup", "/fanpulse/nfl/matchups/2026-w12-hcm-rvh"],
  ["matchup-final", "/fanpulse/nfl/matchups/2026-w11-rvh-mfb"],
  ["discussion", "/fanpulse/nfl/discussions/d103-can-the-pioneers-defense-slow-down-the-bison"],
  ["glossary", "/fanpulse/glossary"],
  ["verdicts", "/fanpulse/verdicts"],
  ["embed-poll", "/embed/poll/d101"],
  ["embed-compare", "/embed/compare/2026-w12-hcm-rvh"],
  ["embed-host", "/fanpulse/qa-embed-host?id=d101"],
  ["daily", "/fanpulse/daily"],
  ["picks", "/fanpulse/picks"],
  ["team", "/fanpulse/nfl/teams/mfb"],
  ["account", "/fanpulse/account"],
];
const PAGES = process.env.ONLY ? ALL_PAGES.filter(([n]) => process.env.ONLY.split(",").includes(n)) : ALL_PAGES;
// Animations are disabled through prefers-reduced-motion (the app honours it), not by injecting styles mid-hydration.

async function audit(page) {
  return page.evaluate(() => {
    const issues = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > doc.clientWidth + 1) issues.push(`horizontal overflow: ${doc.scrollWidth} > ${doc.clientWidth}`);
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || el.closest(".sr-only, dialog:not([open]), .skip-link, details:not([open]) > :not(summary)")) continue;
      // Visually hidden text (screen-reader only) is 1x1 and clipped on purpose.
      if (r.width <= 1 && r.height <= 1) continue;
      if (r.right > doc.clientWidth + 1 && !el.closest(".fp-table-wrap, .fp-tabs")) issues.push(`off-screen right: <${el.tagName.toLowerCase()} class="${el.className}"> ${Math.round(r.right)}px`);
      const interactive = el.matches("button, a.fp-btn, summary, select, input:not([type=radio]):not([type=checkbox]), textarea, [role=tab], [role=radio]");
      if (interactive && (r.height < 44 || (r.width < 44 && !el.matches("a:not(.fp-btn)")))) issues.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}"`);
      if ((cs.overflow === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.textContent.trim()) issues.push(`clipped text: "${el.textContent.trim().slice(0, 40)}"`);
    }
    return [...new Set(issues)].slice(0, 15);
  });
}

async function axe(page) {
  const res = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  return res.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `axe ${v.impact}: ${v.id} (${v.nodes.length}) ${v.nodes[0]?.target?.join(" ")}`);
}

const browser = await chromium.launch();
let problems = 0;
const report = (label, issues) => {
  if (issues.length) { problems += issues.length; console.log(`✗ ${label}\n   ${issues.join("\n   ")}`); }
  else console.log(`✓ ${label}`);
};
for (const theme of ["light", "dark"]) {
  for (const w of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { try { localStorage.setItem("fp-theme", t); } catch {} }, theme);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    let docHtml = "";
    page.on("response", async (r) => { if (r.request().resourceType() === "document") docHtml = await r.text().catch(() => ""); });
    for (const [name, path] of PAGES) {
      await page.goto(BASE + path, { waitUntil: "networkidle" });
      if (process.env.DUMP && errors.some((e) => e.includes("418"))) {
        const { writeFileSync } = await import("node:fs");
        writeFileSync(`${OUT}/dump-server-${name}-${w}-${theme}.html`, docHtml);
        writeFileSync(`${OUT}/dump-client-${name}-${w}-${theme}.html`, await page.evaluate(() => document.documentElement.outerHTML));
      }
      const issues = [...(await audit(page)), ...(await axe(page))];
      if (errors.length) issues.push(...errors.splice(0).map((e) => `console: ${e.slice(0, 120)}`));
      report(`${name} ${w} ${theme}`, issues);
      if (theme === "light" || w === 375 || w === 1440) await page.screenshot({ path: `${OUT}/${name}-${w}-${theme}.png`, fullPage: true });
    }
    await ctx.close();
  }
}

// Extra passes for older readers: text size A++, 200% browser zoom (a 1440px
// screen at 200% lays out like 720px at 2x), and couch mode on a tablet.
const EXTRA = [
  { label: "A++", w: 375, text: "xl" }, { label: "A++", w: 1440, text: "xl" },
  { label: "zoom200", w: 720, h: 450, dsf: 2 },
  { label: "couch", w: 820, couch: true },
  // A reader on the West Coast with a German-language browser: dates and numbers must render the same
  // on server and client (a mismatch shows up as a React hydration error here).
  { label: "tz-locale", w: 1024, tz: "America/Los_Angeles", locale: "de-DE" },
];
for (const x of EXTRA) {
  const ctx = await browser.newContext({ viewport: { width: x.w, height: x.h ?? 900 }, deviceScaleFactor: x.dsf ?? 1, reducedMotion: "reduce", ...(x.tz ? { timezoneId: x.tz } : {}), ...(x.locale ? { locale: x.locale } : {}) });
  if (x.text) await ctx.addInitScript((t) => { try { localStorage.setItem("fp-text", t); } catch {} }, x.text);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [name, p] of PAGES.filter(([n]) => !x.couch || n.startsWith("matchup"))) {
    await page.goto(BASE + p, { waitUntil: "networkidle" });
    if (x.couch) {
      await page.getByRole("button", { name: "Couch mode" }).click();
      await page.waitForFunction(() => document.documentElement.dataset.couch === "on");
    }
    const issues = [...(await audit(page)), ...(await axe(page)), ...errors.splice(0).map((e) => `page error: ${e.slice(0, 120)}`)];
    report(`${name} ${x.label} ${x.w}`, issues);
    await page.screenshot({ path: `${OUT}/${name}-${x.label}-${x.w}.png`, fullPage: true });
  }
  await ctx.close();
}

// Baselines: warn (don't fail) on visual change; demo timestamps move.
const BASE_DIR = path.join(OUT, "baseline");
if (process.env.QA_APPROVE) {
  mkdirSync(BASE_DIR, { recursive: true });
  for (const f of readdirSync(OUT).filter((f) => f.endsWith(".png"))) copyFileSync(path.join(OUT, f), path.join(BASE_DIR, f));
  console.log(`Saved ${readdirSync(BASE_DIR).length} baseline shots.`);
} else if (existsSync(BASE_DIR)) {
  for (const f of readdirSync(OUT).filter((f) => f.endsWith(".png") && existsSync(path.join(BASE_DIR, f)))) {
    const a = PNG.sync.read(readFileSync(path.join(OUT, f)));
    const b = PNG.sync.read(readFileSync(path.join(BASE_DIR, f)));
    if (a.width !== b.width || a.height !== b.height) { console.log(`  ~ ${f}: size changed ${b.width}x${b.height} → ${a.width}x${a.height}`); continue; }
    const diff = pixelmatch(a.data, b.data, null, a.width, a.height, { threshold: 0.1 });
    const pct = (diff / (a.width * a.height)) * 100;
    if (pct > 0.5) console.log(`  ~ ${f}: ${pct.toFixed(2)}% pixels changed vs baseline`);
  }
}

if (process.env.ONLY) { await browser.close(); console.log(problems + " issues"); process.exit(problems ? 1 : 0); }
// End-to-end flow at phone width (keyboard and touch sized)
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const page = await ctx.newPage();
const step = (s) => console.log(`  → ${s}`);
const flowErrors = [];
page.on("pageerror", (e) => flowErrors.push(`${new URL(page.url()).pathname}: ${e.message.slice(0, 80)}`));
try {
  step("text size persists across pages");
  await page.goto(BASE + "/fanpulse", { waitUntil: "networkidle" });
  await page.locator(".fp-menu > summary").click();
  await page.getByRole("radio", { name: /Extra large/ }).click();
  await page.goto(BASE + "/fanpulse/glossary", { waitUntil: "networkidle" });
  if ((await page.evaluate(() => document.documentElement.dataset.text)) !== "xl") throw new Error("text size did not persist");
  await page.locator(".fp-menu > summary").click();
  await page.getByRole("radio", { name: /Standard/ }).click();

  step("dark theme and large text survive a recovered hydration error");
  await page.evaluate(() => { localStorage.setItem("fp-theme", "dark"); localStorage.setItem("fp-text", "lg"); });
  await page.goto(BASE + "/fanpulse/qa-hydration", { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const prefs = await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.text, document.querySelector("[data-qa=mismatch]")?.textContent]);
  if (prefs[2] !== "client render") throw new Error("QA mismatch page did not re-render on the client");
  if (prefs[0] !== "dark" || prefs[1] !== "lg") throw new Error(`preferences lost after hydration recovery: ${prefs.join(",")}`);
  await page.evaluate(() => { localStorage.setItem("fp-theme", "light"); localStorage.removeItem("fp-text"); });
  flowErrors.length = 0; // the forced mismatch is expected here

  step("error state renders with Try again");
  await page.goto(BASE + "/fanpulse/qa-error", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Try again" }).waitFor({ timeout: 5000 });
  flowErrors.length = 0; // the intentional error is expected here

  await page.goto(BASE + "/fanpulse/nfl/matchups/2026-w12-hcm-rvh", { waitUntil: "networkidle" });
  step("one period control on the matchup page");
  if ((await page.getByRole("radiogroup", { name: /Stats period/ }).count()) !== 1) throw new Error("expected exactly one period control");
  step("What's this? explains a stat and links to the glossary");
  await page.locator(".fp-explain summary").first().click();
  await page.locator(".fp-explain[open] p").first().waitFor();
  const href = await page.locator(".fp-explain[open] a").first().getAttribute("href");
  if (!href?.startsWith("/fanpulse/glossary#")) throw new Error("glossary link missing");
  step("couch mode toggles (tablet width; hidden on phones by design)");
  if (await page.getByRole("button", { name: "Couch mode" }).isVisible()) throw new Error("couch mode should be hidden on phones");
  await page.setViewportSize({ width: 820, height: 1000 });
  await page.getByRole("button", { name: "Couch mode" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.couch === "on");
  await page.getByRole("button", { name: "Exit couch mode" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  step("switch period to Last 5 games");
  const before = await page.locator(".fp-insights").first().innerText();
  await page.getByRole("radio", { name: "Last 5 games" }).first().click();
  const after = await page.locator(".fp-insights").first().innerText();
  if (before === after || !after.startsWith("Over their last 5")) throw new Error("explanation did not update with the period");
  step("vote while signed out opens sign-in");
  await page.locator(".fp-poll__opt").first().click();
  await page.getByRole("button", { name: "Vote", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({ path: `${OUT}/flow-signin-390.png` });
  await page.getByLabel("Email").fill("pat@example.com");
  await page.getByLabel("Display name").fill("Pat from Ohio");
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByText("Thanks, your vote is counted.").waitFor();
  step("vote counted once");
  await page.getByText("1 FanPulse vote · one per account").first().waitFor();
  step("comment with stat evidence");
  await page.getByLabel(/Your take/).fill("The Mariners have scored more lately, and it shows on third down.");
  await page.getByRole("button", { name: "Add a stat" }).click();
  await page.getByRole("button", { name: "Preview stat" }).click();
  await page.getByText("Preview · Stat evidence").waitFor();
  await page.getByRole("button", { name: "Attach to my comment" }).click();
  await page.getByRole("button", { name: "Post comment" }).click();
  await page.locator(".fp-comment").first().waitFor();
  await page.locator(".fp-comment .fp-evidence").first().waitFor();
  await page.screenshot({ path: `${OUT}/flow-comment-390.png`, fullPage: true });
  step("incompatible evidence is refused");
  await page.getByRole("button", { name: "No thanks" }).click().catch(() => {});
  await page.getByRole("button", { name: "Add a stat" }).click();
  await page.getByRole("button", { name: "Players" }).click();
  await page.getByLabel("Stat", { exact: true }).selectOption("pass_yds_pg");
  await page.getByLabel("Player", { exact: true }).selectOption("p-hcm-wr");
  await page.getByRole("button", { name: "Preview stat" }).click();
  await page.getByText(/can't be compared/).waitFor();
  await page.getByRole("button", { name: "Cancel" }).last().click();

  step("second fan reports the comment");
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  const p2 = await ctx2.newPage();
  await p2.goto(BASE + "/fanpulse/nfl/matchups/2026-w12-hcm-rvh", { waitUntil: "networkidle" });
  await p2.getByRole("button", { name: "Sign in", exact: true }).click();
  await p2.getByLabel("Email").fill("lee@example.com");
  await p2.getByLabel("Display name").fill("Lee");
  await p2.getByRole("button", { name: "Continue" }).click();
  await p2.waitForLoadState("networkidle");
  await p2.locator(".fp-comment").first().getByRole("button", { name: "Report" }).click();
  await p2.getByRole("button", { name: "Off topic" }).click();
  await p2.getByText("Reported. A moderator will review it.").waitFor();

  step("editor reviews the queue, approves a signal draft");
  const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const p3 = await ctx3.newPage();
  await p3.goto(BASE + "/fanpulse", { waitUntil: "networkidle" });
  await p3.getByRole("button", { name: "Sign in", exact: true }).click();
  await p3.getByLabel("Email").fill("qa.editor@essentiallysports.com");
  await p3.getByLabel("Display name").fill("QA Editor");
  await p3.getByRole("button", { name: "Continue" }).click();
  await p3.getByRole("link", { name: "Editor tools" }).click();
  await p3.waitForURL("**/editor");
  await p3.getByText("Reports: Off topic").waitFor();
  await p3.getByRole("button", { name: "Keep" }).click();
  await p3.getByText("Nothing to review.").waitFor();
  await p3.getByRole("button", { name: "Create draft" }).first().click();
  await p3.getByRole("button", { name: "Approve and publish" }).first().waitFor();
  await p3.screenshot({ path: `${OUT}/editor-1440-light.png`, fullPage: true });
  const edIssues = await audit(p3);
  if (edIssues.length) { problems += edIssues.length; console.log(`✗ editor 1440\n   ${edIssues.join("\n   ")}`); }
  await p3.setViewportSize({ width: 375, height: 900 });
  const edPhone = await audit(p3);
  if (edPhone.length) { problems += edPhone.length; console.log(`✗ editor 375\n   ${edPhone.join("\n   ")}`); }
  await p3.screenshot({ path: `${OUT}/editor-375-light.png`, fullPage: true });
  await p3.getByRole("button", { name: "Approve and publish" }).first().click();
  await p3.waitForLoadState("networkidle");

  step("editor creates a verdict; guardrails refuse a private-life question");
  const VQ = "Was the league right to fine the Hawks linebacker for that late hit?";
  await p3.setViewportSize({ width: 1440, height: 900 });
  await p3.reload({ waitUntil: "networkidle" });
  const vform = p3.locator("form", { has: p3.getByLabel("ES article link") });
  await vform.getByLabel("Question", { exact: true }).fill("Did he cross the line talking about his wife?");
  await vform.getByLabel("ES article link").fill("https://www.essentiallysports.com/nfl-sample/");
  await vform.getByLabel("Fact 1", { exact: true }).fill("The league reviewed the play after the game.");
  await vform.getByLabel("Source link for fact 1").fill("https://www.essentiallysports.com/nfl-sample/");
  await vform.getByLabel("Choice 1", { exact: true }).fill("Fair fine");
  await vform.getByLabel("Choice 2", { exact: true }).fill("Too harsh");
  await vform.getByLabel("Choice 3 (optional)").fill("Too soft");
  await vform.getByRole("checkbox", { name: /actions, rules or decisions/ }).check();
  await vform.getByRole("button", { name: "Save verdict as draft" }).click();
  await vform.getByText(/can't be about family members/).waitFor();
  await vform.getByLabel("Question", { exact: true }).fill(VQ);
  await vform.getByRole("button", { name: "Save verdict as draft" }).click();
  await p3.getByRole("listitem").filter({ hasText: VQ }).getByRole("button", { name: "Approve and publish" }).waitFor();
  await p3.getByRole("listitem").filter({ hasText: VQ }).getByRole("button", { name: "Approve and publish" }).click();
  await p3.getByRole("link", { name: VQ }).waitFor();

  step("newsletter results import shows as a separate line");
  const dist = p3.locator("section", { has: p3.getByRole("heading", { name: "Embeds and newsletter results" }) });
  await dist.getByLabel("Question or verdict").selectOption({ label: VQ });
  await dist.getByLabel("Or paste it").fill(JSON.stringify({ id: "poll_qa-1", question: VQ, choices: [{ id: "a", label: "Fair fine", votes: 30 }, { id: "b", label: "too harsh", votes: 12 }, { id: "c", label: "Others (Tell us in the comments)", votes: 3 }] }));
  await dist.getByRole("button", { name: "Import results" }).click();
  await dist.getByText(/Imported\./).waitFor();
  await p3.getByRole("link", { name: VQ }).click();
  await p3.waitForURL("**/fanpulse/verdicts/**");
  const verdictUrl = p3.url();
  const verdictId = new URL(verdictUrl).pathname.split("/").pop().split("-")[0];
  await p3.getByRole("button", { name: "See results" }).click();
  await p3.getByText("Newsletter readers (The Huddle) · 45 votes").waitFor();
  const vIssues = [...(await audit(p3)), ...(await axe(p3))];
  report("verdict page 1440 (editor)", vIssues);
  await p3.screenshot({ path: `${OUT}/verdict-1440-light.png`, fullPage: true });

  step("staff reply marked ES clarified is pinned first");
  await p3.getByLabel(/Your take/).fill("Staff note: the fine amount comes from the league's published schedule.");
  await p3.getByRole("button", { name: "Post comment" }).click();
  await p3.locator(".fp-comment").first().getByRole("button", { name: "Mark ES clarified" }).click();
  await p3.getByText(/ES clarified: an editor pinned this reply/).waitFor();

  step("share image is a PNG");
  const og = await p3.request.get(`${BASE}/api/og/discussion/${verdictId}`);
  if (og.status() !== 200 || !(og.headers()["content-type"] || "").includes("image/png")) throw new Error("share image failed");
  const oe = await p3.request.get(`${BASE}/api/oembed?url=${encodeURIComponent(new URL(verdictUrl).pathname)}`);
  if (!(await oe.json()).html?.includes(`/embed/poll/${verdictId}`)) throw new Error("oEmbed html missing the widget");

  step("signed-in fan votes inside the embedded widget on an article page");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${BASE}/fanpulse/qa-embed-host?id=${verdictId}`, { waitUntil: "networkidle" });
  const frame = page.frameLocator("iframe").first();
  await frame.getByText("Fair fine").click();
  await frame.getByRole("button", { name: "Vote", exact: true }).click();
  await frame.getByText(/1 FanPulse vote · one per account/).waitFor();
  const h = await page.locator("iframe").first().evaluate((f) => f.style.height);
  if (h === "460px") throw new Error("embed did not resize to its content");
  const hostIssues = await audit(page);
  report("embed host 390 after vote", hostIssues);
  await page.screenshot({ path: `${OUT}/embed-host-390-voted.png`, fullPage: true });

  step("signed-out reader signs in from the embed popup, then the vote counts");
  const ctx4 = await browser.newContext({ viewport: { width: 1024, height: 900 }, reducedMotion: "reduce" });
  const p4 = await ctx4.newPage();
  await p4.goto(`${BASE}/fanpulse/qa-embed-host?id=${verdictId}`, { waitUntil: "networkidle" });
  const f4 = p4.frameLocator("iframe").first();
  await f4.getByText("Too harsh").click();
  const [popup] = await Promise.all([p4.waitForEvent("popup"), f4.getByRole("button", { name: "Vote", exact: true }).click()]);
  await popup.waitForLoadState("networkidle");
  await popup.locator("#ps-email").fill("embed.reader@example.com");
  await popup.locator("#ps-name").fill("Embed Reader");
  await popup.locator("form", { has: popup.locator("#ps-email") }).getByRole("button", { name: "Continue" }).click();
  await f4.getByText(/2 FanPulse votes · one per account/).waitFor({ timeout: 15000 });

  step("embed votes show on the verdict page with their channel");
  await p3.goto(verdictUrl, { waitUntil: "networkidle" });
  await p3.getByRole("button", { name: "See results" }).click();
  await p3.getByText(/2 FanPulse votes · one per account/).waitFor();
  await p3.goto(`${BASE}/fanpulse/editor`, { waitUntil: "networkidle" });
  await p3.getByText("(2 via embeds)").waitFor();

  step("Daily Huddle: play five rounds, see the score and a 1-day streak");
  await page.goto(`${BASE}/fanpulse/daily`, { waitUntil: "networkidle" });
  for (let r = 0; r < 5; r++) {
    await page.locator(".fp-daily__choice").first().click();
    await page.getByRole("button", { name: r < 4 ? "Next round" : "See my result" }).click();
  }
  await page.locator(".fp-daily__score").waitFor();
  await page.getByText(/You're on a 1-day streak/).waitFor();
  report("daily result 390", [...(await audit(page)), ...(await axe(page))]);
  await page.screenshot({ path: `${OUT}/daily-result-390.png`, fullPage: true });

  step("Sunday Six: pick all six games and the tiebreaker");
  await page.goto(`${BASE}/fanpulse/picks`, { waitUntil: "networkidle" });
  const games = page.locator(".fp-pick");
  const n = await games.count();
  if (n !== 6) throw new Error(`expected 6 games on the slate, saw ${n}`);
  for (let k = 0; k < n; k++) await games.nth(k).locator(".fp-pick__opt").first().click();
  await page.getByLabel(/Tiebreaker/).fill("44");
  await page.getByRole("button", { name: "Save my picks" }).click();
  await page.getByText(/Saved\. You've picked 6 of 6 games/).waitFor();

  step("league: create, a second fan joins with the invite code, both appear");
  await page.getByLabel("Start a league").fill("QA Family League");
  await page.getByRole("button", { name: "Create league" }).click();
  await page.waitForURL("**/fanpulse/picks/leagues/**");
  const leagueCode = (await page.locator(".fp-code").innerText()).trim();
  await p2.goto(`${BASE}/fanpulse/picks/join/${leagueCode.toLowerCase()}`, { waitUntil: "networkidle" });
  await p2.getByRole("button", { name: "Join this league" }).click();
  await p2.getByRole("button", { name: "Leave league" }).waitFor();
  await p2.getByRole("rowheader", { name: /Pat from Ohio/ }).first().waitFor();
  await p2.getByRole("rowheader", { name: /Lee/ }).first().waitFor();
  report("league page 1280", [...(await audit(p2)), ...(await axe(p2))]);

  step("report card: grade the Bison after last week's final");
  await page.goto(`${BASE}/fanpulse/nfl/matchups/2026-w11-rvh-mfb`, { waitUntil: "networkidle" });
  const rc = page.locator(".fp-rc").filter({ hasText: "Bison report card" });
  for (const cat of ["Offense", "Defense", "Coaching", "Overall"]) await rc.getByRole("group", { name: cat }).getByText("A", { exact: true }).click();
  await rc.getByRole("button", { name: "Hand in my report card" }).click();
  await rc.getByText("1 fan graded").waitFor();
  await rc.locator(".fp-rc__letter").first().waitFor();

  step("favourite team shows first on Today; weekly email opt-in; editor queues it");
  await page.goto(`${BASE}/fanpulse/nfl/teams/mfb`, { waitUntil: "networkidle" });
  report("team page 390 signed in", [...(await audit(page)), ...(await axe(page))]);
  await page.getByRole("button", { name: "Make this my team" }).click();
  await page.getByText(/now your team/).waitFor();
  await page.goto(`${BASE}/fanpulse`, { waitUntil: "networkidle" });
  await page.locator(".fp-today").getByText("Mesa Flats Bison").waitFor();
  await page.screenshot({ path: `${OUT}/home-today-390.png`, fullPage: true });
  await page.goto(`${BASE}/fanpulse/account`, { waitUntil: "networkidle" });
  await page.getByRole("checkbox", { name: /Weekly FanPulse email/ }).check();
  await page.getByRole("button", { name: "Save settings" }).click();
  await page.getByText("Saved.").waitFor();
  await p3.goto(`${BASE}/fanpulse/editor`, { waitUntil: "networkidle" });
  await p3.getByRole("button", { name: "Queue this week's emails" }).click();
  await p3.getByText(/Your FanPulse week: Bison, picks and your streak/).waitFor();
  const preview = await p3.request.get(`${BASE}/api/v1/editor/digest-preview`);
  if (preview.status() !== 200 || !(await preview.text()).includes("Unsubscribe")) throw new Error("digest preview failed");

  step("unsubscribe page rejects a bad link politely");
  await page.goto(`${BASE}/fanpulse/unsubscribe?t=not-a-real-token`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Unsubscribe from the weekly email" }).click();
  await page.getByText(/isn't valid/).waitFor();
  console.log("✓ end-to-end flow");
} catch (e) {
  problems++;
  console.log(`✗ flow failed: ${e.message}`);
  await page.screenshot({ path: `${OUT}/flow-failure.png`, fullPage: true });
}
if (flowErrors.length) { problems += flowErrors.length; console.log("✗ page errors:", flowErrors); }
await browser.close();
console.log(problems ? `\n${problems} issue(s) found` : "\nNo issues found");
process.exit(problems ? 1 : 0);
