# AI edit log

Newest first. See CLAUDE.md for the format.

## 2026-12-02 — Suhail Quraishi: Phase 2a polish + foundation (branch suhail/fanpulse-mvp)
Status: committed, not pushed (this cloud session cannot push; delivered as statshub.bundle).

What changed and why (see project-docs/phase-2-plan.md, Phase 2a):
- UI for 55+ readers: one sticky period control per matchup page; stacked stat rows on phones; game
  header with big kickoff time and relative "in N days"; ES mark (copied read-only from design-tools) and
  Lucide icons; text size control A/A+/A++ (all fonts now rem, so everything scales and browser font
  settings are respected); couch mode for tablets/TVs (1.3x type, one column, refresh every 60s);
  "What's this?" on every stat + /fanpulse/glossary; "How we get these numbers" drawer; error state with
  Try again; offline notice; comment-sort skeleton + retry; poll % count-up; privacy page.
- Foundation: store split into business rules (store.ts, async) over a Repo interface with memory and
  PostgreSQL backends (schema.sql, auto-migrate, `npm run db:migrate`); optional Redis rate limits
  (dependency-free RESP client); identity layer with prototype cookie or ES SSO JWT (jose, JWKS/PEM);
  job runner (`npm run jobs`: refresh-provider, detect-signals, cleanup) + editor trigger route.
- Fonts are self-hosted from @fontsource: builds failed twice fetching Google Fonts.
- Demo kickoffs are now relative to today (past games were showing as "Upcoming").
- Removed route loading.tsx files: in Next 15.5 they stopped router.refresh() from updating the page after
  sign-in (editor link never appeared). Skeletons are used for client-side loads instead.

Tests: `npm test` and `npm run test:pg` 34 passed each (store suite on both backends, incl. concurrent
votes counting once; ES SSO token checks; jobs idempotency; RESP parser); Redis rate-limit test passed
against a real redis-server (runs when REDIS_URL is set). Visual QA: 5 pages x 375/768/820/1024/1440 x
light/dark + A++ (375, 1440) + 200% zoom + couch (820) = 67 checks with axe WCAG 2.2 AA, plus the
end-to-end flow: all passing on the final run; baselines saved. Data verified to survive a server restart.

Unverified / known:
- A rare React #418 hydration error still appears about once per 70 page loads in production builds
  (seen once on the glossary page in one of the last three runs, none in the final run). It also
  happened before Phase 2a and on a bare page under Next 16, so it looks like a framework race.
- ES SSO is tested with a locally generated key only; real ES issuer/JWKS/cookie values are needed.
- "What changed since kickoff" strip from the plan is deferred: it needs stored pregame snapshots from a
  real provider.

## 2026-12-02 — Suhail Quraishi: Phase 2 plan (branch suhail/fanpulse-mvp)
Status: committed, not pushed.

What: added `project-docs/phase-2-plan.md`, an approved plan for the next phase. It covers UI polish for
55+ readers, foundation (Postgres/Redis, ES SSO, real provider), new features (The Verdict, Sunday Six
pick'em, Daily Huddle puzzle, Hot Seat, Report Card, Legends, game-day companion, Ask the Numbers), embeds
(article iframes + oEmbed, beehiiv newsletter polls, share images) and measurement.
Why: grounded in audience research (AARP, Scarborough/S&P, L.E.K., NN/g, WCAG 2.2) and ES GA4 data
(2026-11-30): newsletters and Reddit lead traffic; controversy stories top the charts.
Tests: none (docs only).

## 2026-11-21 — Suhail Quraishi: ES FanPulse MVP prototype (branch suhail/fanpulse-mvp)
Status: committed, not pushed.

What: built the FanPulse MVP from the PRD in an empty repo. Next.js 15 + TypeScript. Provider adapter with
a demo provider (fictional teams), comparison engine with plain-English explanations, immutable evidence
snapshots, polls, comments, reactions, reports, moderation, editor tools, stat-signal drafts, ranking,
analytics events, SEO basics. Styling uses the ES design tokens (read from the design-tools repo, not
edited), adapted for 55+ readers.

Why: the PRD asks for an NFL-first stats and conversation destination; the stats provider is still an open
decision (PRD §18), so the adapter and demo data let product and editorial review the experience now.

Tests: `npm test` (25 tests: comparison rules, evidence contract and immutability, one vote per account,
moderation permissions, auto-hold, rate limit, idempotency, editorial workflow, signals, ranking).
Visual QA: `npm run qa` at 375/768/1024/1440, light and dark, plus the end-to-end flow. Passing.

Unverified / known:
- Downgraded from Next 16.4.6 to 15.5.29: 16.4.6 threw hydration error #418 on about half of second full
  page loads, even on a bare page. On 15.5.29 it appeared once in 32 QA page loads and 0 in 48 targeted
  repeats; likely the same framework race, not app code.
- Data is in memory: restarting the server clears votes and comments. Needs PostgreSQL + Redis.
- Sign-in is a prototype (signed cookie, no email verification). Needs ES identity or a managed provider.
- Related-coverage links are sample headlines.
