# FanPulse UI refresh: audit, decisions and results

Brief: `project-docs/FanPulse-UI-UX-Redesign.md` (2 Dec 2026). Branch `suhail/fanpulse-ui-refresh`, not pushed.
Evidence: `npm run qa` before and after the change (demo data: 13 pages x 5 widths, Extra large text at 320 and
1440, axe at 390 and 1440, full sign-in / vote / comment / report / editor flow), plus the same layout checks on
real ES Stats data for home, a matchup, teams, standings, discussions, a team page and picks.

## What the baseline run found

| # | Where | Finding | Severity | Fix | Check |
|---|---|---|---|---|---|
| 1 | Every page: `.fp-brand`, week strip links, home game rows | Link `aria-label` did not contain the visible text (axe `label-content-name-mismatch`, 7 per page) | Serious | Removed the labels; the visible text plus hidden joining words is now the name | axe clean |
| 2 | Home: league leaders `ol[role=tabpanel]` | The role removed list semantics (axe `listitem`) | Serious | Tab panel is a wrapper; the list is a plain `ol` inside | axe clean |
| 3 | Final matchup and discussion pages, 320px, Extra large text | Key-number rows and the period switch pushed the page 19-44px sideways | Serious | Key-number rows wrap; segmented buttons wrap their label | No overflow at 320 XL |
| 4 | Every page | No way to move between sections except the footer | Major | Header navigation with active state; "Menu" button under 1024px (Escape closes, focus returns) | Keyboard + QA |
| 5 | Home | Lead card mixed matchup, vote, share and stats; three equal "Today" cards competed with it | Major | Featured matchup (one primary action) beside the fan discussion; activities became a light list lower down | Screenshots |
| 6 | Home | Team list was short-name chips, no search or grouping | Minor | Searchable directory grouped by division with full names and records | Screenshots |
| 7 | Matchup | Scoreboard left half the card empty on wide screens; no in-page navigation | Minor | Away / kickoff or score / home in one row from 768px; Overview, Stats, Fan discussion links | Screenshots |
| 8 | Team page | Breadcrumb used slashes; no division place or recent results | Minor | Shared breadcrumb, division place, last-five chips | Screenshots |
| 9 | Site-wide | Uppercase letter-spaced labels and several pill chips | Minor | Sentence-case `.fp-kicker`; vote/comment counts are plain text | Screenshots |
| 10 | Loading states | Endless shimmer | Minor | Slow pulse; off under reduced motion | Code |
| 11 | Standings (real data, 320px XL) | Table 14px wider than the screen (found during this work) | Serious | Fixed number columns, team names wrap | No overflow |

## Token decisions (brief section 4 and 5, checked for contrast)

Adopted as proposed: page background, surface, ink, secondary ink, border, action blue, success, error, focus
colour and width, radii, shadow, spacing scale, type scale, line heights, motion easing and durations.

Changed, with the reason:
- **Muted ink** is #586579, not #64748B: the proposed value is 4.4:1 on the grey page and 4.2:1 on grey panels.
- **Control borders** use #7B8494 (3.5:1 or better); #E2E8F0 is kept for decorative dividers only, as the brief says.
- **Metadata** is 15px, not 14px: this audience reads timestamps and records constantly, and 15px is the
  brief's own "data label" size. 14px is used only for kickers and units.
- **Team colours** stay inside the logos. The brief allows narrow accents; the standing project rule is logos only.

## Product decisions made (please confirm)

1. **Header navigation is back** (Games, Fan discussions, Teams, Standings, More). This reverses the earlier
   "nothing in the navbar" instruction because the newer brief asks for it.
2. **Three small index pages were added** so the header links have real destinations: `/fanpulse/nfl/teams`,
   `/fanpulse/nfl/standings`, `/fanpulse/nfl/discussions`. They only show data the site already had.
3. **Week links** on the home schedule use `?week=N` for weeks the stats provider already returns.
4. Branch is named `suhail/fanpulse-ui-refresh` (repo convention) rather than `feat/fanpulse-ui-refresh`.

## Not done

- The Anthropic `frontend-design` and `webapp-testing` skills were not installed: that downloads third-party
  code and needs a yes first. The existing Playwright script was extended instead.
- No team filter on the schedule (the "My team" shortcut already leads to the reader's game), no column sorting
  in standings (division order is the league's own), no new comment features ("New comments" control, live
  updates): the brief marks these as separate backend work.
- No Storybook or component showcase; shared pieces stay as CSS classes plus the existing React components.
- No new dependencies.

## Not verified

- Screen readers (VoiceOver, NVDA) were not used; axe and keyboard checks only.
- 200% browser zoom was not run separately; Extra large text at 320px is the nearest check.
- Core Web Vitals were not measured.
- Real data was checked for layout only; the vote and comment flow ran on demo data.
- `npm run test:pg` (Postgres) was not run: no Postgres on this machine. No store code changed.
