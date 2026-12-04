# FanPulse visual refinement spec (5 Dec 2026)

Condensed from Suhail's brief "FanPulse — Advanced Visual Design Refinement". Two agents work from this file.
The two reference images the brief mentions were not supplied; work from the written direction below.

## Direction

A premium sports editorial and community site for US fans aged 55+. Less "SaaS dashboard", more "sports
publication with an active fan community". Fewer, stronger visual elements; composition, typography and
hierarchy over decoration. Not louder. Light mode. Top navigation only, never a left sidebar.

## Fixed decisions (do not reopen)

- Navigation labels and order: Home · Discussions · Matchups · My team · Play, then More. Right side: Text
  size, team picker, Sign in. Header 64–72px tall, white, one hairline bottom border, no shadow, no icons
  beside desktop labels, same height on every page.
- The scores ticker keeps moving (Suhail asked for it on 4 Dec). Keep Pause and reduced-motion behaviour.
- FanPulse does not duplicate ES NFL Games: no full schedule on home, no play-by-play, no box scores, no
  betting. Keep the links out to EssentiallySports.
- Fonts: keep the fonts already loaded (`--es-font-display`, `--es-font-ui`). Do not add font files or
  packages. Display face only for hero and major editorial headings; UI face everywhere else.
- No new images. The only photo is `public/brand/masthead-players.webp` (licence not yet confirmed); it may
  be reused in the home hero and nowhere else. Everything must look right without it.
- No new npm dependencies. Icons only through `<Icon>`. Team logos only through `TeamLogo`/`Crest`.
- Never invent users, avatars, votes, comments, counts, quotes or stats. Empty states stay honest.
- Keep: "No prizes, no betting", data source line, demo banner, privacy lines, 44px touch targets, visible
  focus, reduced motion, the three text sizes, away team left / home team right.
- UX copy follows `UX-COPY-GUIDELINES.md`: plain American English, no marketing phrases.

## Tokens (map onto existing `--es-*` / `--fp-*` tokens in `src/styles/tokens.css`)

| Role | Target |
|---|---|
| Deep navy (hero, strongest surface) | #112B50 |
| Primary blue (primary button, links) | #1746A2 — only if AA contrast holds; else keep current brand blue |
| Accent blue | #4078DB |
| Ice blue (soft fill, selected) | #EAF0F9 |
| Page canvas | #F4F5F7 |
| Surface | #FFFFFF |
| Text | #182230 |
| Secondary text | #536174 |
| Borders | #DDE3EB |
| Success / Error | #18794E / #B42318 |

Rough use: mostly neutral canvas and white, navy for the hero and a few anchors, blue for actions only.
Not every heading or icon is blue. Team colour only as a restrained accent.

Radii: cards 12px, buttons and inputs 8px, hero 16–20px. Card padding 16–24px. Section spacing 32–48px.
Grid gap 24px. Content max width 1360–1440px; gutters 32 / 24 / 16px (desktop / tablet / phone).
Shadows only on dropdowns, dialogs and menus.

Type scale (desktop): hero headline 44–56px; major editorial heading 32–40; page heading 30–36; section
heading 22–24; component heading 18–20; body 16–18; supporting 14–15; buttons 15–16; large stats 28–40.
Tabular numerals for scores, records, percentages, stats. Much less uppercase; less bold overall.

Motion: 150–250ms on buttons, tabs, dropdowns, vote results, accordions. No hover scaling, floating,
bouncing, parallax or scroll animation.

## Home page (agent A)

Order: header → ticker → featured hero → discussions feed → your team → matchups still to play → Play →
standings/leaders (supporting).

- Header on home shows the same Fan Pulse lockup as other pages (the big masthead block goes away; its
  player art moves into the hero, its team-logo cluster may stay as a slim link row or go).
- Hero, 300–360px tall on desktop, deep navy, 16–20px radius, one primary action, three variants in one
  reusable component:
  A. Featured debate: kicker, question as headline, real vote/comment counts when there are any, the vote
     itself or one "Join discussion" action; player art layered at the right (hidden on phones).
  B. Matchup intelligence: two teams, one or two real comparison numbers, "Compare teams".
  C. Community question: typography only, with vote options. Works with no photo.
  Text never sits on a busy part of the image. AA contrast on navy.
- Discussions as an editorial feed: open rows with hairline dividers, not rounded cards. Stronger headline,
  quieter metadata, team logos, real counts, relative time, one clear "Join discussion".
- Matchup rows: compact, logos, names, kickoff, whether a discussion is open, one action.
- Supporting column is content, not navigation; compact; no repeats of the main column.

## Inner pages (agent B)

Same system on: discussions index and thread, matchup page, team directory and team page, standings,
Daily Huddle, Sunday Six, Fan verdicts (list and detail), Play, Matchups, sign-in, account, glossary,
privacy, error/empty/loading states, dialogs, dropdowns.

- Reduce boxiness: drop nested cards, needless borders, pills, badges, coloured icon tiles, extra
  subtitles. Use type, alignment, whitespace and hairlines.
- Matchup comparisons: balanced two-team layout, clear numeric hierarchy, labels with units, "lower is
  better" stated, no red/green on every difference, no decorative charts.
- Team page: compact header (logo, name, record, favourite action, thin team-colour accent), community
  content first.
- Activities read as grown-up sports features: clear question type, obvious selected/locked/done states,
  no confetti or childish art.
- Every control: default, hover, focus-visible, pressed, selected, disabled, loading, success, error. No
  layout shift between states. Selected never signalled by colour alone.

## Checks before handing back

`npm run typecheck`, `npm test`, `npm run build`, then the visual QA on demo data (see CLAUDE.md) with no
issues, plus screenshots looked at by eye at 390 and 1440. Report what was not checked.
