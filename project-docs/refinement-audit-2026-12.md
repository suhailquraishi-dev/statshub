# FanPulse refinement audit (5 Dec 2026)

Brief: "Final Product Refinement, Differentiation & Comprehensive QA". This is the audit and plan the brief
asks for before implementation, plus the small confirmed fixes made alongside it. Branch
`suhail/fanpulse-refinement`.

Status words used below: **fixed** (changed and checked), **verified working** (checked, no change needed),
**unresolved** (confirmed, not fixed), **not tested**.

## 1. How this was checked

- EssentiallySports NFL Games opened in a browser: the week 13 schedule page, one final game page and one
  upcoming game page.
- FanPulse crawled with Playwright on a local build using the live stats feed (read-only, nothing submitted):
  every internal link followed from the home page, 72 pages.
- Thirteen representative pages measured at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 wide, plus
  844x390 landscape.
- Code read for the items the brief flags: standings columns, Sunday Six locking, sign-in, game statuses,
  time-zone labels.
- Not done in this pass: screen readers, browser zoom at 125/150/200%, Lighthouse and Core Web Vitals,
  authenticated flows beyond what `npm run qa` covers on demo data, and a per-button click audit of every
  control.

## 2. Feature overlap with ES NFL Games

| Area | ES NFL Games | FanPulse today | Call |
|---|---|---|---|
| Weekly schedule | Full schedule for all 18 weeks, by day | Full week list on the home page with week paging | Overlap. Reduce to games with something to do; link out for the rest |
| Scores | Final scores, scoring by quarter | Final score in ticker, hero and game rows | Keep as context only |
| Game page, final | Score, quarter scoring, team stats, top performers, scoring summary, game info, officials | Season and last-5 comparison, this game's numbers, report card, discussion | Partial overlap on "this game's numbers". Keep comparison, link out for box score |
| Game page, upcoming | Preview, time, where to watch | Key stats, player spotlight, last 5, question and discussion | Different. Keep |
| Play-by-play, broadcast, weather, officials | Yes | No | No overlap. Do not build |
| Fan voting, comments | None found on the pages opened | Polls, comments with stat evidence, verdicts | FanPulse only |
| Predictions, daily puzzle | None found | Sunday Six, Daily Huddle | FanPulse only |
| Team pages | News categories per team | Record, next/last game, stats, players | Repurpose toward community |
| Standings, leaders | Not on the pages opened (not searched further) | Full standings page, leaders rail | Keep as utility, lower prominence |

Finding: before this pass FanPulse had **no link to ES NFL Games anywhere** (72 pages crawled, zero external
links). Fixed in part, see R-01.

ES game URLs follow `/nfl/games/<season>/week-<n>/<team-a>-vs-<team-b>/`, with the two team slugs in
alphabetical order, but some slugs carry an `-nfl` suffix (`chicago-bears-vs-jacksonville-jaguars-nfl`,
`los-angeles-chargers-nfl-vs-...`). A per-game deep link cannot be built reliably without the ES team's slug
list, so FanPulse links to the week page for now.

## 3. Issue register

Confirmed issues.

| ID | Where | Actual | Expected | Sev | Status |
|---|---|---|---|---|---|
| R-01 | Home, matchup | No route from FanPulse to ES game coverage | Clear link to the ES schedule and game coverage | P0 | **Fixed (partly)**: home links to the ES week schedule; matchup links to the ES week page. Per-game deep link unresolved (needs ES slugs) |
| R-02 | Standings (page and home rail) | Ties column appeared only in divisions where a team had a tie, so tables had different columns | Same columns in every table | P1 | **Fixed**: W, L, T, Pct everywhere |
| R-03 | Home "Play" rail, Sunday Six | "Locks Thu, 8:15 PM" read as one weekly deadline; the code locks each game at its own kickoff | One rule, stated plainly | P0 | **Fixed**: "Each game locks at its kickoff. Next: …". Rule itself unchanged |
| R-04 | Kickoff and lock times | Zone shown three ways: "EST", "Eastern", none | "ET" all year | P2 | **Fixed** for formatted times (one shared formatter). The words "Times Eastern" in the ticker and "Eastern" in the scoreboard are unchanged |
| R-05 | Header, phones up to 480px | Text size button rendered empty (label hidden, icon removed in the simplify pass) | Visible label | P1 | **Fixed**: shows "Aa" |
| R-06 | Home page | No header: no Sign in, Text size, team picker or menu on the home page (removed 4 Dec on request) | Brief asks for consistent global navigation on every page | P0 | **Unresolved, needs a decision** |
| R-07 | Ticker | Moves continuously (added 4 Dec on request) with Pause and hover-stop | Brief asks for no continuous auto-scroll, manual navigation | P1 | **Unresolved, needs a decision** |
| R-08 | Game status model | Only `scheduled`, `final`, `postponed` exist. A game in progress shows its kickoff time until it is final | Live, halftime, overtime, cancelled states | P0 | **Unresolved**: needs a live status and score from the stats feed |
| R-09 | Sign-in | Prototype mode: email and display name, no verification, no email sent. A `jwt` mode for ES accounts exists in code | Real ES sign-in | P0 | **Unresolved**: backend and ES SSO config needed. Which mode production runs was not checked (it depends on environment settings I do not read) |
| R-10 | Home masthead | Player photo of three NFL players; source and licence not recorded; repo is public | Cleared image or none | P1 | **Unresolved**, raised 4 Dec |
| R-11 | Sunday Six, phones | 12 to 13 controls under 40px (radio inputs; they sit inside 44px labels) | 44px targets | P3 | Verified working by label size; raw inputs remain small |
| R-12 | Home vs brief | Home is hero game, full week schedule, Play, standings, leaders. Roughly the reverse of the 70/30 participation split the brief sets | Debate first | P0 | **Unresolved**: section 5 plan |
| R-13 | Page titles | `/fanpulse` and `/fanpulse?week=12` share one title | Week in the title when paging | P3 | Unresolved |

Potential issues, not confirmed.

| ID | Where | What was seen | Next step |
|---|---|---|---|
| Q-01 | `/fanpulse/nfl/matchups/2026-w12-lac-ne` | One React hydration error (#418) during the crawl; two reloads did not reproduce it | Likely a relative time ("Updated N min ago") crossing a minute between server and browser. Reproduce with a fixed clock |
| Q-02 | Discussions | Whether every matchup has a general thread without an editor creating a question | Read `discussions` store and the matchup page; brief requires one per game |
| Q-03 | Comments | Edit and delete by the author, load more, new-comment indicator | Not checked |
| Q-04 | Daily Huddle | Progress kept across refresh, equal-value rounds, double answers | Not checked in this pass (`npm run qa` covers a basic run) |
| Q-05 | Team search | Partial match, case, spaces, no-results state, search kept on return | Not checked |
| Q-06 | Kickoff status vs ES | ES showed Chiefs-Rams as final 17-10; the live FanPulse ticker also showed a final first game | Looks consistent; compare all games of one week both ways |

Verified working in this pass.

- All 72 crawled pages return 200; unknown URLs return a real 404 page with a way back.
- No broken images, no links without a name, exactly one `h1` per page.
- No sideways page overflow and no clipped text on 13 pages at all ten sizes.
- 100 unit tests pass; typecheck clean.

## 4. Proposed information architecture

Primary navigation: **Home · Discussions · My team · Matchups · Play**.
Secondary (footer and a "More" menu): Standings, League leaders, All teams, Stat glossary, Your data.

- "Matchups" replaces "Games": a list of this week's games as places to compare and argue, not a schedule.
- "My team" opens the chosen team's page, or the team picker when none is chosen.
- "Play" holds Daily Huddle, Sunday Six and Fan verdicts (verdicts also surface inside Discussions).
- The same header on every page, home included.

## 5. Proposed home page order

1. Header (compact, same as other pages).
2. Scores strip, one line, manual arrows.
3. Today's debate: one open question with vote and real counts. When no question is open, the next game's
   general thread, never an invented one.
4. Your team: next game, its open discussion, last result. Team picker when none chosen.
5. Trending discussions: real activity only; the section is left out when there is none.
6. Matchups this week: compact rows that lead with the question or the key stat, then "Full schedule on
   EssentiallySports".
7. Play: Daily Huddle, Sunday Six.
8. Standings and leaders, compact.
9. Newsletter sign-up, one line.

## 6. Plan, in the brief's priority order

P0
- Decide R-06 and R-07 (header on home, ticker motion).
- Home page reorder to section 5. Removes the full schedule as the main block.
- General discussion thread for every matchup (after Q-02 is answered).
- Live game status (R-08): blocked on the feed.
- Sign-in (R-09): blocked on ES SSO settings and a decision on prototype mode in production.

P1
- Navigation to section 4.
- One table component for standings, team stats and leaders; one button, tab and empty-state set.
- Team pages reordered around discussions.

P2
- Verdicts listed inside Discussions. Daily Huddle and Sunday Six state review (Q-04, full state list in the
  brief).
- Comment edit, delete, load more (Q-03).

P3
- Playwright suite in the repo covering the brief's list, run on demo data only.
- Zoom, screen reader and largest text size on every route.

P4
- Embeddable poll and comparison already exist (`/embed/poll/[id]`, `/embed/compare/[gameId]`); document
  them for the ES team. Analytics event list. Lighthouse run.

## 7. Blockers that need someone else

- ES team: game slug list or an API for per-game links; whether the ES stats API exposes live status.
- ES team: SSO login URL and token details for `jwt` sign-in.
- Product: R-06, R-07, R-10, and approval of sections 4 and 5.
- Nothing here changes the ES NFL Games site.

## 8. Files changed in this pass

`src/lib/time.ts` (ET formatter, ES games URL), `src/components/client/Home.tsx` (ties column),
`src/components/TodayCards.tsx` (lock wording), `src/components/client/TextSize.tsx` and
`src/styles/masthead.css` (phone label, link style), `src/app/fanpulse/page.tsx` and
`src/app/fanpulse/nfl/matchups/[gameId]/page.tsx` (ES links), and the seven files that format times.

## 9. Second pass (5 Dec, after approval of sections 4 and 5)

- **R-06 fixed**: the home page has the same header as every other page (above the masthead).
- **R-12 fixed (first step)**: home order is now today's debate (the question is the page heading, with the
  vote), the matchup it belongs to, Your team, more discussions, verdicts, the week's matchups still to play,
  then Play, standings and leaders. The full week schedule with week paging moved to a new Matchups page.
- **R-13 fixed**: week paging lives on `/fanpulse/nfl/matchups?week=N`, which puts the week in its title.
- Navigation is Home · Discussions · My team · Matchups · Play, with Standings, All teams and Stat glossary
  under More. "My team" opens the chosen team's page, or the team list until one is chosen.
- New pages: `/fanpulse/nfl/matchups` and `/fanpulse/play`.
- "Your team" on the home page shows the chosen team's record, last results, next game and its most active
  open question (real questions only). The choice is stored on the device, as before.
- Not done: newsletter line on the home page (the sign-up stays contextual, after a vote or comment);
  a general thread per matchup (Q-02); R-07 ticker motion kept as is; R-08, R-09, R-10 unchanged.
- Checked: typecheck, 100 unit tests, demo visual QA including the two new pages and the full flow.
  Not checked: the new home page on the live feed, screen readers, zoom.
