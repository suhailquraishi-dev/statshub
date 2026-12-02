# FanPulse — Complete UI/UX redesign specification
**EssentiallySports | Claude Code implementation brief | 02 December 2026**

## 1. Objective and scope
Build a premium sports editorial and interactive data experience for American fans aged 55+. Improve readability, engagement, perceived quality and consistency without removing existing functionality or changing the sports API. Prioritize matchup intelligence and conversation over game-like distractions. Preserve free reading, team selection, text resizing and existing authentication behavior. Do not add betting cues.

Audit basis: https://statshub-olive.vercel.app/fanpulse — accessible page structure reviewed. Rendered screenshots, computed styles, interactions and downstream routes could not be verified in this audit. All exact design values below are proposed targets, not measurements of the current implementation. Claude must validate them against the running application.

## 2. Mandatory pre-development audit
Create a feature branch `feat/fanpulse-ui-refresh`; do not push to main. Inspect package.json, routes, shared components, tokens, API contracts and authentication. Run the application locally and take baseline screenshots of the homepage, matchup, team, standings, verdicts, puzzles, picks and sign-in flows wherever implemented. Capture 1440, 1024, 768, 390 and 320px widths; test enlarged text. Record every issue with screenshot, selector, severity, proposed fix and acceptance test. Inspect computed typography, contrast, box dimensions, spacing, focus, overflow, content shifts and animation. Do not assume all pages share the homepage problems. Identify missing states and accessibility defects. Preserve all working features and existing data semantics.

## 3. Design foundations — every basic to check
| Principle | Required implementation |
|---|---|
| Hierarchy | One H1 and one dominant action per section; primary content must be distinguishable in a five-second scan. |
| Alignment | Shared page edges, consistent text baselines, aligned card headers and data columns. Avoid arbitrary centering. |
| Balance | Use asymmetric editorial layout where useful; avoid equal-weight cards for unequal information. |
| Proportion and scale | Distinguish titles, scores, labels and captions by type size and weight, not decoration. |
| Contrast | WCAG AA: 4.5:1 normal text, 3:1 large text and meaningful UI boundaries; verify all states. |
| Proximity | Group related labels, numbers and actions; separate different content groups. |
| Repetition | Reuse tokens, components, icons and formatting conventions. |
| Rhythm | Predictable vertical spacing and section pacing. |
| Whitespace | Give important content room without excessive empty areas. |
| Density | Compact data rows, comfortable discussion cards, no unnecessary nested panels. |
| Gestalt | Use common regions and visual similarity for related data; connected controls should behave as a group. |
| Affordance | Clickable elements visibly look interactive; never rely on hover alone. |
| Feedback | Every action has a timely response: pressed, selected, loading, success or error. |
| Consistency | Same interaction and terminology across the entire product. |
| Visual identity | Neutral editorial base, controlled team colors, confident sport-specific score typography. |

## 4. Proposed design tokens
Direction: modern sports editorial, light-first, neutral and confident. Not a generic SaaS dashboard. Validate against existing ES brand system before final adoption.

| Token | Proposed value |
|---|---|
| Page background | #F5F6F8 |
| Surface | #FFFFFF |
| Primary ink | #111827 |
| Secondary ink | #475569 |
| Muted ink | #64748B |
| Decorative border | #E2E8F0 |
| Action blue | #1746A2 |
| Success | #166534 |
| Error | #B91C1C |
| Focus | #2563EB, 2px outline with 2px offset |
| Radius | 8px controls, 12px cards, 16px featured content |
| Shadow | 0 2px 8px rgba(15,23,42,.06), stronger only for overlays |
| Spacing | 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px |

Use team colors as logo backplates, narrow accents or chart identifiers, not large saturated card backgrounds. Ensure color comparisons also have names and text. Decorative borders are not sufficient for essential control boundaries; use a darker accessible border when needed. No random gradients, excessive pills, icon bubbles, glass layers or oversized rounded rectangles. Allow a restrained, static gradient or faint field-line motif only in the featured matchup if text contrast is maintained.

## 5. Typography
Use existing brand fonts if suitable; otherwise propose Roboto for UI and Roboto Condensed for selected editorial headings and large score numbers. Load only necessary weights; use system fallbacks. Use tabular lining numerals for statistics. Avoid all-caps paragraphs and spaced-out small labels.

| Role | Desktop / mobile | Weight / line-height |
|---|---|---|
| H1 | 36 / 28px | 700 / 1.2 |
| H2 | 26 / 24px | 700 / 1.25 |
| H3 | 20 / 20px | 600 / 1.35 |
| Body | 18 / 17px | 400 / 1.55 |
| Control | 16 / 16px | 600 / 1.4 |
| Data labels | 15 / 15px | 500 / 1.4 |
| Metadata | 14 / 14px | 400 / 1.45 |
| Key number | 36 / 30px | 700 / 1.1 |

Use rem units and a single root scaling system for text size controls. Support browser zoom 200% and reflow at 320 CSS px. No clipped fixed-height text containers. Limit editorial paragraphs to ~65–75 characters per line. Use real labels rather than placeholder-only inputs.

## 6. Layout and responsive rules
Desktop max content width 1280px; 12-column grid; 24px gaps and 32px outer padding. At 1024px use adaptive 8-column grid and 24px padding; below 768px use single-column content and 16px padding. Standard section spacing 32–48px desktop, 24–32px mobile. Use 20–24px card padding desktop and 16px mobile. Avoid a giant hero or sticky elements that consume the first screen. At 1440px use a roughly 8/4 content/sidebar split after the main featured content; collapse at narrower widths. No global horizontal scrolling; wide data tables may have a clearly indicated local scroll region. Reserve image dimensions to prevent layout shifts.

## 7. Homepage redesign
Observed structure: text sizing and team selection, featured 49ers/Giants stats, Today puzzle/picks/team cards, weekly schedule, fan questions, team directory, standings and leaders. Proposed hierarchy:

1. Compact ES FanPulse header — logo, Games, Fan discussions, Teams, Standings, My team, Sign in and text size. Provide an obvious active state and accessible mobile menu. Existing puzzles/picks remain available through a secondary activities link.
2. Featured matchup — date and game state, team marks, records, key comparison, one explanatory editorial takeaway, `Compare matchup` primary CTA and `Join discussion` secondary CTA. Maintain source and timestamp. No fake live badges.
3. Fan conversation — feature a real open question or recent discussion next to the featured matchup. If no questions are available, show a useful truthful empty state and a link to the matchup. Do not fabricate comments or participation counts.
4. Game center — week navigation, day groupings, team filter and status. Selected team prioritized only when explicitly selected. Compact rows with two team names, logo, records, game time/score, status, and affordance. Show Eastern timezone. Full row supports navigation without conflicting nested interactive elements.
5. Standings and league leaders — coherent data modules beside the schedule at wide widths; below it on mobile. Use accessible tabs, readable numeric alignment, units and sorting where meaningful.
6. Today activities — puzzle and picks in a lighter secondary section rather than three competing hero-like elements. Preserve current links.
7. Team directory — searchable, grouped by conference/division if data supports it; show logo and full names; avoid tiny logo-only controls.
8. Footer — product navigation, data methodology, privacy and prototype disclosures. Preserve current privacy copy unless actual implementation changes.

## 8. Matchup page
Audit existing route before changing. Create clear scoreboard header with team logos, team names, records, time and real status. Provide Overview, Stats and Discussion anchors/tabs with meaningful deep links where feasible. Put the most useful comparisons first, with a short plain-English interpretation and explicit time window. Use paired proportional bars sharing the same baseline and appropriate scale. Lower-is-better metrics must identify the favorable direction; never imply a higher bar always wins. Show raw values, units, sample size and source. Add recent form only where available; mark missing data as unavailable rather than zero. Keep discussion accessible near the relevant statistics. Do not invent predictions or odds.

## 9. Fan discussions
Make participation visible, not a hidden feature. Use a recognizable message icon, heading `Fan discussion`, question, genuine comment count, latest activity and clear `Join discussion` CTA. Comment layout: avatar or initials, display name, timestamp, readable content, reply and report actions if supported. Show real replies and sorting (Newest/Top only when implemented). Use a clear labeled composer and post button; sign-in gating should preserve drafts when possible. New comments should not move the user's scroll position or steal focus; offer a `New comments` control. If live updates are not implemented, do not claim live functionality. Any backend work for moderation, real-time messaging, voting or rate limits is separate from the visual refresh and requires approval. No fake activity. Provide meaningful empty, loading, error, signed-out and closed-thread states.

## 10. Team pages, standings and leaders
Team pages: clear team identity header, upcoming matchup, recent results, key statistics and relevant conversations, using actual available data. Avoid massive colored banners. Standings: sticky column header where useful, clear division selection, tabular numbers, visible selected row and full accessible column labels. Support ties whenever the dataset does. Leaders: category tabs and player rows with consistent portrait/initial fallback, team mark, value and units. Avoid repeated rank labels and unexplained initials. Use explicit selected states and correct keyboard navigation.

## 11. Component system
Build or refactor shared Button (primary, secondary, tertiary), IconButton, TextLink, Tabs, SegmentedControl, Select, Input, Checkbox, Modal, Tooltip, TeamBadge, StatusLabel, GameRow, StatComparison, DataTable, PlayerRow, SectionHeader, DiscussionCard, Comment, Skeleton, EmptyState and ErrorState. Every interactive component supports default, hover, focus-visible, active, disabled, loading and selected states where applicable. Prefer native semantics. Minimum recommended target 44x44px; visible focus ring; icons 20–24px with common stroke weight. Use text labels with unfamiliar icons. Use one icon library already in the project where possible. Primary and secondary actions must not look equally prominent. Do not create new variants for one-off pages. Storybook or a local component showcase is optional if it fits the existing stack.

## 12. Animation and motion system
Motion should communicate state, not decorate every card. Use CSS transitions first; use existing motion dependency or Motion for React only if justified and approved. Animate transform and opacity rather than layout-heavy properties. Never delay reading, navigation or clicking until animation completes.

| Interaction | Target motion |
|---|---|
| Buttons | 120–160ms color/press feedback |
| Clickable cards | 160–200ms subtle border/shadow change, optional 2px lift for fine pointers |
| Tabs | 180–220ms active indicator transition |
| Stats | 300–450ms bars grow from baseline once when first visible; labels visible immediately |
| Modal | 180–240ms fade and 4–8px translate or subtle scale |
| New comment | 160–220ms fade without moving reading position |
| Skeleton | Subtle static or slow pulse; no endless distracting shimmer |
| Page entry | Optional 180–220ms opacity transition; no staggered entire-page reveal |

Default ease-out cubic-bezier(.2,.8,.2,1). Respect prefers-reduced-motion: remove translation, scale, count-up, parallax and looping effects; keep immediate state changes. Avoid cursor effects, scroll hijacking, excessive springs, auto carousels, marquees, moving background patterns and continuous animations. No animation on every data refresh. Never animate scores through inaccurate intermediate values.

## 13. Accessibility and older audience usability
Target WCAG 2.2 AA. Maintain existing Standard/Large/Extra large preference and persist locally when appropriate. Verify zoom, contrast and reflow, meaningful alt text, headings/landmarks, skip link, keyboard navigation and screen reader labels. Modal must trap focus, close with Escape and restore focus. No hover-only essential information. Error copy explains recovery. Use polite announcements for meaningful updates, not constant score chatter. Ensure color is never the sole indicator. Test with keyboard, automated axe and manual checks; automated testing alone is insufficient.

## 14. Performance, trust and resilience
Targets at 75th percentile when real-user measurements become available: LCP <=2.5s, INP <=200ms, CLS <=0.1. Use Lighthouse as a lab diagnostic, not a substitute for field measurement. Optimize licensed team/player images, reserve dimensions, lazy-load below fold, subset fonts, avoid new heavy libraries, and preserve SSR/caching strategy. Keep data sources and timestamps visible. Use last-known data plus clear stale label on refresh failures if supported. Avoid blank screens. Keep authentication, privacy, API keys and data routing unchanged; do not migrate schema or expose credentials. No intrusive ads or new tracking as part of this task. If ads are already present, reserve space and ensure they never resemble discussion actions.

## 15. Claude skills and tooling
Install only what the project needs, after inspecting source and licenses. Official Anthropic frontend-design is the primary design skill. The official webapp-testing skill is useful for browser testing. Repository: https://github.com/anthropics/skills . Anthropic guide: https://resources.anthropic.com/hubfs/The-Complete-Guide-to-Building-Skill-for-Claude.pdf . Frontend install command also documented at https://skill.tokentosea.com/en/skills/anthropic-frontend-design/ .

From the project root, use the skills CLI (review prompts and choose project scope / Claude Code):
```sh
npx skills add anthropics/skills --skill frontend-design
npx skills add anthropics/skills --skill webapp-testing
```
Check the repository directory and installed skill names before running; these commands are recommendations, not executed or verified in this environment. Restart or reload Claude Code and confirm skills are visible. If webapp-testing is unavailable, use existing Playwright tests. Do not install overlapping third-party design skills blindly. Playwright, axe-core and Motion are libraries/tools, not necessarily Claude skills. Only add dependencies after inspection and approval; use existing package manager and tooling.

### Project-specific persistent skill (optional)
Create `.claude/skills/fanpulse-ui-review/SKILL.md` with the following content:
```markdown
---
name: fanpulse-ui-review
description: Audit and implement FanPulse UI changes against its sports editorial design system, accessibility, responsiveness and motion requirements.
---
Read FanPulse-UI-UX-Redesign.md before modifying UI.
Inspect the actual rendered page at desktop and mobile widths.
Check typography, alignment, spacing, contrast, hierarchy, component consistency, interaction states, motion and all data states.
Prioritize fans aged 55+, clear stats and genuine conversation. Never fabricate content or break data contracts.
Reuse project tokens and shared components. Respect reduced motion and text resizing.
After changes, run regression tests and compare screenshots. Report unverified items explicitly.
```

## 16. Delivery plan and acceptance criteria
P0: baseline audit; fix accessibility, typography, alignment, navigation, layout and component tokens. P1: redesign homepage, matchup, team and discussion surfaces; improve data presentation and empty states. P2: add restrained motion, visual polish and regression testing. Do not mix unapproved feature expansion with UI work.

Acceptance: no unintended horizontal overflow at 320–1440px; no clipped text at enlarged sizing; no critical/serious automated accessibility findings in tested flows (plus manual verification); all visible controls have keyboard access and relevant states; all existing routes and API contracts retained; source, timestamps and metrics accurate; reduced motion works; no invented comments or counts; baseline and final screenshots for representative routes; test sign-in, filters, selected team, stats tabs, navigation and error states; run repository lint, typecheck, tests and build. Report test failures rather than hiding them. Provide changed file list, dependency changes, remaining risks, and staging preview/PR link only if actually created.

## 17. Final execution instruction for Claude
Act as a senior product designer and frontend engineer specializing in sports editorial products and accessibility. Use the frontend-design skill and this specification. First inspect the real application, capture baseline screenshots and prepare a route-by-route audit plus token proposal. Then implement improvements systematically on a feature branch using existing architecture. Do not simply recolor cards. Fix fundamentals first and apply the same system throughout the site. Use motion only to reinforce interaction. Preserve data, features and privacy. Review results in the browser at desktop/mobile widths and with enlarged text and reduced motion. Deliver a working, tested redesign rather than a mockup. Do not merge or push to main. Flag any product decisions or dependencies requiring approval, any incomplete test coverage, and anything you could not verify.
