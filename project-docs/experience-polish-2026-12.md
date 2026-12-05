# FanPulse experience polish: audit and changes (5 Dec 2026)

Brief: "FanPulse — Final Experience Polish, Microcopy, Trust, Icons, Motion & User Journey Audit".
Branch `suhail/experience-polish` (the brief asks for a branch, not main). First pass: P0 journeys, P1 copy and trust,
the parts of P2/P3 that were missing. Later passes are listed under "Not done".

Status words: **Fixed**, **Verified working** (checked, no change needed), **Not applicable**, **Blocked**, **Not tested**.

## 1. Issue register (brief §3)

| Issue | Finding (live site, 5 Dec) | Status |
|---|---|---|
| Two navigation structures | All 12 main routes fetched from production: each has exactly one `aria-label="Main"` nav (Home, Discussions, Matchups, My team, Play, More) and no old labels. Responses are `no-store` with `x-vercel-cache: MISS`, so the old nav came from a stale copy outside the site. One shared `SiteNav` renders every header. | Verified working |
| Daily Huddle #35 on home, #34 on the challenge | Home, Play and `/fanpulse/daily` all show #35 live. All three call `getPuzzle(etDate())` (US Eastern date) on `force-dynamic` pages. The mismatch was a stale copy or a read across midnight ET. | Verified working |
| Sunday Six "0 of 6 picked" with a locked game | Progress counted every game. Now counts open games only and says how many closed: "0 of 5 open games picked · 1 already closed at kickoff" (checked on real data). Save message counts open games too. Home Play card uses the same open-game count. | Fixed |
| "6-letter code" with digits | Codes are six characters from letters and digits (`CODE_ALPHABET`). Copy now "six-character code"; the join field has a hint "Six characters, letters and numbers, for example K7M2QX." | Fixed |
| My team → general team directory | Before a team is chosen, "My team" still opens the teams page, but that page now opens with "Follow your favorite NFL team" (why, what is saved, and that opening a team page does not follow it) and a "Choose your team" button; "My team" is the highlighted nav item there. Once chosen, the link goes to the team's page and the teams page says "Following the …" with "View my team" and a change button. | Fixed |
| Empty discussions page | Production now has a question per game (auto questions, pushed earlier today). Empty state reworded and now links to this week's matchups. Page intro no longer says questions come only from editors. | Fixed |
| Branding | "ES FanPulse" (titles, oEmbed, share, embeds, digest) and "Fan Pulse" (lockups) are now "FanPulse". | Fixed |

## 2. Microcopy replacements

| Where | Before | After |
|---|---|---|
| Featured card, no comments | Start the conversation (text link) | Write the first comment (secondary button, discussion icon) |
| Featured card / globe | Compare teams | View team comparison (compare icon) |
| Discussion cards | Start the conversation | Write the first comment |
| Play card, Huddle | Daily Huddle #35 / Five rounds of higher or lower. / Play | Daily Huddle #35: test your football knowledge / Pick the team with the higher number, five times. No timer. / Play today's challenge (View today's results once played) |
| Play card, Sunday Six | Make picks / See pick standings | Make my predictions / View my picks / View weekly results (no open games) |
| Play card, verdicts | See verdicts | View fan verdicts |
| Play card, my team | Team page | View my team |
| Picks page | Save picks / Sign in to save picks / Saving… | Save my picks / Sign in to save my picks / Saving your picks… |
| Picks page | Locked | Picks closed at kickoff (with lock icon) |
| Picks page | Won | Winner |
| Picks page | Compare matchup | View team comparison |
| Picks save | Saved. You've picked N of M games… | Your picks are saved: N of M open games. You can change a pick until its game kicks off. |
| Picks error | Your picks didn't save. Try again. | We couldn't save your picks. Your selections are still here. Try again. |
| Leagues | Create league / Join league | Same, with "Creating league…" / "Joining league…" while busy; copy button shows a check and "Invite copied" (announced) |
| Comments, signed out | Have a take? / Sign in to comment | Have a take? Sign in to join the discussion. Other fans see your display name, never your email. (primary button with sign-in icon) |
| Comment posted | (no message) | Your comment has been posted. (inline, with check icon) |
| Comment held | Comment submitted. It will appear after review. | Thanks. Your comment will appear after a moderator reviews it. |
| Comment error | Your comment didn't post. Try again. | We couldn't post your comment. Your text has been kept, so you can try again. |
| Comment busy | Posting… | Posting your comment… / Posting your reply… |
| No comments | Add a stat to back up your take. | Be the first to share your thoughts on this matchup. You can add a stat to back up your take. |
| Stat help | What's this? | About this stat |
| Matchup / discussion | All stats | Show all stats |
| Standings card | All divisions | View all division standings |
| Discussions page | All verdicts | View all fan verdicts |
| Sign-in dialog | Continue | Sign in and continue |
| League sign-in | Sign in to start/join a league. | …and play with friends and family. |
| Picks sign-in | Sign in to save your picks… | Sign in to save your predictions and see them again later… |
| Team picker | Pick your team / Clear my team | Choose team (header), Choose your favorite team (dialog, with why), Stop following; a screen-reader status says "You're now following the …" |
| Text size group | Text size | Adjust text size |
| Footer | Your data | Privacy and your data |
| Footer | — | About line: "FanPulse is a football fan experience from EssentiallySports, where you can compare teams, explore statistics and share your opinions." |

## 3. CTA hierarchy

- Primary: solid action blue (`fp-btn--primary`): the vote, Post comment, Save my picks, Choose your team, Sign in to comment. One per section.
- Secondary: brand-tinted outline (`fp-btn--secondary`, new): Join discussion / Write the first comment and View team comparison on the featured card.
- Default (outlined neutral): Play-card actions, league actions.
- Tertiary: blue text + ES chevron (`fp-link-chev`): "View all …" links. The chevron moves 3px toward its destination on hover and focus.
- Icon-only: unchanged (close, previous/next in the ticker), each with an accessible name.

## 4. Icons

Already one system: Lucide through `components/icons.ts` and `<Icon>`; no other library, no hand-drawn SVGs (QA enforces it).
Added `copy` (Copy) and `error` (CircleAlert). The brief's table differs in places (Scale for verdicts, ClipboardList for
Sunday Six); the registry keeps Gavel and Target since one meaning already has one icon site-wide. Lucide's
`Football` is a soccer ball, so games keep `FootballHelmet`.

## 5. Motion

Tokens in `src/styles/polish.css`: press 100ms, icon 140ms, hover 160ms, menu 170ms, select 180ms, dialog 220ms,
reveal 320ms; enter `cubic-bezier(.2,.8,.2,1)`, exit `cubic-bezier(.4,0,1,1)`. Added: chevron nudge, 1px press,
4px drop on the More menu, fade-up on confirmations, selected-state transitions on vote and pick options. Existing:
dialog fade, bar growth once, comment fade-in. All off under `prefers-reduced-motion`.
Ticker: keeps manual chevrons, Pause, hover/focus pause and reduced-motion fallback (unchanged).
Globe: no longer moves on its own (Pause removed at Suhail's request); every callout is a normal link, and the same
stories are reachable as cards beside it.

## 6. Journeys checked

- A, discussion: home card → discussion → signed out sees why sign-in is needed before writing → dialog (contextual
  reason, email never shown) → back on the same thread → post → inline confirmation. Covered by `npm run qa` flow.
- C/D, favorite team: Choose your team → dialog (why) → choose → button shows the team, status announced → teams page
  and nav follow the choice; stored on the device only.
- F, Sunday Six: late entry (1 game closed) shows honest progress; failure keeps selections; sign-in is an in-page
  dialog, so picks survive it.
- G, leagues: code format explained; busy labels; copy shows a check.

## 7. Tests run

- `npm run typecheck`, `npm test`: 111 passed, 1 skipped.
- `npm run build`, demo QA (`npm run qa`, every route at 320/390/768/1024/1440/1920, Large and Extra large text,
  axe at 390 and 1440, end-to-end flow): **No issues found** (one 1024px header wrap found and fixed first).
- Real-data QA on home, teams, picks, discussions, play: **0 issues**.

## 8. Not done (later passes), blocked, not tested

- Not tested: Safari and Firefox, real touch devices, slow-network throttling, Lighthouse/performance, 200% browser zoom
  (the old QA port is still pending), `npm run test:pg` (no Postgres on this machine).
- Blocked: real sign-in. Sign-in is still the prototype (no email sent; the dialog says so). Production SSO needs ES
  identity (`IDENTITY_PROVIDER=jwt`) and its login URL.
- Not done: Playwright tests for every journey listed in brief §32 (only the existing QA flow runs); comment drafts are
  kept in memory, not across a reload; Daily Huddle "Continue challenge" state needs per-round progress stored;
  breadcrumbs; "last successful update" vs "last check" split in `Freshness` (the provider exposes one time);
  "About these stats" disclosure on matchup pages; skeleton review; live-score change highlight.
