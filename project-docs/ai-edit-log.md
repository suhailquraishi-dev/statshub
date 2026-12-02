# AI edit log

Newest first. See CLAUDE.md for the format.

## 2026-12-02 — Suhail Quraishi: Phase 2c habit features (branch suhail/fanpulse-mvp)
Status: committed, not pushed (this cloud session cannot push or deploy; delivered as statshub.bundle).

What changed and why (project-docs/phase-2-plan.md, Phase 2c):
- Daily Huddle (/fanpulse/daily): original daily "higher or lower?" puzzle, 5 rounds from provider team
  stats, date-seeded and frozen when first created; values revealed only after each answer; the server
  scores answers (first play per day counts); streaks in US Eastern days; emoji-free share text; editors
  preview today/tomorrow and can regenerate a future puzzle.
- Sunday Six (/fanpulse/picks): free weekly pick'em for the current week's games (up to 6) plus a
  total-points tiebreaker; picks lock at kickoff on the server; weekly and season standings; private
  leagues with 6-character codes (no I/O/0/1), invite links, join/leave, limits (10 leagues, 200 members).
  "Just for fun: no prizes, no betting"; no odds or spreads.
- Report Card: grade your team A–F (offense, defense, coaching, overall) from final to 4 days after
  kickoff; letters from averages; on final matchup pages and team pages.
- Team pages (/fanpulse/nfl/teams/[id]): next/last game, season stats vs league average with rank,
  last-5 form, players, discussions and verdicts, report card, "Make this my team".
- Favourite team + home "Today" cards (puzzle, picks, my team); account page (/fanpulse/account) with
  favourite team and opt-in weekly email (separate from ES newsletters).
- Weekly digest + Saturday pick'em reminder written to an email outbox (EmailSender interface; ESP
  adapter is a follow-up), idempotent per reader per week, signed one-click unsubscribe (POST), editor
  preview/queue/outbox list without email addresses. Jobs: send-digests, pickem-reminders.
- Demo provider: 12 fictional teams; 6 games this week; 6 finals last week dated "yesterday" so report
  cards are open in the demo.
- Fixes found in QA: nav wraps at large text; scrollable tables are focusable regions; crest colour
  contrast; league invite link no longer reads window during render (hydration safety).

Tests: `npm test` and `npm run test:pg`: 68 passed each (puzzle determinism/provider values/no ties/
server scoring/one play/streaks/regenerate; pick'em slate/locks/scoring/tiebreak/leagues/codes/limits;
report card window/re-grade/letters; digest content/opt-in/idempotency/unsubscribe/no emails for
editors; reminders). Visual QA final run: 186 page checks (13 pages x 5 widths x 2 themes + A++, zoom,
couch, LA + German locale) with axe, and the full flow including puzzle, picks, league join by code,
report card, favourite team, digest opt-in + queue, unsubscribe: flow passed.

Unverified / known:
- Rare React #418 hydration errors in long QA runs (6 in the final run, ~3%); 0 of 40 isolated loads of
  the most-affected page. Same pattern as before; React recovers and preferences are kept.
- No email service is connected: digests and reminders wait in the outbox.

## 2026-12-02 — Suhail Quraishi: Phase 2b verdicts, embeds, newsletter loop (branch suhail/fanpulse-mvp)
Status: committed, not pushed (this cloud session cannot push or deploy; delivered as statshub.bundle).

What changed and why (project-docs/phase-2-plan.md, Phase 2b):
- Fan verdicts: `kind: "verdict"` discussions with the ES source article and sourced facts. Guardrails:
  allowed source hosts, every fact needs an https source, editor attestation, private-subject word check
  (refuses questions about wives, family, etc.), pending until approved, auto-lock after 5 reports in 30 min.
  Pages /fanpulse/verdicts and /fanpulse/verdicts/[id-slug]; home section; "Verdicts" nav; editor form.
  Validated by The Huddle already running verdict-style newsletter polls (read-only check via beehiiv).
- "ES clarified": one pinned staff reply per discussion; respect-first guideline above the comment box.
- Embeds: /embed/poll/[id] and /embed/compare/[gameId], public/embed.js loader (3.6 KB, reserves space,
  lazy, origin-checked resize), popup sign-in for signed-out readers, vote channel (site/embed) recorded,
  /api/oembed, frame-ancestors headers (embeds: ES only; all other pages: same origin).
- Share images via next/og: /api/og/discussion/[id] and /api/og/evidence/[commentId] (?w=600 for email);
  share buttons (copy, Facebook, Reddit, X, email).
- Newsletter results: import beehiiv poll JSON (shape confirmed: choices[].label/votes) or CSV; choices
  mapped to options by label, unmatched as "Other answers"; shown as "Newsletter readers (…)", never merged
  with one-per-account FanPulse votes; aggregates only (no subscriber identities). Optional job
  `sync-newsletter-polls` with BEEHIIV_API_KEY: endpoint path UNVERIFIED (docs host unreachable here).
- Fixes found during QA:
  - ids could contain "-" (base64url), breaking /{id}-{slug} URLs for every editor-created question since
    2a; ids are now hex. Regression test added.
  - a recovered React hydration error reset dark mode/large text to defaults; PrefsKeeper re-applies them
    (proved with a QA page that forces a mismatch).
  - comment/newsletter times now use a fixed ET zone and numbers use en-US, so server and browser render
    identical text for readers in any zone/locale (new QA pass: Los Angeles + German browser).
  - QA host page renders its article as plain HTML so the loader never touches React-managed DOM.

Tests: `npm test` and `npm run test:pg`: 52 passed each (verdict rules, auto-lock, clarified, channels,
newsletter JSON/CSV/mapping/re-sync, oEmbed, loader checks, id safety). Visual QA final run: 127 page checks
(9 pages x 5 widths x 2 themes + A++, 200% zoom, couch, tz/locale) with axe WCAG 2.2 AA, and the full
20-step flow including verdict creation, newsletter import, ES clarified, share image, embed vote signed in
and via popup sign-in: flow passed. Data verified to survive a restart (votes by channel, newsletter counts,
clarified pin).

Unverified / known:
- Rare React #418 hydration errors still appear in long QA runs (about 2-3% of page loads; 4 in the final
  run). Not reproducible in isolation (0 of 135 targeted loads) and seen on a bare page under Next 16, so it
  looks like a framework race; React recovers and reader preferences are now preserved.
- beehiiv live sync endpoint path; WordPress oEmbed provider registration (ES CMS team); A/B test of embeds
  on real ES articles (needs the ES site).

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
