# FanPulse design and copy audit (3 Dec 2026)

Method: the rendered site was captured with Playwright on real data (10 route templates) and demo data
(14 templates) at 320, 390, 768, 1024, 1440 and 1920px, plus Large and Extra large text. Screenshots were
read page by page; sizes, targets, overflow and icon sizes were measured in the browser by `npm run qa`.

Severity: **High** hurts understanding or trust, **Medium** makes the product look unfinished,
**Low** is polish.

## Issues found

| # | Page / component | Issue | Principle | Severity | Status |
|---|---|---|---|---|---|
| 1 | Home, teams section | All 32 teams listed as a full directory under the fold; it doubles the page length and repeats the Teams page | Density, hierarchy | High | Fixed: one compact row of 32 logos, "All teams" link |
| 2 | Home, fan discussions | "No questions are open" shown twice (featured card and its own section) | Repetition | Medium | Fixed: section shows only when there are other discussions |
| 3 | Home, featured card | A sentence under the key stats repeats the two numbers above it | Copy, hierarchy | Medium | Fixed: removed |
| 4 | Home, "Also today" | Two activities as plain list rows; no identity, vague heading | Visual storytelling | Medium | Fixed: two tiles, own icon each, heading "Play" |
| 5 | Matchup, key stats | "✓ Edge" label beside every leading number, plus a sentence restating it | Contrast, copy | High | Fixed: leader shown by weight and ink; label kept for screen readers only |
| 6 | Matchup, filter bar | "Showing Full season" beside the selected "Full season" button; "Showing:" again on Player spotlight | Repetition | Medium | Fixed: removed; sample sizes kept |
| 7 | Matchup | "Couch mode" button: internal name, unclear purpose | Affordance, copy | Medium | Fixed: removed |
| 8 | Matchup, all-stats table | Both teams' values the same weight; the eye has to read the label to find the leader | Contrast | Medium | Fixed: leading value heavy, other value regular and grey |
| 9 | Team page, header | No team identity beyond the logo | Brand, storytelling | Medium | Fixed: 3px band in the team's colour |
| 10 | Team page, key players | Text only; matchup page shows the same players with photos | Consistency, imagery | Medium | Fixed: same avatar treatment |
| 11 | Team page, fan discussions | Empty message floats in the middle of a tall card | Alignment | Low | Fixed: content starts at the top |
| 12 | Standings, team stats tables | Rows do not react to the pointer, so they do not look clickable | Affordance | Medium | Fixed: row hover, team name underlines |
| 13 | Standings, Teams | Lede sentences explain how a table works | Copy | Low | Fixed: removed |
| 14 | Sunday Six, Daily Huddle | Choices change state instantly, like form fields | Interaction feedback | Low | Fixed: 160ms colour and border transitions, press feedback |
| 15 | Footer | Column headed "The numbers and your data" | Copy | Low | Fixed: "About" |
| 16 | Site-wide | Wordy confirmations and buttons ("Thanks, your vote is counted.", "Hand in my report card") | Copy | Medium | Fixed: see `UX-COPY-GUIDELINES.md` |
| 17 | Matchup, right column | On wide screens the right column holds only an ad slot, leaving a tall empty strip | Composition, balance | Medium | Open |
| 18 | Matchup, head-to-head | Scores sit far from the "won" badge and date | Proximity | Medium | Open |
| 19 | Matchup | When no question is open, nothing on the page says where discussion will appear | Discoverability | Medium | Open |
| 20 | Home, featured card | No imagery | Imagery | Medium | Fixed: stadium photo with dark fade for 29 of 30 stadiums (Wikimedia Commons, credited) |
| 21 | Sunday Six | Page is still a list of radio pairs; no team logos in the choices, no progress bar | Visual storytelling | Medium | Open |
| 22 | Daily Huddle | Choice buttons show team names only, no logos | Imagery | Low | Open |
| 23 | Home, wide screens | Featured card is taller than the discussion card beside it when no question is open | Balance | Low | Open |

## Copy audit

Every string in pages, shared components, generated summaries, sign-in, errors, empty states, the footer
and page titles was listed and read. None of the watch-list marketing phrases (unlock, dive deeper,
elevate, seamless and so on) were in the product. The real problems were explaining the interface,
repeating what a number already shows, and long confirmations. The rules and the full before/after table
are in `UX-COPY-GUIDELINES.md`.

Kept on purpose: privacy lines at sign-in, the data-source line, the demo banner, "No prizes, no betting",
one-line stat definitions, the count summary above the full table ("lead 4 of 6 comparisons") and the
small-sample caution.

## Design system as it stands

- **Type**: `--fp-text-*` scale (13 / 14 / 15 / 16 / 18 / 22 / 30). Headings in Acumin Pro Condensed
  Black capitals. Body Roboto. Tabular numerals on scores, tables and stat values.
- **Colour**: neutral greys, one action blue, green / red / amber for status always paired with a word.
  Team colour appears only in logos and the 3px band on a team page. One dark surface: the featured
  matchup card when it has a stadium photo.
- **Spacing**: 4px scale; card padding 16/20, card gaps 12/16, section gaps 24/32.
- **Shape**: 8px controls, 10px cards, hairline borders, no shadows.
- **Icons**: Lucide through `<Icon>`, seven sizes, stroke 1.75.
- **Controls**: 44px on touch layouts, 40/36px from 1024px.
- **Motion**: 140 to 200ms colour and border changes, 400ms once for stat bars, 180ms pop on a choice;
  all off under reduced motion.

## Not done in this pass

Items 17 to 19 and 21 to 23 above; a formal 200% browser-zoom pass (Extra large text at 320px is checked
instead); Core Web Vitals on the live site; screen-reader testing.

## Fifth brief: editorial pass (3 Dec 2026)

Deployment check: the wording reported as still visible (Couch mode, Two numbers to know, Edge labels, footer and
glossary names, repeated stat explanations) was gone from every route of the live site once commit be1d9de was
deployed; those reports matched the build before it. Still true at the time: the 32-team strip on the home page,
an empty discussion card beside the featured game, and player lists mixing headshots with initials. All three
are fixed here.

Resolved in this pass: items 17 (matchup right column), 18 (head-to-head, now "Recent meetings" in the rail),
19 (no empty discussion card; the question sits beside the hero only when one exists), 23 (hero and question card
no longer forced to one height). Open: 21 (Sunday Six layout), 22 (Daily Huddle logos), and recomposing the team,
standings and discussion pages to the same standard.

## Inner pages pass (4 Dec 2026)

Team, standings, discussion list, discussion and Sunday Six pages recomposed to the editorial layout; the week
ticker redesigned and shown on every page. Item 21 (Sunday Six choices without logos) is resolved. Item 22
(Daily Huddle without logos) is still open. Team logos checked: all 32 are served from the NFL's own image host.
