# AI edit log

Newest first. See CLAUDE.md for the format.

## 2026-12-07 — Suhail: "|" instead of "·" as the text separator
Status: pushed in edcb701
- Every middle-dot separator in visible text (103 across pages, components, OG images, share text, page title
  template, CSS `content`) is now a vertical bar. Code comments unchanged. Tests and QA script updated.
- QA: typecheck, npm test (113 passed, 1 skipped), build, demo `npm run qa` No issues found.

## 2026-12-05 — Suhail: shorter, full-width team poll
Status: pushed in fee97df
- `masthead.css`: removed the 880px cap on the featured poll body, so the poll fills the card.
- `polish.css`: from 641px up, team cards lie flat (radio, 56px logo, name over record), 88px tall instead of
  140+; phones keep the stacked card (min 120px). Results no longer capped at 640px. Same on discussion pages.
- QA: build, demo `npm run qa` No issues found; screenshots at 1600/1024/768/390 and a discussion page.

## 2026-12-05 — Suhail: auto questions spread across themes
Status: pushed in cca85b4
- `autoquestions.ts`: each game looks at its six widest real gaps and takes the first whose theme (defense,
  turnovers, passing, ground game, money downs) this week has used fewer than 2 times (`THEME_CAP`); none left
  gives the upset or winner question. "Can the X upset the Y?" capped at 3 a week (`UPSET_CAP`), then "Who wins".
  Themes already posted this week are counted from their wording. Existing questions are not rewritten (their
  links include the question).
- Local real-data run for week 13: 4 who-wins, 3 upsets, 2 each of money downs, defense, turnovers (was 7 of 13
  "turnover battle" live). Tests: theme cap, fallback, week-level cap check; 113 passed, 1 skipped.

## 2026-12-05 — Suhail: discussions, matchup, Sunday Six and team copy (brief §13–18, branch suhail/voting-states)
Status: pushed in 9428b3f
- Discussion previews: compact kicker (logos, "Away at Home · day/Final"), the question as the row's one link (whole
  row clickable), records line, one engagement line; context paragraph, posted time and duplicate CTA removed.
- Auto questions vary by the matchup's biggest real stat gap (defense, turnovers, passing, ground game, money
  downs); big record gaps and missing data keep the winner question. Nothing invented. Test added.
- Discussion page: "All discussions" back link; Comments heading with count only when non-zero; "Write a comment…"
  composer, Post disabled when empty, hint shown only while typing; "No comments yet. Be the first."; "Comment
  posted." / "Couldn't post your comment. Your text is kept. Try again."
- Matchup stats: info icon instead of repeated "What's this"; automatic tally sentences removed.
- Sunday Six: unsaved picks kept in sessionStorage across opening a comparison and coming back; Saved / Not saved
  tag per pick; "Missed: closed at kickoff"; "Save picks", "Picks saved (n of m)."
- Favorite team: "Your team" / "Choose your favorite NFL team" / "Choose team" before choosing; "View team" /
  "Change team" after; searchable picker with a no-match message.
- QA: typecheck, npm test (112 passed, 1 skipped), build, demo `npm run qa` No issues found, picker search checked.
- Follow-up 015b957: live discussions page showed "No open questions" on a fresh server instance (only home created
  the week's questions). The discussions and matchup pages now call `ensureWeekQuestions()` too; checked live: 13 open.

## 2026-12-05 — Suhail: voting states finished, embed on the shared poll (branch suhail/voting-states)
Status: pushed in 165cfe9
- `client/Poll.tsx` is now the only poll (site and embed, `channel="embed"`): pending choice separate from the
  counted vote; sign-in asked only on Submit (dialog names the choice, closing it keeps the choice); "Sign in to
  vote" hint beside Submit when signed out; "Submitting…" with a fixed-width button and an in-flight guard (one
  request on double-click); "Your vote is counted." on success; "Couldn't submit your vote. Try again." with the
  choice kept and a Try again button; results in place with logos, real %, "Your vote" apart from the leading
  option; zero votes says "No votes yet." (no 0% bars); "Voting closed" with a lock; numbers no longer count up.
  Same poll on one page stays in sync (window event); refresh and back keep the server state.
- Embed (`/embed/poll/[id]`) uses the same Poll with team cards; sign-in window flow kept; embed contract
  (resize messages, loader) unchanged.
- Fix: results showed in several columns on the home card.
- Tests: typecheck, npm test 111 passed, demo `npm run qa` no issues (flow now also changes the pending choice and
  checks sign-in is not opened by choosing), 27 extra Playwright voting checks all pass (keyboard, cancelled sign-in,
  failure and retry, double-click, refresh/back, discussion page consistency, embed alone and in a host page,
  320–1024 overflow, 320 Extra large text).

## 2026-12-05 — Suhail: simpler copy and a two-step poll (branch suhail/simplify-voting)
Status: pushed in be87bf6
- Poll redesign (`client/Poll.tsx`, styles in `polish.css`): team cards with logo, name and record, plain cards
  for other options, select then "Submit vote" (shown only after a choice), "Your vote has been counted.",
  results with team logos. Teams passed in on home, discussion and matchup pages.
- Copy cut: h1 sentence case with no lede; featured poll without its context paragraph and zero counts;
  "Fan discussions" (no subtitle), "Your team", "Fan verdicts", "Featured matchups" (times now carry ET, no
  subtitle), "Full NFL schedule on EssentiallySports"; Play card "Daily Huddle / 5 questions. No timer. / Play
  now" and "Sunday Six / Pick this week's winners. / Make picks"; "All standings"; Around the league intro
  removed; discussion cards without context and zero counts; shorter discussions and picks page intros;
  readable player stat labels with the period shown once.
- The pasted brief was cut off in section 7; done up to that point.
- Tests: typecheck, npm test 111 passed, demo `npm run qa` no issues (flow now checks Submit vote is hidden
  before a choice).

## 2026-12-05 — Suhail: experience polish, first pass (branch suhail/experience-polish)
Status: pushed in 0f5ae67
- Audit and full change list: `project-docs/experience-polish-2026-12.md`.
- Verified live: one shared nav on every route, Daily Huddle number the same on home, Play and the challenge.
- Sunday Six progress counts open games only and names closed ones; six-character league code wording; busy labels,
  kept selections on failure, copy-invite check.
- My team: teams page opens with "Follow your favorite NFL team" (or "Following the …"); nav highlights it.
- Copy: CTA labels per the brief (Write the first comment, View team comparison, Play today's challenge, Make my
  predictions, View all division standings, About this stat, Sign in and continue, Privacy and your data), comment
  posted/failed/held messages, contextual sign-in reasons. FanPulse name everywhere; About line in the footer.
- CTA levels: new `fp-btn--secondary`; featured card's discussion and comparison actions are secondary buttons.
- Motion tokens and small interactions in new `src/styles/polish.css` (all off under reduced motion). Icons: added
  `copy`, `error` to the Lucide registry.
- Tests: typecheck; npm test 111 passed; demo `npm run qa` (all routes, 6 widths, lg/xl text, axe, flow) no issues;
  real-data QA on home/teams/picks/discussions/play 0 issues. Not tested: Safari/Firefox, devices, slow network,
  Lighthouse, test:pg.

## 2026-12-05 — Suhail: home standings card tidy, globe Pause removed (branch suhail/fan-first-home)
Status: pushed in 5253e9e
- Standings card: compact bordered division picker, table inset so the rank and Pct are off the card edge,
  "Team" over the logos, your team as a rounded soft row.
- Around the league globe: the Pause button is gone (Suhail). So that nothing moves without a way to stop it
  (WCAG 2.2.2), the globe no longer turns or cycles callouts on its own; it moves only when dragged or when a
  callout is pointed at.
- Tests: typecheck, npm test (111 passed). Real-data screenshots of the rail and globe at 1440/390.

## 2026-12-05 — Suhail: header tools and home nav alignment (branch suhail/fan-first-home)
Status: pushed in ed4f333
- Home header (no lockup there): the links start at the left edge, their text in line with the masthead logo
  (`.fp-header--home`, from 1024px). The tools stay at the right.
- Text size is now two buttons, A− and A+ (`client/TextSize.tsx`), stepping Standard / Large / Extra large, with the
  size announced; names include the visible text (axe label-in-name).
- The team button reads "YOUR TEAM [logo] Falcons" once a team is chosen; Sign in has the sign-in icon.
- Layout QA (real data) on home and standings: 0 issues. Checked 1440/1100/1024 and the phone menu.

## 2026-12-05 — Suhail: home rail modules in cards (branch suhail/fan-first-home)
Status: pushed in cbfd8cc
- Play, Standings and League leaders on the home page each sit in a white card (1px line, 12px radius, 20px
  padding, 20px apart), like Your team. CSS only (`masthead.css`, end). Real-data layout QA on home: 0 issues.

## 2026-12-05 — Suhail: fan-first home page (branch suhail/fan-first-home)
Status: pushed in 6b368e9
- Homepage positioning brief: "Where Fans Have Their Say" intro under the ticker; the featured card is now white
  and starts a vote (factual line, vote first, real counts, Join discussion / Compare teams); new "What fans are
  talking about" section; Your team says "Follow your team" with a primary "Choose your team" button until chosen;
  "Matchups worth watching" shows up to six games (best records) instead of the whole week; CTA copy (Cast your
  vote, Start the conversation, Read fan comments).
- Auto questions (`lib/server/autoquestions.ts`, Suhail's call): one neutral who-wins question per open game,
  published as a software-written stat-signal question; discussion page says "written by FanPulse".
- Earlier in the same branch: Your team as one compact row, games list without per-row chevrons (records in the
  right column), standings picker in the heading row, League leaders with ESPN photos.
- Analytics: home_cta_clicked, poll_vote_started, returning flag on page_viewed.
- Tests: tests/autoquestions.test.ts (4); 111 pass. typecheck, build, full demo QA with flow ("No issues found"),
  real-data layout QA on home, a discussion and discussions (0 issues). Looked at 1440/390 and 320 XL myself.
- Not verified: `npm run test:pg` (no Postgres on this machine); Safari/Firefox; whether production keeps
  discussions and votes across server instances (depends on DATABASE_URL in Vercel, which I can't read).

## 2026-12-05 — Suhail: ESPN player headshots (branch suhail/espn-headshots)
Status: pushed in 583b7b3
- New `src/lib/data/es/espn.ts`: reads each club's public ESPN roster (site.api.espn.com, one request per club,
  cached 24h), matches players by normalised name within their team (accents, punctuation and Jr./III removed;
  a name that appears twice on a roster is skipped), keeps only `a.espncdn.com` headshots, resized to 200px.
- ES provider: team spotlight players and league leaders use ESPN's photo first, the API's own photo second,
  else the club logo as before. `espnCode` split out of `espnLogo` in map.ts.
- Phone hero player cards align to the top.
- Tests: `tests/espn-headshots.test.ts` (3). typecheck, 107 tests, build, real-data layout QA on home and
  2026-w13-la-kc (0 issues); looked at the hero at 1440/390 and the matchup spotlight: all photos load.
- Not verified: a name spelled differently by the two sources gets no photo (falls back as before).

## 2026-12-05 — Suhail: spacing and alignment audit across the site (branch suhail/spacing-audit)
Status: pushed in b0903d3 (merged into suhail/es-content; globe Pause button also given its own pill there).
What and why: Suhail asked to check the whole site for uneven spacing, padding and misalignment. Every page (home, discussions, a thread, matchups, a matchup, a final, teams, a team, standings, Daily Huddle, Sunday Six, Play, verdicts, glossary, account, sign-in, privacy, 404) measured at 390 / 768 / 1024 / 1440 with getBoundingClientRect and glyph-ink pixel checks, header menus open. Built on `suhail/es-content` (lockup fix). CSS only (`app.css`, `pages.css`, `masthead.css` lockup rules); no copy, colour, font or structure changes.
- Lockup: Fan Pulse capitals now have equal space on all four sides of the grey block at the header (30px and 25px) and footer (44px) sizes, measured at 1x, 2x and 3x (e.g. phone header was top 2.6 / bottom 4.8px, now 3.7 / 3.7).
- Phone and tablet header: opening the menu no longer shrinks the first row from 60 to 44px (buttons were touching the top edge).
- "More" menu labels line up with the word "More" (were 8px to the right).
- Headings with a tap-sized link ("All discussions", "All divisions") are no longer pushed down 4-7px; rail headings sit the same distance from their rule with or without a link.
- Matchup player spotlight: the two players start at the same height (were 8px apart). Key stats: the column dividers meet the heading rule (stopped 12px short); phones had two rules 12px apart, now one.
- Lists under a ruled heading (discussions index, glossary, Sunday Six) start one row-padding below the rule like the rows below them (were 12px further down). Play module and rail link lists lost the stray padding above the first and below the last row.
- Division tables (home rail, standings page): names and numbers line up with the heading and the leaders list (were 4px in). Team season stats: number columns right-aligned so decimals line up.
- Report-card legends lose the browser's 2px inset. "Make this my team" reaches the right edge (an empty status line was taking 8px). Quiet buttons at the start or end of a row ("Read the discussion", the dialog's Close, share links) line up with the text edge.
- Matchups page: 16px of stray margin under the page heading removed. Verdicts: the empty line starts level with the rail heading. Discussions, Daily Huddle and account at 1024px start on the page gutter (were 20px in).
- Records next to team names use tabular figures.
Left for the owner of those files: globe "Pause" sits on the dot map, hero kicker row wraps unevenly at 390 (`Hero.tsx`, `.fp-spot*`, `globe.css`).
Checks: typecheck, 100 tests, build, full demo visual QA "No issues found"; before/after screenshots looked at by eye at 390 and 1440 (and 768 / 1024 for the changed pages). Not checked: Safari and Firefox (`1lh` needs Safari 16.4+), real-data pages.
## 2026-12-05 — Suhail: ES stories on the globe, players in the hero, ESPN logos, lockup spacing (branch suhail/es-content)
Status: pushed in 952679d.
What and why: Suhail said home looked bland and asked for player data with photos, the globe to carry EssentiallySports stories (to send traffic there) and look cleaner, all logos from ESPN, and the Fan Pulse lockup's uneven padding fixed.
- Lockup: padding measured in the browser so the capitals sit with equal space on all four sides at 112/44/30px (was 17/13/10/21 at masthead size).
- Logos: `espnLogo()` in `es/map.ts` (ESPN codes LAR, WSH), used for every real club; NFL.com logo only as fallback. Tests updated.
- Globe stories: `lib/news/es.ts` reads the ES NFL RSS feed (no dependency), keeps NFL stories with a club tag (the club named in the headline wins), ES links with UTM tags, ES-hosted photos only; empty on any error. Up to four story callouts, stats fill the rest. Tests in `tests/es-news.test.ts`.
- Globe polish: whole sphere centred between the columns with a ground shadow, finer land dots on a faint ocean grid, club-logo markers that push apart when close (with a tick to the true city), quiet grey leader lines (blue when active), every card with the same 96x72 picture box and a footer link.
- Hero: "Players to watch" row (QB plus top skill player per team, two season numbers each). The stats API has headshots for only some players (e.g. SF 2 of 3, NYG none), so photo where available and club logo otherwise.
Tests: typecheck, 104 unit tests, build, real-data screenshots of hero and globe at 390/1100/1440 looked at by eye, full demo visual QA "No issues found" (after letting player names wrap on phones).
Not checked: ES feed outages in production (falls back to stats callouts by design); photos for players the API has none for.

## 2026-12-05 — Suhail: home masthead restored (branch suhail/masthead-back)
Status: pushed in 2f3a2a9.
What and why: Suhail said the old masthead was right and asked for it back. `Masthead.tsx` and `client/TeamCluster.tsx` restored from 7343599 and shown on home between the header and the ticker (the header lockup is hidden there again, as before). The player art left the navy hero so it shows once. Masthead styles back in `masthead.css`.
Tests: typecheck, 100 tests, build, full demo visual QA "No issues found"; home looked at by eye at 390 and 1440.

## 2026-12-05 — Suhail: browser tab icon is the ES mark (branch suhail/tab-icon)
Status: pushed in cd5a796.
What and why: Suhail asked for the old pulse logo to go everywhere; the tab icon was the last place it showed. `src/app/icon.svg` is now the ES mark from `public/brand/es-mark.svg`, centred on a square in the same blue. No other change.
Tests: `npm run build`; the icon rendered to a PNG and looked at by eye. Not checked: how each browser shows it at 16px in a real tab.

## 2026-12-05 — Suhail: visual refinement across the site, navy home hero, league globe (branch suhail/fanpulse-visual)
Status: pushed in 2613dc4.
What and why: Suhail's brief "Advanced Visual Design Refinement" (premium sports editorial look, fewer boxes, top navigation kept) and his request for a draggable 3D globe of league highlights, placed above the footer. Spec in `project-docs/visual-refinement-spec-2026-12.md`. Two subagents did the design pass in separate worktrees (A: tokens, header, home; B: inner pages); the globe and the merge are mine.
- Tokens (`tokens.css`): grey canvas with white surfaces, new ink, line, action blue and navy values, radius 8/12/16/20, content width 1360. `--es-warn` darkened to #9A4A07 for contrast on the canvas.
- Type: headings are the UI face in sentence case; the display face stays on the hero headline, team names, scores and large stats. 2px ink rules became 1px hairlines.
- Header: 68px, lockup on every page including home, centred links in the order Home, Discussions, Matchups, My team, Play, More. Phones show lockup, Sign in and Menu; team picker and text size are inside the open menu.
- Home: the masthead block is removed (`Masthead.tsx`, `TeamCluster.tsx` deleted). A navy hero (`Hero.tsx`) leads: the open question with its vote, or the lead matchup with two real numbers when no question is open, or a type-only question. The player art is reused in the debate variant on wide screens. Discussions are open rows; matchup rows say "Discussion open" where true.
- Inner pages (`pages.css`, `fp-inner`): scoreboard is a white panel; comparison bars and legend removed from stat tables; team page puts fan discussions ahead of stats; Daily Huddle and Sunday Six states use icon and word, not colour alone; verdict cards and detail page flattened; badges are plain words.
- Copy: "Correct!" is "Correct."; "You" and "Your vote" pills are plain text; Daily Huddle round line shows "N of M correct".
- Globe (`AroundLeague.tsx`, `client/Globe.tsx`, `lib/server/highlights.ts`, `lib/geo/*`, `globe.css`): a canvas globe, no new dependency, that sways over the United States, turns by dragging and can be paused. Up to six callouts (best record, game to watch, most active fan question, league leaders, winning run, biggest win of the week), each read from the stats provider or real votes, each a link. Leader callouts use the provider's headshot. Coastlines are hand-drawn and approximate (no map data was downloaded).
- `.gitignore`: `.claude/worktrees/`.
Not done: the brief's two reference images were not supplied; Lighthouse not run; ticker still moves (Suhail's 4 Dec request); nav label stays "Play".
Checks: typecheck, 100 tests, build, demo visual QA (all pages, three text sizes, axe, full flow): no issues. Live-feed layout checks at 390 and 1440 on home, team, verdicts, discussions, daily, picks: pass; home screenshots looked at. Not checked: verdict detail and matchup page on the live feed (my test URLs were wrong), zoom, screen readers, signed-in phone header, hero after a real vote.

## 2026-12-05 — Suhail: old logo removed from the header and source lines (branch suhail/fanpulse-header-logo)
Status: pushed in 1ad4027.
What and why: Suhail asked to remove the old logo from the top left of the navbar, everywhere.
- Header (`Shell.tsx`): the blue pulse mark and "ES FanPulse" text are gone. Inner pages show the EssentiallySports / Fan Pulse lockup (`fp-lockup--bar`) as the home link. The home page header shows no brand, since the masthead carries it.
- The same pulse mark beside "Source:" lines is removed (`SourceMark.tsx` deleted).
- Not changed: the browser tab icon (`app/icon.svg`) still uses the old mark; no replacement icon exists yet.
Checks: typecheck, build, demo visual QA (all pages and the full flow, no issues), header screenshots at 390, 1024 and 1440 looked at.

## 2026-12-05 — Suhail: debate-first home page, new navigation, Matchups and Play pages (branch suhail/fanpulse-refinement)
Status: pushed in d83906d.
What and why: Suhail approved sections 4 and 5 of `project-docs/refinement-audit-2026-12.md` ("Yes, go ahead"). FanPulse leads with taking part; the schedule moves back a step.
- Navigation (`client/SiteNav.tsx`): Home · Discussions · My team · Matchups · Play; More holds Standings, All teams, Stat glossary. "My team" links to the team chosen on this device, or the team list until one is chosen. Footer links updated.
- Header is back on the home page, above the masthead (`SiteChrome masthead` replaces `bare`). This reverses the 4 Dec removal, on Suhail's approval.
- Home (`app/fanpulse/page.tsx`): the open question is the page heading with its vote, beside the matchup it belongs to; then Your team (`YourTeam` in `client/Home.tsx`: record, last results, next game, its most active open question), more discussions, verdicts, the week's matchups still to play, then Play, standings, leaders. With no open question the matchup scoreboard leads, as before. Nothing is invented when there is no activity.
- New `/fanpulse/nfl/matchups`: the full week list with week paging (moved from home; `components/GameRow.tsx` holds the row and day grouping). The week is in the page title.
- New `/fanpulse/play`: Daily Huddle, Sunday Six, Fan verdicts.
- `scripts/visual-qa.mjs`: the two new pages added.
Not done: newsletter line on home, a general thread per matchup, ticker motion unchanged.
Checks: typecheck, 100 tests, demo visual QA (all pages and the full flow, no issues), screenshots of home, Your team with a team chosen, Matchups and Play looked at. Not checked on the live feed.

## 2026-12-05 — Suhail: refinement audit and first confirmed fixes (branch suhail/fanpulse-refinement)
Status: pushed in d83906d.
What and why: the "Final Product Refinement, Differentiation & Comprehensive QA" brief asks for an audit and plan before implementation. Audit, issue register, proposed navigation and home order, and blockers are in `project-docs/refinement-audit-2026-12.md`.
Fixed alongside it (all confirmed in the audit):
- No link from FanPulse to ES NFL Games anywhere: home now links to the ES week schedule, matchup pages to ES game coverage for that week (`esGamesUrl` in `lib/time.ts`). Per-game links need the ES slug list.
- Standings tables had a ties column only where a division had a tie: every table now shows W, L, T, Pct.
- Sunday Six card read as one weekly deadline; the rule is per game, so it now says "Each game locks at its kickoff. Next: …".
- Times showed "EST" in some places: one formatter (`etFormatter`) labels every formatted time "ET".
- Text size button was empty on phones up to 480px: shows "Aa".
Not changed, waiting on a decision: header on the home page, ticker motion, home page order, navigation labels, player image rights.
Checks: Playwright crawl of 72 pages on the live feed (all 200, no broken images or unnamed links, one h1 each), 13 pages at ten viewport sizes (no overflow or clipped text), typecheck, 100 tests, demo visual QA.
Not tested: screen readers, zoom, Lighthouse, signed-in flows beyond the QA script.

## 2026-12-04 — Suhail: moving ticker, simpler footer with the new lockup, no nav row on home (branch suhail/fanpulse-ticker-footer)
Status: pushed in f6b71f7.
What and why: Suhail asked to remove the nav row from the home page, make the ticker move and be simpler, and rebuild the footer with the new logo.
- Home page: `SiteChrome bare` renders the ticker only. No header row on home (no nav links, Text size, Pick your team or Sign in there); the footer links are the navigation on that page. Every other page keeps its header.
- Ticker (`Shell.tsx` ScoreStrip, `client/TickerTrack.tsx`, replaces StripScroller): one line per game (logos, abbreviations, kickoff or final score), drifting left in a loop. Stops under the pointer, while a link in it has focus, and from a Pause button. With reduced motion it does not move and is a plain sideways list. Records are no longer shown in the ticker.
- Footer: the EssentiallySports / Fan Pulse lockup, one row of links, one legal line (data source, software-written explanations, prototype, "Not a betting, fantasy or gambling product"). Old three-column footer and its CSS removed.
- Old `.fp-strip*` and `.fp-footer*` rules removed from app.css; new styles are in `styles/masthead.css`.
- `scripts/visual-qa.mjs`: the editor sign-in step starts from the standings page, since home has no Sign in button.
Checks: typecheck clean, 100 tests pass, demo visual QA "No issues found", ticker checked in Chrome (moves, Pause holds it, still with reduced motion), real-data screenshots of home and standings at 1440 and 390.

## 2026-12-04 — Suhail: home masthead from the design team's Figma frame (branch suhail/fanpulse-simplify)
Status: pushed in 67806bb.
What and why: the design team drew a masthead for the home page (Figma "1920w light", node 2726:7494); this builds it.
- `components/Masthead.tsx`, `styles/masthead.css`: EssentiallySports wordmark over a large "Fan Pulse" title on a grey block, the three-player art on the right standing on a hairline, and a cluster of four team logos sitting on that line, linking to Teams. Home page only, above the site header.
- `components/client/TeamCluster.tsx`: the cluster cycles through all 32 teams every 2.6s (row slides left, one logo leaves, one arrives, each ring takes its team colour). Still under the pointer, in a hidden tab and with reduced motion.
- On the home page the header hides its own brand mark and draws nav links as grey chips.
- Assets: `public/brand/es-wordmark.svg`, `public/brand/masthead-players.webp` (156 KB, from the Figma frame; hidden under 760px).
Not from the frame: the link reads "+28 more NFL teams" (the frame says "NFL & CFB"; there are no college teams here). The frame omits the nav row and header tools; they are kept. The frame still shows the stadium photo in the scoreboard; it stays removed per the simplify brief.
Open question: the source and licence of the player art are not recorded; this repo is public.
Checks: typecheck clean, 100 tests pass, demo visual QA "No issues found", animation checked in Chrome with and without reduced motion, real-data screenshots at 1440, 1024 and 390.

## 2026-12-04 — Suhail: simplify pass, third slice: inner pages, final-game layout, phone targets, icons (branch suhail/fanpulse-simplify)
Status: pushed in 67806bb.
What and why: finishing the parts of the simplify brief that were skipped or partial.
- Daily Huddle, verdicts, glossary, account: eyebrow and breadcrumb removed, headings on the ruled style, the empty verdicts state is one line, "How verdicts work" is an open rail module, the account and Daily Huddle containers use the narrow class. "No prizes, no betting" and the privacy lines are unchanged.
- Final-game matchup: the report cards are one card below "This game's numbers", both teams inside it. "This game's numbers" is an open ruled section and the "Final · Week N" eyebrow is gone. Stat rows show "Lower is better" only where it applies.
- Ticker: the disabled Earlier games button dims instead of hiding, so no blank cell and no layout shift.
- Type: team name 30px on desktop (was 40px), sign-in title 30px, footer headings and day labels medium weight, footer headings sentence case.
- Icons removed from button labels, empty states and the data-sources summary; status, navigation, reaction and search icons kept.
- Phone: scoreboard team names, the "All divisions" link and footer links are 44px tall on phones. Privacy breadcrumb removed.
Checks: DOM audit at 1440 and 390 on 14 routes: no nested .fp-card. Remaining small targets at 390 are the picks options (inputs sit inside 44px labels) and sr-only inputs. Largest text setting at 390 (home, one matchup, picks): no overflow, no targets under 44px.
Tests: typecheck clean; npm test 100 passed, 1 skipped; qa.sh (demo, full flow) "No issues found".
Not done: the rail headings (18px) and the 22px section headings were kept as component and section levels; no rescale of body text; the sign-in page still has a card-title heading inside the form card; no 200% zoom or screen-reader check.
Unverified: text size Extra large on every route, screen readers.

## 2026-12-04 — Suhail: simplify pass, second slice: logos on demand, matchup rows, ticker, hero, radii, Play rail (branch suhail/fanpulse-simplify)
Status: pushed in 67806bb.
What and why: the rest of the simplify brief, in commits on the same branch.
- Logos: the "Pick your team" dialog renders its 32 logos only when open; remote team logos are lazy. The ~30 image requests on a page are NFL club logo SVGs (schedule, ticker, standings, picker), not tiny files. Correction to the first slice: its 246-byte totals were a measurement bug (unawaited body reads). Re-measured with CDP transfer sizes, initial load, no scrolling: home 1440 458,117 -> 189,411 bytes; home 390 458,143 -> 184,746; upcoming matchup 390 161,524 -> 45,701 (before, after).
- Matchup: recent meetings are compact text rows (date, abbreviated score, winner bold, result word), no logos. Player spotlight: headshot kept, team badge removed, label "PHI · QB" in normal case.
- Ticker: Earlier/Later buttons sit beside the list on desktop instead of over it; no game is hidden behind a button.
- Hero: tighter padding, 12px radius, flat. Control radius token 6px; buttons 8px; cards 10px; feature 12px. Card drop shadows were already overridden by the flat-card rule.
- Home Play rail: decorative icons removed from Daily Huddle and Sunday Six.
Tests: typecheck clean; npm test 100 passed, 1 skipped; qa.sh (demo, full flow) "No issues found". Phone check: no horizontal page overflow on any route at 390 (scrollWidth equals viewport width).
Not done: Daily Huddle, verdicts, glossary and account pages are not restyled to the ruled layout; no nested-card audit; no type-scale pass; no text-size-at-largest check; the ticker leaves a blank 40px cell at the left when the back button is disabled.
Unverified: 200% zoom, screen readers, text-size preference at Extra large.

## 2026-12-04 — Suhail: simplify pass, first slice: stadium photos removed, leaders and matchup headers text-only (branch suhail/fanpulse-simplify)
Status: pushed in 67806bb.
What and why: the simplify brief asked for decorative imagery to go. Only part of the brief is done in this commit.
- Removed the stadium photo behind the scoreboard hero (home and matchup). `src/lib/stadiums.ts`, `public/stadiums/` (29 files, 5.5 MB) and `project-docs/stadium-photo-credits.md` are deleted; the hero is now the plain grey panel. Dead CSS for the featured photo card removed. CLAUDE.md updated (the photo exception is gone).
- League leaders on the home page are text only: rank, name, team abbreviation, value. No headshots or logos.
- Matchup comparison table header shows team abbreviations (full name in a title) instead of repeating logos under the hero.
- Team page: a missing stat reads "Unavailable" instead of a dash.
- Image requests and bytes (real data, 1440 / 768 / 390, `design-shots/simplify/`): home 34 -> 33 requests, 444,158 -> 190,409 bytes; upcoming matchup 36 -> 35, 207,650 -> 92,553 bytes; team page 36 -> 36 requests (97,836 -> 147,642 bytes at 1440, unchanged at 768 and 390); the other routes unchanged. The live data also refreshed between captures, so the home hero numbers differ.
Tests: `npm run typecheck` clean; `npm test` 100 passed, 1 skipped; `qa.sh` (demo, full flow) "No issues found".
Not done from the brief: Daily Huddle, Sunday Six, verdicts and glossary still use the older layout; no change to the schedule rows, standings logo sizes, type scale, or the global spacing/colour tokens; no Head-to-head or recent-form restyle; no mobile target audit beyond the QA script; the 246-byte image requests on most routes were not identified.
Unverified: 200% zoom, screen readers, text-size preference at the largest setting after this change.

## 2026-12-04 — Suhail: ticker on every page; team, standings, discussion and picks pages recomposed (branch suhail/fanpulse-editorial-pages)
Status: pushed in b7bd6b2.
What and why: Suhail asked to bring the remaining pages to the home/matchup standard, improve the ticker and keep
it on every page, and check that team logos come from verified sources.
- Ticker: now on the home page too. Week label with "Times Eastern" said once, games divided by hairlines instead
  of boxed chips, winner's score in bold on finals, opens on the game being read (or the next kickoff), chevron
  buttons for mouse users (`client/StripScroller.tsx`).
- Team page: open header (logo, name, record, division place) on the 3px team band; next and last game side by
  side with opponent logos; season stats table shows NFL rank ("3rd of 32") instead of a "Better than avg" badge
  on every row, and "Lower is better" only where it applies; last 5 games, key players and discussions in the
  rail; empty modules (closed report card with no grades, no discussions) are left out; breadcrumb removed.
- Standings: grouped under AFC and NFC, eight open tables with the division name as the first column heading.
- Discussions: list empty state is one line and a link; discussion page leads with the question, the vote is the
  one card, key stats use the same heading and period switch as the matchup page, breadcrumb removed.
- Sunday Six: team logos and records on both choices; sections open, leagues in the rail.
- Logos: all 32 load from `static.www.nfl.com` (the NFL's own image host), passed through by the stats API.
  `trustedLogo` now drops a logo address on any other host. Showing league marks still needs the business's
  licence; this only confirms where the files come from.
- Short pages: footer sits at the bottom of the window.
Tests: typecheck, `npm test` (100 pass), demo visual QA with the full flow, real-data screenshots at 1440 and 390.
Unverified: 200% browser zoom, screen readers, Core Web Vitals, `npm run test:pg`. Daily Huddle, verdicts, glossary,
account and editor pages were not recomposed.

## 2026-12-03 — Suhail: editorial pass on home and matchup pages (branch suhail/fanpulse-editorial-pass)
Status: pushed in 63664a5.
What and why: design-director review of the live site. The remaining problem was composition: every section was a
boxed widget on a grey page. Changes: white page; one scoreboard hero (`MatchHero`) on the stadium photo for the home
page and every matchup page; key stats as tape rows (three, not two boxes); schedule as an open slate with kickoff
time in its own column; Play, standings and leaders as open rail modules; matchup page gets a real right column
(last 5 games, recent meetings); removed from home: 32-team strip, empty "no open question" card, ad placeholder
(now behind `FANPULSE_AD_SLOTS=1`), disabled week buttons; removed from matchup: breadcrumb, anchor links, sticky
bar, share row on the question card, empty recent-meetings module; discussion rows lose the repeated "Fan
discussion" kicker and boxed button; player lists never mix headshots and initials.
Tests: typecheck, `npm test`, demo visual QA (all pages, six widths, lg/xl text, axe, full flow), real-data
screenshots of home and matchup at 1440 and 390.
Unverified: 200% browser zoom, screen readers, Core Web Vitals, `npm run test:pg`. Team, standings, discussion,
picks and Daily Huddle pages inherit the white page and shared parts but were not recomposed.

## 2026-12-03 — Suhail: stadium photos from Wikimedia Commons (branch suhail/fanpulse-stadium-photos)
Status: pushed in 8c950f8.
- Why: Suhail chose Wikimedia as the photo source for the featured matchup card.
- 29 stadium photos in `public/stadiums/` (1400px wide, 5.5 MB in total, largest 347 KB), each the lead
  image of the stadium's English Wikipedia article, all under CC BY, CC BY-SA, CC0 or public domain.
  Authors, licences and source links: `project-docs/stadium-photo-credits.md`. The card shows the credit
  as a link to the source page. Every photo was looked at to confirm it shows the right stadium.
- `src/lib/stadiums.ts`: venue names (with aliases, matched ignoring case and punctuation) to photos.
- Tests: typecheck clean; home page layout checks clean on real data at six widths.
- Unverified / open: no photo for Nissan Stadium; the Lumen Field photo shows a soccer match; venue names
  for six stadiums not seen in the feed this fortnight are matched by their usual names.

## 2026-12-03 — Suhail: copy cleanup and design refinement (branch suhail/fanpulse-copy-design)
Status: pushed in 85f0643.
- Why: two briefs, a UX copy audit (sound like a sports product, not AI copy) and a full design audit.
  Reports: `UX-COPY-GUIDELINES.md` (new, referenced from CLAUDE.md) and
  `project-docs/design-audit-2026-12.md` (23 issues, 17 fixed, 6 open).
- Copy: renamed sections and links per the brief (Key stats, All stats, Data sources, Stat glossary,
  About), removed "Edge" labels, "Showing" lines, the generated sentence under key stats and couch mode
  (`CouchMode.tsx` deleted), shortened confirmations, empty states and errors.
- Design: home shows 32 team logos instead of the full directory, hides the duplicate empty discussions
  block, activity tiles; team page colour band and player photos; table row hover; leader shown by weight;
  transitions on picks and puzzle choices.
- QA script: flow steps follow the new wording.
- Tests: typecheck clean; `npm test`; `npm run qa` demo and real data (see final report in the session).
- Unverified / open: audit items 17-19 and 21-23; 200% zoom; screen readers; `npm run test:pg`.

## 2026-12-03 — Suhail: stadium photo on the featured matchup card (branch suhail/fanpulse-stadium-card)
Status: pushed in 85f0643.
- Why: request for the upcoming matchup's main card to sit on a stadium photo with a faded black overlay.
- `src/lib/stadiums.ts`: venue name to photo map (empty: no licensed photos yet, so the card stays plain
  until photos are added to `public/stadiums/`). Home card gets `fp-feature__main--photo`: photo, 72-90%
  black fade, colours re-pointed for the card, venue line, optional photo credit. Never on demo data.
- Tests: checked on real data with a temporary test picture (removed): layout checks clean at six widths.
- Unverified / open: real stadium photos and their licence.

## 2026-12-03 — Suhail: icon system (branch suhail/fanpulse-icons)
Status: pushed in dc42b4d.
- Why: iconography brief (one consistent Lucide icon system, less clutter). Audit and decisions:
  `project-docs/ui-refresh-audit.md`.
- New `src/components/icons.ts` (semantic registry) and rewritten `Icon.tsx` (`name`, token sizes). Every
  page and component now asks for icons by meaning; no direct `lucide-react` imports remain elsewhere.
- Removed icons from headings, kickers and badges; replaced typed "✓" and two hand-drawn SVGs; added icons
  to menu rows, venue, search, follow, reactions, account, empty states.
- `tokens.css`: `--fp-icon-*`. `app.css`: final "Icons" block. New dev-only page `/fanpulse/dev/icons`.
- QA script: icons page, icon size / stray SVG / unnamed icon-only control checks.
- Tests: typecheck clean, `npm test` 100 passed / 1 skipped, `npm run qa` "No issues found" (demo),
  10 real-data pages clean.
- Unverified / open: the three skills in the brief were read, not installed; screen readers and
  `npm run test:pg` not run.

## 2026-12-03 — Suhail: Acumin Black caps headings and compact density pass (branch suhail/fanpulse-ui-refresh)
Status: pushed in 5bce846 (font file pushed as is, on Suhail's say-so).
- Why: request for Acumin Black full-caps headings plus a typography and density brief (sizes, spacing,
  fewer boxes). Details and the "why it looked oversized" audit: `project-docs/ui-refresh-audit.md`.
- `tokens.css`: `--fp-text-*` scale, sizing tokens (44px touch, 40/36px from 1024px), density tokens.
  `app.css`: all 87 literal font sizes mapped to the scale; a final block sets headings, density and flat
  cards. Font file added at `public/fonts/acumin-pro-condensed-black.otf` (copied from the ES athletics
  form project on this Mac).
- Home activities and team directory are open sections; discussion lists use dividers.
- QA script: adds 1920px, a Large text pass, and a 36px target floor from 1024px wide.
- Tests: typecheck clean, `npm test` 100 passed / 1 skipped, build OK, `npm run qa` "No issues found"
  (demo), 12 real-data pages clean.
- Unverified / open: the font is licensed and the repo is public (decide before pushing); screen readers,
  Core Web Vitals and `npm run test:pg` not run.

## 2026-12-02 — Suhail: UI refresh from the redesign brief (branch suhail/fanpulse-ui-refresh)
Status: pushed in a4daa13.
- Why: `project-docs/FanPulse-UI-UX-Redesign.md` (brief handed over on 2 Dec). Audit, decisions and open
  items: `project-docs/ui-refresh-audit.md`.
- Tokens: new colours, radii, shadow, type scale and motion values (contrast-checked; muted ink and meta size
  differ from the brief, reasons in the audit).
- Header: section navigation (`client/SiteNav.tsx`) with active state and a Menu button under 1024px. This
  reverses the earlier "empty navbar" rule. Footer rebuilt as three columns plus disclosures.
- Home: featured matchup beside the fan discussion, schedule with week links, discussions, lighter
  activities list, searchable team directory grouped by division.
- New index pages: `/fanpulse/nfl/teams`, `/fanpulse/nfl/standings`, `/fanpulse/nfl/discussions`.
- Matchup: three-column scoreboard on wide screens, on-page links; team page: breadcrumb, division place,
  last-five results; discussion cards and the conversation heading reworked ("Fan discussion", real counts).
- Accessibility: fixed mismatched link labels, the leaders list role and three overflow cases at Extra large
  text. Motion: bars grow once, dialogs and menus fade, skeletons pulse; all off under reduced motion.
- QA script: widths 320/390/768/1024/1440, Extra large text pass, axe scan, three new pages.
- Tests: typecheck clean, `npm test` 100 passed / 1 skipped, build OK, `npm run qa` "No issues found" on demo
  data, layout checks clean on real data for 7 pages.
- Unverified: screen readers, 200% zoom, Core Web Vitals, `npm run test:pg`. Anthropic design/testing skills
  not installed (needs approval).

## 2026-12-02 — Suhail Quraishi: Phase 2 (cloud chat) merged with the live site (branch suhail/merge-phase2)
Status: pushed in a09058f (main and suhail/merge-phase2).

**What:** merged the cloud chat's Phase 2a–2c work (`337aeda`, from `statshub.bundle`, branch
`suhail/phase2-from-cloud`) into `main` (`239d189`). The two lines split at `f44182c` and both changed 27 files.
Nothing was dropped silently; the choices are listed here.

- **Kept from the live site:** real NFL data (ES Stats API adapter, `ensureStats`), light-only design and the
  visual brief, question-first home, scoreboard card, key numbers / explore all stats, postgame view, My team,
  standings, leaders, player photos, chevrons.
- **Added from Phase 2:** Postgres/memory `Repo` store (async), ES sign-in groundwork, jobs, rate limits, fan
  verdicts, embeds + oEmbed + share images, newsletter poll results, Daily Huddle, Sunday Six + leagues, report
  cards, team pages, account page, digest outbox, glossary, privacy page, text-size control, couch mode, offline
  notice, sticky stats bar, "What's this?" stat explainers, trust drawer, Facebook/Reddit/X share buttons.
- **Joined by hand:** `provider.ts` (real/demo choice + test swap), `store.ts` (editor's postgame verdict made
  async and stored: `updateDiscussion({ verdict })`, column `editor_verdict`), home (lead card, then Today cards,
  schedule, verdicts, fan questions, Find your team), matchup page (report cards on finals, sticky stats bar is
  now the one period switch), discussion page (verdict redirect, oEmbed/share-image metadata), Shell
  (`SiteChrome`, text size in the header, section links in the footer), Poll, Share, Stats, error page, CSS
  (both sets; every font size now in rem so text size scales the live styles), tokens, `.env.example`.
- **New pages on real data:** every Phase 2 page and route now loads the stats snapshot first (`ensureStats`;
  API routes through `handle()`, jobs through `runJob`). Team pages load that team's players and last five.
- **Demo data:** the 12 fictional teams all have a division; the six added in Phase 2c use the monogram logo.

**Not carried over (decisions to confirm):**
- Dark theme and its toggle: the site is light only (owner's decision, 2026-11-21). Text size is still saved.
- The header has no section links (owner's decision); Verdicts, Daily Huddle, Sunday Six, glossary, account and
  editor tools are linked from the footer and from the home Today cards.
- The cloud's phone layout for the comparison table (stacked rows, home first) and its game header: the live
  ones are kept (away left, home right).
- The cloud's longer QA script (axe, A++, 200% zoom, couch mode, embeds, verdict/newsletter flows) targets its
  own layout. It is in history (`337aeda:scripts/visual-qa.mjs`); the live script was extended with the new pages.

**Tests:** typecheck clean; `npm test` 100 passed, 1 skipped (memory store); build OK. Visual QA demo: 10 pages
x 320/390/768/1280 plus the full flow, no issues. Real data: 10 pages x 4 widths, no issues; every page and
`/api/v1/matchups` returned 200.

**Unverified:** `npm run test:pg` (no Postgres on this Mac), so the Postgres backend, including the new
`editor_verdict` column, was not run here. Embeds inside a real ES article, ES SSO, email sending and beehiiv
sync still need outside setup. "My team" (this device) and the account's favourite team are separate choices.

## 2026-11-25 — Suhail Quraishi: visual design brief applied (branch suhail/fanpulse-visual-brief)
Status: pushed in 191d795 (main and suhail/fanpulse-visual-brief).

What (from "ES FanPulse Visual Design Brief" docx):
- Palette and type: action blue #2456B3 (`--fp-action`), ink/secondary/divider/canvas per the brief; lead
  headline and scores in Roboto Condensed Bold sentence case; section headings Roboto Bold sentence case
  without blue markers; body 18/28; metadata 15/21 desktop, 16/22 phone. Layout about 2:1 main to rail.
- "My team" moved into the header as a compact control (dialog shows record, division place, last five,
  next-game button, then the team list). Home adds a one-line shortcut to my team's next game.
- Scoreboard entries: teams stacked, full names, scores in one right-aligned tabular column, winner bold,
  "Final" label, whole entry one link. Lead kicker "NFL / Week N · AWAY AT HOME · kickoff".
- Vote choices are equal-width controls (stacked on phones); results show a check beside the chosen answer.
- Comparison table: team names in headers, dash plus "Unavailable" label for missing values.
- Game header uses full team names; final scores at 40/44.
- QA widths changed to the brief's 320 / 390 / 768 / 1280.

Tests: typecheck; `npm test` (57); build. Visual QA demo mode at 320/390/768/1280 + full flow: no issues.
Real data (home, upcoming, two finals): no issues. Fixed during QA: schedule grid and comparison headers
overflowed at 320px; "Edge" label and team names broke mid-word on small phones.

Unverified / known: 200% zoom, screen-reader pass, team colours of similar hue and testing with 55+ readers
(brief's acceptance checks) are not done. Live-game state ("Live · Q3") is not built: the provider adapter
has no live feed wired. No editorial photography.

## 2026-11-23 — Suhail Quraishi: player photos and source mark (branch suhail/fanpulse-question-first)
Status: pushed in 39759d3 (main and suhail/fanpulse-question-first).

What: player spotlight and league leaders show the official headshot from the ES Stats API (`players.image`,
https only) with initials as the fallback (`components/client/PlayerAvatar.tsx`); a small ES mark sits beside
"Source:" lines (`components/SourceMark.tsx`). `Player.imageUrl`, `LeaderRow.imageUrl`, `imageMap()` in
`es/map.ts`; two extra `/players?ids=` calls (leaders, spotlight picks), both optional.

Why: the user asked for player images (suggested ESPN) and logos by sources. ESPN was not used: its player
ids do not exist in this data and its photos are not licensed to ES; the stats API already carries NFL
headshots, the same source as the team logos.

Tests: typecheck; `npm test` (57); build; visual QA demo (full flow) and real data: no issues.

Unverified / known: photo coverage is low. In a BUF+MIA sample of 160 players, 49 had a working https
headshot, 26 had a dead `http://static.nfl.com/...` link (host no longer resolves, e.g. Josh Allen) and 85
had none. Those show initials. Fixing it means refreshing image URLs in the stats API.

## 2026-11-23 — Suhail Quraishi: question-first experience from the product review (branch suhail/fanpulse-question-first)
Status: pushed in b854998 (main and suhail/fanpulse-question-first).

What (from the pasted product review):
- Home leads with one matchup: the top open editor question (headline, two key numbers, one sentence, poll,
  copy link / email) or, with no question, the upcoming game between the two best records with its two
  numbers. My team is now a slim bar under the header (record, division, last 5 as W/L, next-game shortcut).
- Comparison clarity: away left / home right everywhere; rows never move or vanish between periods (missing
  ones say so); summary from `tallySentence()` ("lead both available comparisons. 3 stats aren't available
  for this period yet."). The old "X of Y" tally bar is gone.
- Stats hierarchy: "Two numbers to know" (`keyNumbers()`), one sentence, then one table under "Explore all
  stats" (Key / Offense / Defense / Recent form). One period switch per page (was three).
- Explore the number: in Last 5, points stats open the five games behind the average for both teams.
- "Use this stat in my reply" on key numbers and table rows: opens the comment box with that stat attached
  (values rebuilt server-side via the evidence preview API; signs in first if needed).
- Postgame: a final game leads with the result, the pregame question with the closed fan split, an editor's
  verdict (new `setVerdict`, "Postgame verdict" form in Editor tools, audited) and that game's own numbers
  from the box score (`provider.gameStats`, `compareGame`, `GAME_METRICS`); current season numbers follow,
  labelled as such.
- Sharing (`ShareButtons`), "Follow for the postgame answer" wording, empty related-coverage hidden.
- Measurement hooks: `active_time` (visible + active seconds, pauses after 30s idle), `stat_explored`,
  `stat_used_in_reply`, `share_clicked`.

Not built (needs other systems or people): emailing the postgame answer (no email service; Follow only
records interest), real analytics destination (events go to dataLayer), sponsorship modules, article/
newsletter embeds, reader testing, the weekly editorial routine.

Tests: typecheck; `npm test` (56, new `tests/question-first.test.ts`); build. Visual QA demo mode
375/768/1024/1440 + extended flow (explore all stats, games behind a number, use stat in reply): no issues.
Real data (home, upcoming, final with box score, final without): no issues; CIN 38-18 PIT postgame numbers
match the box score (484 vs 222 yards).

Unverified / known: on real data there are no questions until an editor posts one, so the lead shows the
"two numbers" version. Box scores exist only from 2026-11-08, so older finals say game numbers are
unavailable. 200% zoom and real-phone testing not done.

## 2026-11-21 — Suhail Quraishi: clean light redesign, home hub (branch suhail/fanpulse-design-refresh)
Status: pushed in 28c48bc (main and suhail/fanpulse-design-refresh).

What:
- Removed colour blobs and dark surfaces: no dark header/hero/footer, no team-colour fills (hero split,
  matchup-card bands, discussion stripes, tinted tiles, coloured avatars). White header with only the logo
  and Sign in (nav removed; "Editor tools" moved to the footer for editors). Logos carry team identity.
- ES chevron (`components/Chevron.tsx`, path from es-frontend) replaces every text arrow; new chevron
  breadcrumbs (`Breadcrumbs` in `components/Misc.tsx`).
- Home rebuilt as a hub: My team (pick once, saved on the device; next game, record, division rank, last 5
  results), this week's games as a schedule list grouped by day, fan questions, Standings (division switcher,
  defaults to my team's division) and League leaders (passing, rushing, receiving, sacks). Score strip now
  only on inner pages.
- Matchup page: clean scoreboard card (logos, records, division rank, score or kickoff) with both teams'
  last 5 results as W/L chips.
- Data: `Team` gains conference/division/divisionRank; provider gains `leaders()`, `recentResults()`,
  `nextGame()`. ES adapter loads `/standings` and four `/leaders` boards (optional: sections hide if they
  fail); demo provider derives the same from its fictional data.

Why: the user asked for a cleaner site, the ES chevron, and a more useful home for 55+ fans than matchup cards.

Tests: typecheck; `npm test` (48, new standings/leaders/results/next-game and demo-provider tests); build.
Checked against the API: Steelers last 5 (L 18-38 at CIN, W 27-6 CLE, W 16-10 at NO, W 26-19 at TB,
W 34-22 IND) and passing leader (Jordan Love 2,838). Visual QA: demo mode full run + end-to-end flow no
issues; real data (home, upcoming and final matchup) 375/768/1024/1440 no issues. Screenshots reviewed.

Unverified / known: last-5 form on an old final shows the team's current last 5, not as of that game.

## 2026-11-21 — Suhail Quraishi: real NFL data from the ES Stats API (branch suhail/fanpulse-design-refresh)
Status: pushed in e116cb0 (main and suhail/fanpulse-design-refresh).

What:
- New provider `src/lib/data/es/` for the ES Stats API (es-stats.duckdns.org, MySportsFeeds-backed, bearer
  token). `map.ts` is pure mapping (teams with official logos and colours, games, records, season and
  last-5 metrics, head-to-head, spotlight players, NFL passer rating); `provider.ts` loads a snapshot
  (season, teams, team stats, this and last season's games) with a 10-minute refresh and Next fetch cache,
  plus per-matchup extras (leading QB/RB/WR, last five box scores). Keeps the last good snapshot if a refresh
  fails; shows a "Stats are unavailable" page if there is none.
- `STATS_PROVIDER=es` switches it on (`getProvider()`); demo stays the default. Pages and API routes call
  `ensureStats()` first. Demo starter questions are not seeded on real data (editors post questions).
- Site lists the current week (earliest week with an unplayed game) and the week before; the scoreboard strip
  shows the current week and scrolls sideways. Final scores capped at five. Stats the API lacks (red-zone
  rate, season yards allowed) are hidden instead of shown as dashes. Related coverage has no sample hint on
  real data. Phone position tabs no longer break "Quarterbacks" mid-word.
- `.env.example` lists the variables (no values). QA script: `PAGES` option for real-data layout checks.

Mapping notes: season per-game = API totals ÷ games played. Last 5: points, points allowed and point
differential from final scores (whole season available); yards, 3rd downs, sacks, turnovers, yards allowed
and player numbers from box scores, shown only when all five exist. The API keeps box scores from 2026-11-08
on, so these fill in by about mid-December.

Tests: typecheck; `npm test` (41: new `tests/es-map.test.ts`); build. Checked shown numbers against raw API
totals (BUF/MIA points, allowed, yards, 3rd-down, turnover diff: exact match). Visual QA: real data (home,
upcoming and final matchup) at 375/768/1024/1440 no issues; demo mode full QA + end-to-end flow no issues.

Unverified / known:
- Not deployed. Vercel needs STATS_PROVIDER=es and STATS_API_BASE_URL (STATS_API_KEY already added).
- Real data starts with no discussions until editors post questions.
- `relatedArticles` is empty on real data (no ES article feed yet).
- Cold start loads ~5 API calls; a matchup adds up to 12 (players + box scores), cached afterwards.

## 2026-11-21 — Suhail Quraishi: light mode only (branch suhail/fanpulse-design-refresh)
Status: pushed in b108c13 (main and suhail/fanpulse-design-refresh).

What: removed the dark theme, the theme toggle and the pre-hydration theme script (`THEME_BOOT`). The site is
light only; the masthead, scoreboard and heroes stay as fixed dark surfaces. Dropped the dark token block and
dark-only rules, set `colorScheme: "light"`, removed `suppressHydrationWarning` from `<html>`. Visual QA now
runs light only. CLAUDE.md updated (design rules, QA steps).

Why: the user asked for light mode only.

Tests: typecheck; `npm test` (28); build; visual QA 375/768/1024/1440 + end-to-end flow on a fresh server:
no issues. React #418 no longer appeared (it did 1-2 times per run before), so the theme script that edited
`<html>` before hydration was the likely cause.

Unverified / known: the QA flow times out when re-run against the same server (in-memory votes from the
previous run); the original MVP behaves the same. Restart the server between QA runs.

## 2026-11-21 — Suhail Quraishi: design refresh, team logos, Vercel font fix (branch suhail/fanpulse-design-refresh)
Status: pushed in 1a18aad (main and suhail/fanpulse-design-refresh).

What:
- Team logos: `src/components/TeamLogo.tsx`. Shows a licensed `team.logoUrl` when the provider supplies one;
  the fictional demo teams get original shield emblems (anchor, hawk, compass, bison, antlers, sun) in their
  two colours, with the emblem colour picked for at least 3:1 contrast. Used everywhere a team appears.
- Broadcast look: dark masthead, week scoreboard strip under it (every game, logos, kickoff or final score,
  current game highlighted), home hero with "Game of the week" card in team colours and this-week counts,
  matchup cards with a team-colour logo band, full-width matchup hero (split team colours, big logos,
  score), team-colour stripes on discussion cards, activity chips, team tiles, scoreboard-style final
  scores and head-to-head rows, player initials avatars, edge tally above key stats (counted from the
  comparison rows), dark footer, favicon. New tokens in `tokens.css` (`--fp-night*`, `.fp-on-dark` role
  remap); team colours stay content data via inline CSS variables. Comparison bars keep brand blue/slate.
- Vercel build fix: `next/font/google` crashed on Vercel ("Cannot read properties of null (reading '1')")
  when Google returned a font URL without a file extension. Fonts are now self-hosted from
  `@fontsource/roboto` and `@fontsource/roboto-condensed` (5.3.0, Latin subsets), so builds never call Google.
- `scripts/visual-qa.mjs`: optional `QA_CHROME` env var to use an installed Chrome.

Why: the MVP read as bland; the user asked for more visual richness and team logos.

Tests: `npm run typecheck`; `npm test` (28 tests, new `tests/team-logo.test.ts`); `npm run build`.
Visual QA at 375/768/1024/1440, light and dark, plus the end-to-end flow: layout checks pass (no overflow,
clipping or small targets); end-to-end flow passes. Fixed during QA: phone matchup hero split cut through
the score (now one colour block per team); favicon 404.

Unverified / known:
- React #418 hydration error still appears on 1-2 of 32 QA page loads (0 in 120 targeted loads). The
  original MVP build showed it 3 and 10 times in two QA runs on the same machine, so it is pre-existing.
- Not yet deployed: confirm the Vercel build passes after this branch reaches main.
- Demo emblems are placeholders for fictional teams; real NFL logos need licensing with the stats provider.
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
Status: pushed in f44182c (main and suhail/fanpulse-mvp).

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
