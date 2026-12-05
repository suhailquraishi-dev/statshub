// Visual QA: screenshots every page at 320/390/768/1024/1440/1920 (light mode only),
// flags horizontal overflow, clipped text and tap targets under 44px, repeats the
// check with Large and Extra large text at the narrowest and widest widths, runs axe (critical and serious
// findings) at 390 and 1440, then runs the core participation flow end to end.
// Usage: BASE=http://localhost:3100 node scripts/visual-qa.mjs
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(require.resolve("playwright", { paths: [process.env.NODE_PATH ?? "", "/usr/lib/node_modules", "/usr/local/lib/node_modules"] }))); }
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE ?? "http://localhost:3000";
const OUT = process.env.OUT ?? "qa-shots";
mkdirSync(OUT, { recursive: true });
// Widths from the UI refresh brief (Dec 2026): small phone, phone, tablet, small laptop, desktop.
const WIDTHS = process.env.WIDTHS ? process.env.WIDTHS.split(",").map(Number) : [320, 390, 768, 1024, 1440, 1920];
let AxeBuilder = null;
try { AxeBuilder = require("@axe-core/playwright").default ?? require("@axe-core/playwright").AxeBuilder; } catch { console.log("axe not available: accessibility scan skipped"); }
const ALL_PAGES = [
  ["home", "/fanpulse"],
  ["matchup", "/fanpulse/nfl/matchups/2026-w12-hcm-rvh"],
  ["matchup-final", "/fanpulse/nfl/matchups/2026-w11-rvh-mfb"],
  ["discussion", "/fanpulse/nfl/discussions/d103-can-the-pioneers-defense-slow-down-the-bison"],
  // Phase 2 pages (layout checks).
  ["verdicts", "/fanpulse/verdicts"],
  ["daily", "/fanpulse/daily"],
  ["picks", "/fanpulse/picks"],
  ["team", "/fanpulse/nfl/teams/hcm"],
  // Index pages added with the UI refresh.
  ["teams", "/fanpulse/nfl/teams"],
  ["standings", "/fanpulse/nfl/standings"],
  ["discussions", "/fanpulse/nfl/discussions"],
  ["glossary", "/fanpulse/glossary"],
  ["matchups", "/fanpulse/nfl/matchups"],
  ["play", "/fanpulse/play"],
  ["account", "/fanpulse/account"],
  // Development-only icon showcase (needs FANPULSE_QA_ROUTES=1).
  ["icons", "/fanpulse/dev/icons"],
];
// PAGES="home=/fanpulse,matchup=/fanpulse/nfl/matchups/<id>" checks other pages (e.g. real data); it skips the demo-only flow.
const CUSTOM = process.env.PAGES ? process.env.PAGES.split(",").map((x) => x.split("=")) : null;
const PAGES = CUSTOM ?? (process.env.ONLY ? ALL_PAGES.filter(([n]) => process.env.ONLY.split(",").includes(n)) : ALL_PAGES);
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
      if (cs.visibility === "hidden" || el.closest(".sr-only, .fp-menu__label, dialog:not([open]), .skip-link")) continue;
      if (r.right > doc.clientWidth + 1 && !el.closest(".fp-table-wrap, .fp-tabs, .fp-tick__view")) issues.push(`off-screen right: <${el.tagName.toLowerCase()} class="${el.className}"> ${Math.round(r.right)}px`);
      const interactive = el.matches("button, a.fp-btn, select, input:not([type=radio]):not([type=checkbox]), textarea, [role=tab], [role=radio]");
      // Touch layouts (under 1024px) need 44px targets; wide, mouse-first layouts use compact 36px controls.
      const min = innerWidth >= 1024 ? 36 : 44;
      if (interactive && (r.height < min || (r.width < min && !el.matches("a:not(.fp-btn)")))) issues.push(`small target ${Math.round(r.width)}x${Math.round(r.height)}: ${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}"`);
      if ((cs.overflow === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 1 && el.children.length === 0 && el.textContent.trim()) issues.push(`clipped text: "${el.textContent.trim().slice(0, 40)}"`);
    }
    // Icon system: every icon comes from <Icon> at a token size; nothing hand-drawn; icon-only buttons are named.
    const ICON_PX = { xs: 14, sm: 16, md: 18, nav: 20, lg: 24, feature: 32, empty: 44 };
    const root = parseFloat(getComputedStyle(doc).fontSize) / 16;
    for (const svg of document.querySelectorAll("svg")) {
      const r = svg.getBoundingClientRect();
      if (!r.width || svg.closest("dialog:not([open]), [hidden]")) continue;
      if (!svg.classList.contains("fp-icon")) {
        if (!svg.matches(".fp-chevron, .fp-brand__mark, .fp-source-mark") && !svg.closest(".fp-logo, .fp-crest, [class*=logo]")) issues.push(`svg outside the icon system: class="${svg.getAttribute("class") || ""}"`);
        continue;
      }
      const size = [...svg.classList].find((c) => c.startsWith("fp-icon--"))?.slice(9);
      const want = (svg.closest(".fp-btn") && size !== "sm" ? ICON_PX.md : ICON_PX[size]) * root;
      if (Math.abs(r.width - want) > 0.75 || Math.abs(r.height - want) > 0.75) issues.push(`icon ${svg.dataset.icon} (${size}) is ${Math.round(r.width * 10) / 10}x${Math.round(r.height * 10) / 10}, expected ${want}`);
      if (svg.getAttribute("aria-hidden") !== "true" && !svg.getAttribute("aria-label")) issues.push(`icon ${svg.dataset.icon} is neither hidden nor labelled`);
    }
    for (const b of document.querySelectorAll("button, a")) {
      if (b.querySelector("svg") && !b.textContent.trim() && !b.getAttribute("aria-label") && !b.querySelector("img[alt]:not([alt=''])")) issues.push(`icon-only control without a name: ${b.outerHTML.slice(0, 80)}`);
    }
    return [...new Set(issues)].slice(0, 15);
  });
}

// QA_CHROME: optional path to an installed Chrome, when Playwright's own browser is not downloaded.
const browser = await chromium.launch(process.env.QA_CHROME ? { executablePath: process.env.QA_CHROME } : {});
let problems = 0;
// Light mode only: the site has no dark theme.
// "xl" repeats the layout checks with the reader's Extra large text setting at the narrowest and widest widths.
for (const theme of ["light", "lg", "xl"]) {
  for (const w of WIDTHS) {
    if (theme !== "light" && w !== WIDTHS[0] && w !== WIDTHS[WIDTHS.length - 1]) continue;
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
    if (theme !== "light") await ctx.addInitScript((t) => { try { localStorage.setItem("fp-text", t); } catch {} }, theme);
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
      const issues = await audit(page);
      if (AxeBuilder && theme === "light" && (w === 390 || w === 1440)) {
        const res = await new AxeBuilder({ page }).analyze();
        for (const v of res.violations.filter((x) => x.impact === "critical" || x.impact === "serious")) {
          issues.push(`axe ${v.impact}: ${v.id} (${v.nodes.length}) e.g. ${v.nodes[0].target.join(" ").slice(0, 80)}`);
        }
      }
      if (errors.length) issues.push(...errors.splice(0).map((e) => `console: ${e.slice(0, 120)}`));
      if (issues.length) { problems += issues.length; console.log(`✗ ${name} ${w} ${theme}\n   ${issues.join("\n   ")}`); }
      else console.log(`✓ ${name} ${w} ${theme}`);
      await page.screenshot({ path: `${OUT}/${name}-${w}-${theme}.png`, fullPage: true });
    }
    await ctx.close();
  }
}

if (process.env.ONLY || CUSTOM) { await browser.close(); console.log(problems + " issues"); process.exit(0); }
// End-to-end flow at phone width (keyboard and touch sized)
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const page = await ctx.newPage();
const step = (s) => console.log(`  → ${s}`);
const flowErrors = [];
page.on("pageerror", (e) => flowErrors.push(e.message));
try {
  await page.goto(BASE + "/fanpulse/nfl/matchups/2026-w12-hcm-rvh", { waitUntil: "networkidle" });
  step("switch period to Last 5 games");
  const before = await page.locator(".fp-keys").first().innerText();
  await page.getByRole("radio", { name: "Last 5 games" }).first().click();
  await page.waitForFunction((b) => document.querySelector(".fp-keys")?.innerText !== b, before);
  const after = await page.locator(".fp-keys").first().innerText();
  if (before === after) throw new Error("key stats did not update with the period");
  step("vote while signed out opens sign-in");
  if (await page.getByRole("button", { name: "Submit vote", exact: true }).count()) throw new Error("Submit vote shows before a choice");
  // Pending choice can change freely; only Submit sends it.
  await page.locator(".fp-vote__opt").nth(1).click();
  await page.locator(".fp-vote__opt").first().click();
  if (await page.locator(".fp-vote__opt.is-on").count() !== 1) throw new Error("more than one option looks selected");
  if (await page.getByRole("dialog").isVisible()) throw new Error("choosing an option opened sign-in");
  await page.getByRole("button", { name: "Submit vote", exact: true }).click();
  await page.getByRole("dialog").waitFor();
  await page.screenshot({ path: `${OUT}/flow-signin-390.png` });
  await page.getByLabel("Email").fill("pat@example.com");
  await page.getByLabel("Display name").fill("Pat from Ohio");
  await page.getByRole("button", { name: "Sign in and continue" }).click();
  await page.getByText("Your vote is counted.").waitFor();
  step("vote counted once");
  await page.getByText("1 vote · one per account").first().waitFor();
  step("explore all stats keeps every row");
  await page.getByText("All stats").first().click();
  await page.locator("[role=tabpanel] .fp-compare tbody tr").first().waitFor();
  if (await page.locator("[role=tabpanel] .fp-compare tbody tr").count() < 3) throw new Error("all stats table lost rows");
  step("see the games behind a number");
  await page.getByRole("button", { name: "Show games" }).first().click();
  await page.locator(".fp-behind__list li").first().waitFor();
  step("use a key stat in my reply");
  await page.getByRole("button", { name: "Use in reply" }).first().click();
  await page.getByText("Preview · Stat evidence").waitFor();
  await page.getByRole("button", { name: "Remove stat" }).click();
  const flowIssues = await audit(page);
  if (flowIssues.length) { problems += flowIssues.length; console.log(`✗ matchup (stats open) 390\n   ${flowIssues.join("\n   ")}`); }
  step("comment with stat evidence");
  await page.getByLabel("Write a comment").fill("The Mariners have scored more lately, and it shows on third down.");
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
  await p2.getByRole("button", { name: "Sign in and continue" }).click();
  await p2.waitForLoadState("networkidle");
  await p2.locator(".fp-comment").first().getByRole("button", { name: "Report" }).click();
  await p2.getByRole("button", { name: "Off topic" }).click();
  await p2.getByText("Reported. A moderator will review it.").waitFor();

  step("editor reviews the queue, approves a signal draft");
  const ctx3 = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const p3 = await ctx3.newPage();
  await p3.goto(BASE + "/fanpulse/nfl/standings", { waitUntil: "networkidle" });
  await p3.getByRole("button", { name: "Sign in", exact: true }).click();
  await p3.getByLabel("Email").fill("qa.editor@essentiallysports.com");
  await p3.getByLabel("Display name").fill("QA Editor");
  await p3.getByRole("button", { name: "Sign in and continue" }).click();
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
