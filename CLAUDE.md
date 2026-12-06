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
  the site shows the "Demo data" banner, uses fictional teams, and is noindexed. Metrics the provider does
  not supply stay null and are hidden, never estimated.
- Evidence values are always rebuilt server-side from the provider, never accepted from the client.
- Never expose user emails in public views.

## Code and design rules

**Simplify and voting, 5 Dec 2026 (third brief that day): wins over the two notes below where they differ.**
- Less copy: short headings (Fan discussions, Your team, Fan verdicts, Featured matchups), no subtitles under
  section headings, short CTAs (Join discussion, Compare teams, Choose team, Play now, Make picks, All standings,
  All matchups), metadata on one line ("Week 13 | Sun, Dec 7 | 1:00 PM ET"; separators are always "|", never "·"), zero counts hidden rather than
  spelled out. The h1 is "Where fans have their say" with no line under it. Discussion cards show the question,
  non-zero counts and the time, no context paragraph.
- One poll, `client/Poll.tsx`, everywhere: options that name a game team are two equal cards (logo, name,
  record, radio dot); other options are plain cards below. Choosing does not vote: "Submit vote" appears only
  after a choice (and only when it differs from the counted vote). Pass `teams={[away, home]}`. Embeds use the
  same Poll (`channel="embed"`). Sign-in is asked only on Submit and keeps the choice; failures keep the choice;
  zero votes show "No votes yet." (never 0% bars); instances of one poll on a page stay in sync.

**Experience polish, 5 Dec 2026 (branch `suhail/experience-polish`, `project-docs/experience-polish-2026-12.md`).**
- Product name is "FanPulse" everywhere (titles, lockups, embeds, email). CTA levels: primary (solid), secondary
  (`fp-btn--secondary`, brand outline), default outline, tertiary text + chevron. Motion tokens `--fp-dur-*` in
  `src/styles/polish.css`. Sunday Six progress counts open games only. "My team" before a choice leads to the teams
  page, which opens with "Follow your favorite NFL team". Header team button reads "Choose team" (longer labels wrap
  the header at 1024px).

**Fan-first home, 5 Dec 2026 (homepage positioning brief): wins over every older home note below.**
- Home order: header, masthead (kept, Suhail's call), ticker, then the h1 "Where Fans Have Their Say" with one line
  under it (`.fp-intro`), the featured card, "What fans are talking about", Your team ("Follow your team" until
  chosen), this week's fan verdicts, "Matchups worth watching" (up to six games between the best records, link to
  all games and to ES for live scores), then the rail (Play: Sunday Six and Daily Huddle; standings; leaders).
- The featured card (`Hero.tsx`, `.fp-spot`) is white with a 1px line and 12px radius, no navy, no shadow. Its
  headline is an h2. Debate variant: question, factual line, the vote (primary), real counts, then "Join
  discussion" / "Start the conversation" and "Compare teams". There is no dark band on the site any more.
- Every game still to play this week gets one neutral question, "Can the X upset the Y?" or "Who wins: X or Y?"
  (`lib/server/autoquestions.ts`, run from the home page at most every 10 min per instance; real data only;
  `AUTO_QUESTIONS=off` disables). Posted as a stat-signal question (`source: "signal"`, `signalId: winner-<gameId>`),
  published without editor review (Suhail's call), no seeded votes or comments; the discussion page says it was
  written by FanPulse. Editors can still feature, lock or archive.
- Home rail modules (Play, Standings, League leaders) are white cards like Your team (Suhail, 5 Dec).
- Header tools (5 Dec): A− / A+ text size buttons (no menu), "YOUR TEAM" label on the team button, Sign in with
  its icon. On home the nav links start at the left content edge, in line with the masthead logo.
- Featured pick: editor-featured first, then most votes + comments, then the game between the best records.
- Home analytics: `client/HomeTracker.tsx` sends `home_cta_clicked` (section from `data-track-section`, name from
  `data-track` or the path); `Poll` sends `poll_vote_started`; `page_viewed` carries `returning` and `visits`
  (a per-device day count in localStorage, nothing else stored).

**Visual refinement, 5 Dec 2026: where this note and an older line below disagree, this note wins.**
Spec: `project-docs/visual-refinement-spec-2026-12.md`.
- Headings (h1–h4, page, section and card titles) are the UI face in sentence case, 700/600. The condensed
  display face is only for the home hero headline, team names, scores, kickoff time and large stats.
- Page canvas #F4F5F7 with white surfaces; sunk #E9EDF2; line #DDE3EB; ink #182230 / #536174 / #5B6878;
  action blue #1746A2; navy #112B50 (hero only, `--fp-navy`). Radius 8 controls / 12 cards / 16 feature /
  20 hero. Content width 1360. Rules are 1px `--es-line`, not 2px ink.
- Header: 68px (60px under 1024px), white, hairline; the Fan Pulse lockup on every page except home, where the
  restored masthead (`Masthead.tsx`, `client/TeamCluster.tsx`, Suhail's call on 5 Dec) carries the brand;
  links Home, Discussions, Matchups, My team, Play, More.
- Home opens with the navy hero `src/components/Hero.tsx` (variants: debate, matchup, question). The old
  masthead sits above the ticker and the hero below it; `MatchHero` is on matchup pages only. Inside
  `.fp-spot` the tokens are remapped to on-navy values. The hero is the only dark band.
- Inner pages carry `fp-inner` on `<main>`; their styles are in `src/styles/pages.css`.
- Home ends with "Around the league" (`components/AroundLeague.tsx`, `client/Globe.tsx`, `styles/globe.css`):
  a canvas globe with callouts built by `lib/server/highlights.ts`. Up to four callouts are the latest
  EssentiallySports NFL stories (`lib/news/es.ts`, the site's public NFL RSS feed, cached 15 min, links carry
  `utm_source=fanpulse`, photos only from `image-cdn.essentiallysports.com`, `ES_NEWS=off` disables it); the rest
  come from provider data and real fan activity. Land outlines in `lib/geo/land.ts` are hand-drawn and
  approximate. No raw `<svg>` in it.
- Team logos for the 32 real clubs come from ESPN (`espnLogo` in `lib/data/es/map.ts`, ESPN's resized
  160px image); the feed's NFL.com logo is only a fallback. Demo teams keep their drawn emblems.
- The home hero shows "Players to watch" for its game (`lib/server/players.ts`, `HeroPlayers` in `Hero.tsx`):
  each team's QB and top skill player with two season numbers. Headshot per player from ESPN (`lib/data/es/espn.ts`: each club's public
  ESPN roster, matched by normalised name within the team, cached a day, `ESPN_HEADSHOTS=off` disables it), then the
  provider's photo, else the club logo in the same circle (an exception to the all-or-none headshot rule for lists).
- `?hero=matchup|question|none` on home is a QA-only switch (off in production unless `FANPULSE_QA_ROUTES=1`).
- Stack: Next.js 15 (App Router) + React 19 + TypeScript. Stay on Next 15.5.x: Next 16.4.6 threw an
  intermittent hydration error (#418) on every page, even a bare one, after a second full page load.
- Data flows through `src/lib/data/provider.ts` (adapter). UI never reads vendor payloads.
  `STATS_PROVIDER=es` uses the ES Stats API (`src/lib/data/es/`: pure mapping in `map.ts`, snapshot loading in
  `provider.ts`; env `STATS_API_BASE_URL`, `STATS_API_KEY`, see `.env.example`); otherwise the demo provider.
  Server code calls `await ensureStats({ gameId | teams })` before reading stats. The API keeps box scores only
  from 2026-11-08 on, so last-5 yardage/player numbers show only when all five box scores exist.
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
- Real stats on every page: new pages and routes call `await ensureStats()` first (API routes get it from
  `handle()` in `src/lib/server/api.ts`, jobs from `runJob`). Library code may then use `getProvider()`.
- Two different "verdicts": a `kind: "verdict"` discussion (fan jury, above) and `Discussion.verdict`, the
  editor's short postgame answer on a matchup question (`setVerdict`, column `editor_verdict`).
- Config: see `.env.example`. Never commit real values.
- Design system: `src/styles/tokens.css` (ES tokens, adapted for the 55+ audience) and `src/styles/app.css`.
  All font sizes are in rem so the text-size control (A/A+/A++, in the header) and couch mode scale everything;
  spacing stays in px. No inline font sizes; add a class.
  A team crest is a graphic and keeps fixed-px lettering.
  Fonts: Roboto for text; every heading is Acumin Pro Condensed Black in capitals (`public/fonts/`, a licensed
  Adobe face ES already uses; `--es-font-display`, also used for big numbers). No purple, 4px spacing scale,
  tokens over literals, one primary button per section, visible focus, labels and aria, light mode only
  (no dark theme, no dark bands; the scoreboard hero `MatchHero`, on the home page and every matchup page, is a plain light grey panel; there are no stadium photos, background logos, textures or illustrations (Dec 2026, simplify brief); the one image exception is the home masthead `components/Masthead.tsx`, built from the design team's Figma frame: player art plus a cycling team-logo cluster, home page only); the home page has no header row (ticker only, footer links navigate); the week ticker `client/TickerTrack.tsx` moves on its own and must keep its Pause button, hover/focus pause and reduced-motion fallback, team identity from logos only (no team-colour fills or stripes), the ES
  chevron (`src/components/Chevron.tsx`, same path as es-frontend) for every directional cue instead of
  arrows. Header (UI refresh, Dec 2026): logo, section links (Home, Discussions, My team, Matchups, Play since the 5 Dec refinement; before that Games, Fan discussions, Teams, Standings, and a
  "More" menu for Daily Huddle, Sunday Six, verdicts, glossary) from `src/components/client/SiteNav.tsx`, then
  text size, "My team" and sign-in; under 1024px the links sit behind one "Menu" button. The footer repeats the
  sections and holds account and editor tools,
  status = colour + word, charts always show the numbers.
- Icons (Dec 2026, third brief): only through `<Icon name size>` (`src/components/Icon.tsx`). `name` is a
  meaning from the registry `src/components/icons.ts` (Lucide only, named imports; one meaning = one icon).
  Never import `lucide-react` in a page or component, never hand-draw an SVG, never use an emoji or a "✓"
  character. Sizes are tokens: xs 14, sm 16, md 18 (default, and every icon inside a button), nav 20, lg 24,
  feature 32, empty 44 (`--fp-icon-*`, rem). Stroke 1.75 (1.5 / 1.25 at the two largest). Icons take their
  text's colour, muted (`--fp-icon-muted`) when decorative; no boxes, circles or fills behind them. No icons
  in headings, kickers or badges. Important actions keep a text label; an icon-only button needs `label` or
  `aria-label`. Motion: one 180ms pop on a choice (reaction, your vote), nothing loops. Lucide's `Football`
  is a soccer ball, so games use `FootballHelmet`. New icons go in the registry and appear on the
  development-only showcase `/fanpulse/dev/icons` (off in production unless `FANPULSE_QA_ROUTES=1`).
  `npm run qa` fails on an icon at a non-token size, an SVG outside the system, or an unnamed icon-only control.
- UI refresh brief (Dec 2026, `project-docs/FanPulse-UI-UX-Redesign.md`; audit and decisions in
  `project-docs/ui-refresh-audit.md`): action blue `--fp-action` #1746A2 for links and primary buttons (ES logo
  blue only in the logo mark), focus ring #2563EB 2px; ink #111827, secondary #475569, muted #586579 (the
  brief's #64748B fails AA on the grey canvas), decorative border #E2E8F0, control border #7B8494, canvas
  #F5F6F8. Radius 8 controls / 10 cards. Content width 1280, 8/4 main/rail.
- Density pass (Dec 2026, second brief): the site is compact by default. Font sizes are only ever a step of
  the `--fp-text-*` scale in `tokens.css` (xs 13 metadata, sm 14 tables, md 15 navigation/buttons/names,
  base 16 body and comments, lg 18 card headings and stat values, xl 22 section headings, 2xl 30 page
  headings and featured numbers; phones 28/20 for page/section). Never write a rem or px font size in
  `app.css`. Sizing tokens: under 1024px (touch) controls and tap targets are 44px; from 1024px they are
  40px, small buttons 36px. Card padding 16/20, gaps between cards 12/16, between sections 24/32
  (`--fp-card-pad`, `--fp-gap-cards`, `--fp-gap-sections`). Cards are flat (hairline, no shadow); lists such
  as discussions and the home team directory are open (`.fp-open`, dividers) rather than boxed. Small labels
  are sentence case (`.fp-kicker`). Large and Extra large text multiply the root size (1.15 / 1.3).
  Buttons: one primary per section, secondary = outlined, tertiary (`fp-btn--ghost`) = blue text. Motion: state
  changes only (120-220ms, bars 400ms once), all off under `prefers-reduced-motion`.
  Home order: scoreboard hero (with the open question beside it only when one exists), then games and discussions in the main column with Play, standings and leaders in the rail. No team directory on the home page. Scoreboard entries stack the two teams with scores in one right-aligned column,
  full team names, winner bold, whole entry one link.
- Comparisons: away team on the left, home on the right, everywhere. Rows keep their order across periods;
  a stat missing for a period says "Unavailable" (never dropped). The leading value is shown by weight and ink (`is-lead`), with "(better)" for screen readers; no "Edge" label. Summaries come from
  `tallySentence()` and count only available rows. Pages lead with `keyNumbers(c, 3)` (three widest gaps); full
  tables sit under "All stats". One period switch per page.
- Empty modules are hidden, not shown with "nothing yet" text (e.g. related coverage).
- Copy: follow `UX-COPY-GUIDELINES.md` (voice, length, sports terms, empty/error states, generated stat
  text, words to avoid). Short, factual, American English. Do not explain the interface, do not repeat in a
  sentence what a number already shows, no internal feature names. Design and copy audit with open items:
  `project-docs/design-audit-2026-12.md`.
- Editorial pass (Dec 2026, fifth brief): the page is white (`--es-canvas`). Sections are open, divided by rules;
  a card (`fp-card`) is only for something the reader acts on (a poll, a form, a comment box). Rail modules use
  `fp-rail` (2px ink rule, no box). One scoreboard hero, `src/components/MatchHero.tsx`, opens the home page and
  every matchup page; `--fp-text-3xl` exists only for its team names, kickoff time and score on wide screens.
  Key stats are "tape" rows (`Tape` in the same file): away number, label, home number, the better one in ink
  with a rule under it; `keyNumbers(c, 3)`. "Lower is better" is shown only when it applies. Player pictures:
  a list shows headshots only when every player in it has one, otherwise team logos (`PlayerAvatar photo`).
  `AdSlot` renders only with `FANPULSE_AD_SLOTS=1`. Do not repeat a section's name as a kicker on each item in it.
- Inner pages pass (Dec 2026): the week ticker (`ScoreStrip` + `client/StripScroller`) shows under the header on
  every page, home included: a "Week N / Times Eastern" label, then games divided by hairlines (no chips), final
  scores with the winner in bold, the game being read highlighted, chevron buttons for mouse users. Team, standings,
  discussion and Sunday Six pages use the same open layout as home: headings on a 2px ink rule (`fp-ruled`), rail
  modules (`fp-rail`), no breadcrumbs, a card only for the vote, a form or the report card. Empty modules are left
  out; a page-level empty state is one line and one link (`fp-quiet`).
- Team logos come from ESPN for the 32 clubs (see the 5 Dec note above); otherwise the provider's logo, shown
  only from the league's own image host (`trustedLogo`, `static.www.nfl.com`), else the drawn monogram.
- Team colour: logos, plus the 3px band on a team page header (`--team`). Nowhere else.

## Checks before asking to push
- `npm run typecheck`, `npm test` (memory store) and `npm run test:pg` (same tests on a throwaway
  Postgres from `scripts/test-pg.sh`; the cluster lives in `/tmp/fanpulse-pgtest` because the postgres
  user must be able to read it). Add tests for what you build.
- `npm run build`, then start the server and run visual QA (below).

## Mandatory UI quality assurance
After every frontend change, before calling it done:
1. `npm run build && STATS_PROVIDER=demo FANPULSE_QA_ROUTES=1 npx next start -p 3100`, then
   `BASE=http://localhost:3100 OUT=qa-shots npm run qa` (the flow needs the demo discussions). For real data, start
   without the override and pass `PAGES="home=/fanpulse,matchup=/fanpulse/nfl/matchups/<id>"` (layout checks only).
   `QA_CHROME` can point at an installed Chrome.
   It screenshots home, matchup, final matchup, discussion, the Phase 2 pages (verdicts, daily, picks, team,
   glossary, account) and the index pages (teams, standings, discussions) at 320 / 390 / 768 / 1024 / 1440 / 1920,
   flags horizontal overflow, off-screen elements, clipped text, targets under 44px (36px from 1024px wide) and console/page errors,
   repeats the layout checks with Large and Extra large text at 320 and 1920, runs axe at 390 and 1440 (critical and
   serious findings fail), then runs the full flow (period switch, sign-in,
   vote, comment with evidence, incompatible evidence, report, editor moderation and signal draft approval).
   The cloud branch's longer QA script (200% zoom, couch mode, embeds, verdict and newsletter flows) was written for its own page layout and is kept in git history
   (`337aeda:scripts/visual-qa.mjs`); port its checks to the merged layout before relying on them.
2. Look at the screenshots yourself; don't rely only on the script.
3. Fix defects you introduced, re-run, repeat. Don't redesign unrelated sections.
4. Report: viewports tested, issues found, issues fixed, remaining issues, evidence.
Stop the server you started (kill the `next-server` process, not just `next start`) before rebuilding.
