# ES FanPulse (statshub): instructions for Claude

ES FanPulse is an EssentiallySports concept: NFL matchup stats plus evidence-based fan discussion
(PRD: "ES FanPulse Full PRD", Nov 2026). It is independent of FrameUp. These rules are adapted from the
FrameUp repo's working rules and apply to every session.

## Start of every session
1. Read the top of `project-docs/ai-edit-log.md` to see what others are doing.
2. `git fetch origin` and compare with `origin/main` before assuming anything is current.

## Working together
- Work on a local branch named `<your-name>/<short-topic>` (e.g. `suhail/fanpulse-mvp`). Commit as you go.
- **Never push without the person you work for saying "push"** in this session. Never force-push `main`,
  never rewrite or revert someone else's commits without asking.
- Conflicts: never resolve by dropping the other side's code. If it is not a plain list, stop and ask.
- Commits carry the real person's git name and email. Every edit-log entry starts with the person's name.
- Never edit the design-tools repo (`essentiallysports-tech/essentiallysports-design-tools`). It is a
  read-only reference for the ES design tokens.

## Edit log (`project-docs/ai-edit-log.md`)
Add an entry at the top for every change: `## YYYY-MM-DD — <Name>: <what> (branch <branch>)`, then status
(`in progress` / `committed, not pushed` / `pushed in <sha>`), what changed and why, tests run, and anything
unverified.

## Security and data (non-negotiable)
- Never read, print, store or paste secrets. Keys live in the host's env and a git-ignored `.env.local`.
- Never fabricate participation: no seeded comments or votes, no fake fan accounts (PRD §8, §11, §17).
- Never invent numbers. Every figure shown comes from the stats provider. While `provider.isDemo` is true
  the site shows the "Demo data" banner, uses fictional teams, and is noindexed.
- Evidence values are always rebuilt server-side from the provider, never accepted from the client.
- Never expose user emails in public views.

## Code and design rules
- Stack: Next.js 15 (App Router) + React 19 + TypeScript. Stay on Next 15.5.x: Next 16.4.6 threw an
  intermittent hydration error (#418) on every page, even a bare one, after a second full page load.
- Data flows through `src/lib/data/provider.ts` (adapter). UI never reads vendor payloads.
- Stats logic: `src/lib/stats/` (compare, evidence, signals, ranking).
- Participation store: `src/lib/store/store.ts` holds every business rule (async API). Data access goes
  through the `Repo` interface (`repo.ts`) with two backends: `memory.ts` (default, zero-config demo) and
  `postgres.ts` (`DATABASE_URL`; schema in `schema.sql`, plain parameterised SQL, auto-migrates).
  New rules go in store.ts; a new query goes in both backends and must pass the store tests on both.
- Rate limits: `src/lib/store/ratelimit.ts` (Redis when `REDIS_URL` is set, else per process).
- Sign-in: pages and routes only call `currentUser()` (`src/lib/server/session.ts`). `identity.ts` picks
  `prototype` (own cookie) or `jwt` (ES SSO token, verified with `jose`) from `IDENTITY_PROVIDER`.
- Jobs: `src/lib/jobs/` (refresh-provider, detect-signals, cleanup), run by `npm run jobs`, or by editors via
  `POST /api/v1/editor/jobs/:name`. Jobs must be idempotent.
- Verdicts (`kind: "verdict"` discussions): `createVerdict` in store.ts enforces an ES source article,
  sourced facts, an editor attestation and a private-subject word check; threads auto-lock on report bursts.
  Never seed verdicts: their facts would be invented.
- Embeds: `/embed/*` pages (no site chrome) + `public/embed.js` loader + `/api/oembed`. The loader may only
  change DOM it owns; never point it at React-rendered nodes (it caused hydration errors on the QA host).
  Framing is limited by `frame-ancestors` headers in `next.config.ts`.
- Newsletter results: `src/lib/newsletter/parse.ts` (beehiiv JSON/CSV). Only aggregate counts are stored and
  they are always shown apart from one-per-account FanPulse votes.
- Habit features: `src/lib/puzzle/` (Daily Huddle; numbers frozen per day, server scores), `src/lib/pickem/`
  (Sunday Six; server-side kickoff locks, no odds/prizes), `src/lib/reportcard.ts`, `src/lib/digest/`
  (outbox via `EmailSender`; never show emails to editors). Dates use US Eastern (`src/lib/time.ts`).
  Tests swap the provider with `setProviderForTests` to simulate finished games.
- Config: see `.env.example`. Never commit real values.
- Design system: `src/styles/tokens.css` (ES tokens, adapted for the 55+ audience) and `src/styles/app.css`.
  All font sizes are in rem so the text-size control (A/A+/A++) and couch mode scale everything; spacing
  stays in px. No inline font sizes; add a class. Icons: `src/components/Icon.tsx` (Lucide, 20/16px).
  A team crest is a graphic and keeps fixed-px lettering.
  ES fonts only (Roboto, Roboto Condensed), no purple, 4px spacing scale, tokens over literals, one primary
  button per view, 44px minimum targets, 18px reading text, visible focus, labels and aria, light and dark,
  status = colour + word, charts always show the numbers.
- Copy: plain English, short, no jargon.

## Checks before asking to push
- `npm run typecheck`, `npm test` (memory store) and `npm run test:pg` (same tests on a throwaway
  Postgres from `scripts/test-pg.sh`; the cluster lives in `/tmp/fanpulse-pgtest` because the postgres
  user must be able to read it). Add tests for what you build.
- `npm run build`, then start the server and run visual QA (below).

## Mandatory UI quality assurance
After every frontend change, before calling it done:
1. `npm run build && FANPULSE_QA_ROUTES=1 npx next start -p 3100`, then
   `BASE=http://localhost:3100 OUT=qa-shots npm run qa` (add `QA_APPROVE=1` to save baselines).
   It screenshots home, matchup, final matchup, discussion, glossary, verdicts, both embeds and the QA
   embed host page at 375 / 768 / 820 / 1024 / 1440 in light and dark, plus text size A++ (375, 1440),
   200% zoom, couch mode (820) and a Los Angeles + German-locale pass (server/browser text must match). It fails on
   horizontal overflow, off-screen elements, clipped text, targets under 44px, console/page errors and
   serious or critical axe (WCAG 2.2 AA) violations, and warns on visual changes against the baseline.
   Then it runs the full flow (text size persists, error state, one period control, "What's this?",
   couch mode, period switch, sign-in, vote, comment with evidence, incompatible evidence, report,
   editor moderation, signal draft approval, preferences surviving a forced hydration error, verdict
   creation and guardrails, newsletter import, ES clarified, share image + oEmbed, and voting inside an
   embedded widget both signed in and through the popup sign-in).
2. Look at the screenshots yourself; don't rely only on the script.
3. Fix defects you introduced, re-run, repeat. Don't redesign unrelated sections.
4. Report: viewports tested, issues found, issues fixed, remaining issues, evidence.
Stop the server you started (kill the `next-server` process, not just `next start`) before rebuilding.
