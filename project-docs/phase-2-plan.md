# ES FanPulse — Phase 2 plan

## Context

The MVP (`statshub`, branch `suhail/fanpulse-mvp`, commits `3b95145` and `f44182c`) covers PRD F01–F08. That means matchup stats with a period filter, polls, comments, evidence cards and editor tools, all on demo data with in-memory storage. Suhail asked for a full next-phase plan with five goals:
1. An impeccable UI.
2. More things for fans to do.
3. Improvements to what already exists.
4. More engaging features for this audience.
5. Embeds that people can engage with.

The plan rests on outside research about the audience and on EssentiallySports' own traffic data from the ES data MCP, pulled for 2026-11-30.

### What the research says about this audience
| Finding | Evidence | What it means for us |
|---|---|---|
| The NFL audience is old | Median age of NFL TV viewers is about 54 (Scarborough 2025) or 56.2 (S&P). 47% of viewers are 55+. Average prime-time broadcast viewer is 62.5. Half of casual fans are over 55. | Design for 55+ by default. That is not a niche here. |
| They are online and on phones | 90% of adults 50+ own a smartphone, 9 in 10 use social media, texting is their main channel (AARP 2026). Most say tech is not built for their age. | Mobile-first, plain, forgiving UI. Privacy has to be visible. |
| Live viewing dominates | Fans 60+ spend 60% of their sports time on live games (L.E.K. 2025). Only 13% of 55+ watch sports on social. Tablets skew older as a second screen. | A game-day companion is worth building. Use tablet layouts and "couch mode" large text. |
| Puzzles are a daily habit for 50+ | Puzzle and logic games are the top choice for gamers 50+ at 50% (AARP). Daily sports puzzles reach about 1M players a week (Immaculate Grid). NYT made sports Connections daily because it was popular. | An original daily NFL puzzle with streaks gives people a reason to come back every day. |
| They want real-time numbers, not jargon | 54% say real-time stats improve viewing. Only 21% care about win probability and 18% about predictive stats (YouGov). | Keep plain-English explanations. Make advanced metrics optional. |
| Comment quality depends on staff presence | Civility rises when journalists take part. 81% of commenters want reporters to clarify facts (Engaging News Project). Disrespect, not disagreement, drives conflict (Coral). | Staff replies, an "ES clarified" marker, respect-first guidelines. |
| Older fans feel ignored | 75% of fans 65+ say marketers don't focus on them (MediaPost 2025). Email reaches older fans well. | Email is a core channel, and the interface should signal "made for you". |
| Nostalgia matters | Boomers grew up with their heroes. 64% of fans 55–64 follow baseball (AARP/Statista). | Legends, "then vs now" and anniversary content. |
| Interactive modules hold attention (vendor claims) | Polls and quizzes add about 1–2.5 minutes of dwell time. HuffPost ES: 20% engagement. Marca: 77%. Not independently verified. | Embeds are worth doing. A/B test them on ES before believing the lift. |
| Accessibility standards | WCAG 2.2 sets a 24px minimum target at AA and 44px at AAA (2.5.5). NN/g says users should be able to enlarge text. | Keep the 44px floor and add a text-size control. |

### What ES's own data says (GA4, 2026-11-30)
- **Newsletters are the biggest owned traffic channel.** The NFL Huddle sent 86,952 pageviews. ES Daily 37k, CFB 24k, Golf 20k, Chiefs/Cowboys/Buckeye Huddles 4–5k each. The best distribution is inside newsletters (beehiiv has native polls).
- **Reddit sent 57,801 pageviews** and Google organic only 40,736. Share images built for Reddit debate are a real channel.
- **Top stories are controversies:** a postgame brawl (33k), Rodgers vs McCarthy (21k plus follow-ups), officiating, fines, kicker backlash, coach firings, a "fan base loyalty" ranker. Our audience comes to argue about verdicts, not just box scores.
- `/join/nfl` and `/join/cfb` sign-up pages appear in the top 25, so ES already has a registration flow to reuse instead of building new sign-in.
- CFB, golf and WNBA have meaningful audiences. Build with a sport-agnostic design and make CFB the second sport.

## Principles (every feature is checked against these)
1. Built for 55+ first: 18px text, a text-size control, 44px targets, high contrast, no hidden gestures, plain words, visible privacy.
2. Every number comes from the provider, with its source, period, sample size and freshness. No invented figures and no fake participation (CLAUDE.md, PRD §8).
3. One reason to come back each day (puzzle), each week (pick'em), and each news cycle (verdicts).
4. Meet people where they already are: newsletters, ES articles, Reddit and Facebook, then bring them back to FanPulse.
5. Never gambling. No odds and no betting language. The PRD lists this as a non-goal.
6. Original formats only. No clones of Immaculate Grid or Wordle, and no NFL marks without a licence.

---

## Workstream A — An impeccable UI

Fix what the MVP audit found:
- **One period control.** The matchup page currently repeats the "Full season / Last 5" toggle three times. Replace them with one sticky control bar under the game header ("Showing: Full season ▾"). Remove the extra `PeriodToggle` from `matchups/[gameId]/page.tsx` and render one sticky one in a new `components/client/StatsBar.tsx`.
- **Phone comparison rows.** Stack each metric on phones: label on top, then the two values with team abbreviations, then the bar. This replaces the three narrow columns in `ComparisonTable` (`components/client/Stats.tsx`). Keep the table semantics for screen readers.
- **Game header.** Show a countdown or kickoff time in big type and the record with home/away icons. Final games get a score banner and a "What changed since kickoff" strip that compares the pregame snapshot with now (uses the existing evidence snapshot logic).
- **Real brand assets.** Use ES wordmarks from the design-tools repo (read-only copy into `public/brand/`) and team logos supplied by the provider through `LeagueLogos`-style lookups. Fall back to the current `Crest` dots when there's no logo.
- **Icons.** Use the Lucide set from the ES design system everywhere, at 20px, as `components/Icon.tsx`. No emoji in the UI.

New UI capabilities for the audience:
- **Text-size control.** A/A+/A++ in the header, remembered per viewer. It scales `--fp-type-*` tokens through a `data-text` attribute on `<html>` and works alongside 200% browser zoom.
- **Couch mode.** Tablet and TV-friendly game-day layout: 1.4× type, one column, auto-refreshing stats, high contrast. Toggled from the game page.
- **Reading aids.** "Explain this stat" on every metric opens a 2-sentence plain explanation from `MetricDef.meaning` and links to a glossary page `/fanpulse/glossary`.
- **States.** Skeleton loaders (`.fp-skeleton`), friendly error states with one Retry, offline notice, and an empty state that names a first step. Every list gets all four.
- **Motion.** Only ES tokens (`--es-dur`, `--es-ease`), the number tick on vote results, and nothing at all under reduced motion.
- **Trust UI.** A "How we get these numbers" drawer (provider, refresh schedule, corrections policy) and visible privacy copy at every sign-in point.

Quality gates added to `scripts/visual-qa.mjs`:
- axe-core scan per page and theme, failing on serious or critical issues.
- A 200% zoom pass and a text-size A++ pass.
- A contrast check on computed colours.
- Tablet portrait at 820px added to the widths.
- Screenshot diffs against the last approved set in `qa-shots/baseline/`.

## Workstream B — Improve the current product

Foundations (needed before launch):
- **Database.** Swap the in-memory `src/lib/store/store.ts` for PostgreSQL through Drizzle. Each store function already maps to one table, so the signatures stay the same. Redis handles rate limits, poll counters and caching. Unique index on `(poll_id, user_id)`. Idempotency table.
- **Sign-in.** Reuse ES registration (`/join/nfl` SSO flow). Add a second `getUser` path in `src/lib/server/session.ts` behind the same `currentUser()` interface, and retire the prototype sign-in.
- **Real provider.** Implement `StatsProvider` (`src/lib/data/provider.ts`) for the licensed vendor, selected with `STATS_PROVIDER`. Add a validation and normalisation job, a corrections feed that drives the existing `evidenceState()` superseded flag, and turn off `isDemo`.
- **Jobs.** A scheduler for provider refresh, signal detection (`findSignals`), email digests and stale-data alerts.

Upgrades to existing features:
- **Polls.** Add a "Why?" follow-up after voting (one optional sentence that becomes a comment). Show how results changed over the week as a sparkline with numbers. Show results split by "fans of Team A / Team B" once a viewer picks a favourite team.
- **Comments.**
  - Staff replies with an "ES staff" badge.
  - An "ES clarified" marker editors can pin on a factual reply.
  - Respect-first guidelines shown above the composer.
  - "Most helpful" ranking that rewards evidence and respectful replies.
  - Edit for 5 minutes after posting.
  - Read-more collapse for long threads.
  - Comments arrive in batches ("3 new replies — show"), never with a jumpy live feed.
- **Evidence cards.** Add a share image (OG image route `app/api/og/evidence/[id]/route.tsx`) for Reddit and Facebook, and a "Copy card" button. Pick a stat from the comparison table directly ("Use this as evidence").
- **Follow and notifications (F09).** Email first: a daily or weekly digest of followed discussions and teams, sent through ES's beehiiv/ESP. On-site bell for replies. Push only later.
- **Favourite team.** A one-tap "My team" sets personal ordering on home, team-based poll splits and digest content.
- **Moderation.**
  - A severity-scored queue with keyboard shortcuts.
  - Bulk actions.
  - User history.
  - An appeal flow.
  - A lock-on-threshold rule for controversy threads, auto-locking when reports pass N in M minutes and paging an editor.
- **Editor tools.** A preview of how a question looks on matchup, article embed and newsletter. Schedule publish. One-click "Create verdict from article" (see C1).
- **Team hubs (PRD Phase 2).** `/fanpulse/nfl/teams/[team]` with season stats, form, open discussions, verdict history and the team's pick'em standings. Tie it to team newsletters (Chiefs, Cowboys Huddle).
- **CFB as the second sport.** Configure the provider and metrics per sport. ES's CFB newsletter sends 24k pageviews a day.

## Workstream C — New features (ranked by evidence and fit)

### C1. The Verdict *(highest priority — matches ES's top traffic)*
A fan jury on the week's controversies: officiating calls, fines, suspensions, coach decisions and feuds.
- An editor creates it from an ES article URL. Its shape: a neutral question, the facts (the rule text, the fine amount, the relevant stats as evidence cards), and 2–4 verdicts ("Fair fine / Too harsh / Too soft").
- After voting, the fan sees the verdict split, "what the rulebook says" and staff context, then can argue in comments.
- Weekly "Verdict Board" on home. Results get embedded back into the original ES article (D1) and the newsletter (D2).
- Guardrails: questions are about actions and rules, never people's character. Stricter moderation, auto-lock thresholds, and no family members or private individuals as subjects (the brawl story involved a player's wife).
- Files: `lib/store` (`verdict` as a discussion type with `facts[]` and `sourceArticleUrl`), `app/fanpulse/verdicts/`, editor form.

### C2. Sunday Six — free weekly pick'em
- Pick 6 editor-chosen games (straight-up winners plus one tiebreaker on total points). Picks lock at kickoff.
- Season standings, plus private leagues for family, church groups and friends, joined through an invite link or 6-digit code.
- No prizes at launch, which avoids sweepstakes rules. No odds or spreads (gambling non-goal).
- Email reminder Saturday 10am local, results Monday.
- "Explain my pick" lets a fan attach an evidence card to a pick, which becomes a comment.
- Why: prediction formats build weekly anticipation loops (YES Network, NBC). Family leagues fit how older fans watch.
- Files: `lib/pickem/*` (lock rules, scoring, tiebreak), `app/fanpulse/pickem/`, tables `pickem_weeks`, `picks`, `leagues`, `league_members`.

### C3. The Daily Huddle — an original daily NFL puzzle
- One puzzle a day, about 3 minutes, the same for everyone:
  - **"Higher or Lower"**: two verified stats, which is bigger? 5 rounds.
  - **"Who am I?"**: up to 4 stat-line clues reveal a player, current or legend.
  - **"Fill the gap"**: complete a team's season line.
- Streaks, a stats panel and a shareable emoji-free text result (e.g. "Daily Huddle #42 · 4/5 · 🔥 6-day streak" — keep the result text accessible). Big buttons, no timers by default, optional hints.
- Built only from provider data, so it carries no fabrication risk. Puzzles are generated by a job and approved by an editor a day ahead.
- Why: puzzle and logic games are the top choice for 50+ (AARP), and daily sports puzzles reach about 1M players a week.
- Files: `lib/puzzle/generate.ts`, `app/fanpulse/daily/`, tables `puzzles`, `puzzle_plays`, `streaks`.

### C4. Hot Seat Meter
- A fan confidence vote on each head coach from 1 to 5, re-voted weekly. It shows trend lines next to the team's record, point differential and stats over the coach's tenure.
- Triggered by ES's coach-firing traffic. Becomes part of team hubs.

### C5. Report Card — grade your team after every game
- A–F grade for offense, defense, coaching and overall, shown against the actual box score. Results as "Fans gave the offense a B-".
- One minute to complete, open from final whistle to Tuesday. Feeds the digest and team hubs.

### C6. Legends and Then vs Now *(depends on historical data licence)*
- Compare a current player with a legend using era-labelled stats that are never silently era-adjusted. Includes "This week in history" cards and anniversary discussions.
- Why: boomers grew up with their heroes, and nostalgia is a strong pull for this group.
- Files: `lib/data/history-provider.ts` (separate adapter), `app/fanpulse/legends/`.

### C7. Game-Day Companion *(PRD F11, Phase 3)*
- Couch-mode live page with the score, drive summary, live stats refreshed only when the provider supports it, momentum polls at quarter breaks ("Who wins from here?") and a halftime report card.
- Tablet-optimised. It never claims "live" unless the provider and pipeline are actually live (PRD §9).

### C8. Ask the Numbers *(PRD F10-adjacent, last)*
- A fan types a question ("Who has more rushing yards this season, X or Y?"). An LLM only converts it to an `EvidenceRequest`. The answer is a provider-backed evidence card via `createEvidenceSnapshot`, never generated text.
- If the question doesn't map to a supported metric, it says so.
- Cost-gated, cached, and uses the cheapest model that works.

## Workstream D — Embeds and distribution

### D1. Embeddable widgets for ES articles
- **Widgets:** poll/verdict, matchup comparison, evidence card, Sunday Six mini-card, Daily Huddle teaser and Hot Seat.
- **Format:** an isolated iframe at `/embed/[type]/[id]`. It is cookieless until the visitor interacts, carries no site chrome, and resizes itself with a `postMessage` height handshake.
- **Insertion:** a tiny loader script `public/embed.js` that reserves fixed space before the frame loads, to avoid layout shift. Plus an oEmbed endpoint `/api/oembed` so editors paste a FanPulse URL into WordPress and it becomes the widget.
- **Performance:** lazy-load below the fold (`loading="lazy"`) and render a lightweight preview until visible. This follows the web.dev embed guidance.
- **Engagement loop:** a reader votes inside the article, then sees results plus one data line, then gets a "See what the numbers say / argue it out" link to FanPulse. Results combine votes from every article that hosts the same poll.
- **Editor workflow:** an "Embed" button on every discussion that copies the shortcode. A WordPress block or shortcode is a later item that needs the ES CMS team.
- **Measurement:** A/B test on ES articles (with vs without embed), measuring time on page, scroll depth, click-through and 7-day return. Vendor dwell-time claims don't count until our own test confirms them.

### D2. Newsletter loop (the biggest channel)
- Each NFL Huddle issue carries one verdict or Sunday Six question as a beehiiv native poll. A webhook or CSV export syncs those votes into FanPulse results, labelled "Newsletter voters". The CTA "See the full split and the stats" brings readers back.
- Email can't run JavaScript, so add a static PNG evidence card or comparison image route (shared with the OG images in B) for newsletters.
- A weekly "FanPulse Week" section for team newsletters: your team's report card, hot-seat score and best fan argument (with permission, attributed by display name only).

### D3. Social and Reddit
- Every evidence card, verdict result and puzzle result has a share image and a clean URL with an OG preview. Reddit is ES's second-largest source, and Facebook skews older.
- No auto-posting to communities. Share actions are user-initiated only.

### D4. Inside FanPulse
- Matchup, team and article pages cross-link verdicts, pick'em and puzzles. The home page becomes a "Today" view: Daily Huddle, live verdicts, this week's Sunday Six status, followed threads.

## Workstream E — Measurement
- North Star stays Weekly Meaningfully Engaged Fans (PRD §12).
- Add events through `src/lib/analytics.ts`: `verdict_voted`, `pickem_submitted`, `league_joined`, `puzzle_completed`, `streak_extended`, `embed_viewed`, `embed_voted`, `embed_clickthrough`, `newsletter_poll_synced`, `text_size_changed`, `couch_mode_on`. Comment text is never logged.
- Feed GA4 into the ES data lake. Build a FanPulse view using the ES MCP sources: `newsletter_clicks` and `daily_top_pages` for FanPulse URLs.
- Targets to validate (hypotheses, not benchmarks):
  - Verdict vote rate of 15%+ on embedded articles.
  - Puzzle D7 return of 25%+.
  - 40% of pick'em players return for 4+ weeks.
  - Newsletter poll click-back of 5%+.

## Phasing (roughly 2-week sprints)
| Phase | Scope | Exit criteria |
|---|---|---|
| **2a. Polish + foundation** (weeks 1–3) | Workstream A in full. Postgres/Redis store, ES SSO, job runner, axe and zoom QA gates. | Zero serious axe issues. QA green at 375/768/820/1024/1440, light and dark, A++ and 200% zoom. Data persists. |
| **2b. Verdicts + embeds** (weeks 4–6) | C1 Verdict, D1 iframe widgets, oEmbed, OG and static images, D2 newsletter poll sync, staff replies and "ES clarified". | A verdict running in one ES article and one NFL Huddle issue, with results merged and the A/B test live. |
| **2c. Habit features** (weeks 7–10) | C3 Daily Huddle, C2 Sunday Six with private leagues, C5 Report Card, email digests, favourite team, team hubs. | Puzzle and pick'em live for one NFL week. Streaks and reminders working. Digest sent. |
| **2d. Depth** (weeks 11–14) | C4 Hot Seat, CFB as second sport, real provider cut-over (turn off `isDemo`), moderation upgrades. | Licensed data live, demo banner removed, indexing on for substantive pages. |
| **3. Later** | C6 Legends (history licence), C7 Game-Day Companion (live data), C8 Ask the Numbers. | Depends on data licences and cost review. |

## Risks and guardrails
- **Gambling adjacency:** pick'em and predictions show no odds, spreads or sportsbook links. Prizes need a legal review of sweepstakes rules first.
- **Toxic controversy threads:** verdict questions are about actions only. Stricter auto-hold, threshold auto-lock and staffed hours before C1 launches (PRD §11).
- **Fabrication:** puzzles, verdict facts and Ask the Numbers draw only from provider data or an editor-entered source with a URL. The LLM never supplies figures.
- **Licensing:** team logos and NFL marks, historical data, and puzzle names (keep them original).
- **Email consent:** newsletter opt-in stays separate (PRD §11). Digests are opt-in.
- **Performance:** embeds must not add layout shift to ES articles. Budget is under 30KB for the loader and under 100KB per frame on first paint.

## Critical files
- UI: `src/styles/tokens.css`, `src/styles/app.css`, `src/components/client/Stats.tsx`, `src/app/fanpulse/nfl/matchups/[gameId]/page.tsx`, `src/components/Shell.tsx`, new `components/client/StatsBar.tsx`, `TextSize.tsx`, `Icon.tsx`.
- Data and stats (reuse): `src/lib/data/provider.ts` (adapter), `src/lib/stats/compare.ts` (`compareTeams`, `explain`), `src/lib/stats/evidence.ts` (`createEvidenceSnapshot`, `evidenceState`), `src/lib/stats/signals.ts` (`findSignals` drives verdict and puzzle ideas), `src/lib/stats/ranking.ts`.
- Store: `src/lib/store/store.ts` and `types.ts`, moving from in-memory to Postgres with the same function signatures.
- New areas:
  - `src/lib/pickem/`, `src/lib/puzzle/`.
  - `src/app/fanpulse/{verdicts,pickem,daily,teams,glossary}/`.
  - `src/app/embed/[type]/[id]/`, `src/app/api/oembed/`, `src/app/api/og/`.
  - `public/embed.js`.
- QA: `scripts/visual-qa.mjs` (axe, zoom, text size, 820px, baselines). `tests/` gets new suites for pick'em locking and scoring, puzzle generation (numbers must match the provider), the embed resize protocol and verdict guardrails.

## Verification
- **Unit:** `npm test`.
  - Pick'em: lock at kickoff, scoring, tiebreak, league membership.
  - Puzzle: every number equals a provider value, one play per day, streak maths.
  - Verdict: source URL required, no subjects that are private individuals.
  - Embed: height message protocol, merged poll totals across hosts.
  - Store: Postgres parity with the current store tests (the existing 25 tests run against both store implementations).
- **E2E (Playwright, `npm run qa`):**
  - Vote on a verdict inside a test article page that hosts the iframe, then confirm the result appears on the FanPulse page.
  - Submit Sunday Six, join a league with a code.
  - Complete the Daily Huddle and see the streak.
  - Text size A++ and couch mode with no overflow.
  - Axe has zero serious issues, at all widths and both themes.
- **Embed performance:** test article with the loader in Lighthouse. CLS stays under 0.05 and the loader is under 30KB.
- **Newsletter:** send a beehiiv test issue with a poll, run the sync job, and check that FanPulse totals show "Newsletter voters".
- **Data:** after cut-over, spot-check 20 displayed figures against the vendor source (PRD §16 launch gate).

## Sources
- [AARP 2026 Tech Trends](https://www.aarp.org/pri/topics/technology/internet-media-devices/2026-technology-trends-older-adults/)
- [Scarborough/Spectrum Reach NFL fan profile](https://www.spectrumreach.com/sites/default/files/2026-06/nfl-fan-profile.pdf)
- [S&P NFL fans profiled](https://www.spglobal.com/market-intelligence/en/news-insights/research/nfl-football-fans-profiled)
- [S&P via TV Tech](https://www.tvtechnology.com/insights/analysis/s-and-p-analysis-three-quarters-of-americans-watch-live-sports)
- [L.E.K. 2025 sports survey](https://www.lek.com/insights/media-entertainment/how-sports-fandom-evolving-2025-insights-leks-annual-sports-survey)
- [AdWave sports streaming](https://adwave.com/resources/sports-fans-streaming-statistics)
- [NBCU Older Audiences & TV](https://together.nbcuni.com/wp-content/uploads/sites/3/2025/12/Older-Audiences-and-TV-June-2025.pdf)
- [Media Logic 2025 older adults](https://www.medialogic.com/wp-content/uploads/2025/06/36909-ML-2025-Older-Adults-Media-Preferences-5_28_25.pdf)
- [NN/g UX for seniors](https://www.nngroup.com/reports/senior-citizens-on-the-web/)
- [NN/g seniors improvements](https://www.nngroup.com/articles/usability-seniors-improvements/)
- [WCAG 2.2 target size minimum](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum)
- [WCAG target size enhanced](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced)
- [AARP 50+ gamers](https://www.aarp.org/personal-technology/50-plus-gamers/)
- [Immaculate Grid (PhillyVoice)](https://www.phillyvoice.com/immaculate-grid-tv-game-show-trivia-sports-reference-baseball-brady/)
- [NYT Connections sports](https://en.wikipedia.org/wiki/The_New_York_Times_Connections)
- [YouGov stats appetite](https://yougov.com/en-us/articles/52450-reality-checks-talkshow-rick-wolf-sports-stats)
- [Nieman: who comments](https://www.niemanlab.org/2016/03/who-is-posting-comments-on-news-stories-and-why-do-they-do-it/)
- [journalism.co.uk: journalists in comments](https://www.journalism.co.uk/what-happens-when-journalists-interact-with-comments/)
- [Coral Project](https://coralproject.net/?p=410)
- [MediaPost: older fans overlooked](https://www.mediapost.com/publications/article/406546/the-elephant-in-the-room-widening-gap-between-old.html)
- [AARP baseball and nostalgia](https://www.aarp.org/home-living/learning-to-love-baseball/)
- [EX.CO HuffPost case](https://ex.co/case-studies/ex-co-platform-huffpost-spain/)
- [CJR on quizzes](https://www.cjr.org/?p=69220)
- [YES Network Pick-N-Play](https://www.sportsvideo.org/2022/06/02/yes-network-looks-to-deepen-fan-engagement-with-pick-n-play-live-single-screen-watch-and-play-experience/)
- [FOX Super 6 rules](https://www.foxsports.com/2025-nfl-super-6-challenge-official-rules)
- [beehiiv polls](https://www.beehiiv.com/support/article/13063183261335-how-to-use-beehiiv-polls)
- [web.dev embed best practices](https://web.dev/articles/embed-best-practices)
- [Think with Google second screen](https://thinkwithgoogle.com/consumer-insights/sports-fans-and-the-second-screen)
- [eMarketer split-screen](https://www.emarketer.com/content/highlight-heavy-split-screen-behavior-reshapes-consumers-engagement-with-live-sports)
- ES data: ES_MCP `daily_traffic_by_source` and `daily_top_pages` for 2026-11-30.
