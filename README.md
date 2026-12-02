# ES FanPulse (statshub)

NFL stats and evidence-based fan discussion. MVP prototype of the *ES FanPulse* PRD (Nov 2026).

> **Demo data.** Teams, players and numbers are fictional until a licensed stats provider is chosen (PRD §18).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000 → /fanpulse  (in-memory demo store)
```

Sign in with any email to vote and comment. An `@essentiallysports.com` email gets **Editor tools**.

### With a real database (data survives restarts)

```bash
cp .env.example .env.local          # set DATABASE_URL=postgres://...
npm run db:migrate                  # optional: tables are also created on first use
npm run dev
npm run jobs                        # background jobs (signal drafts, freshness checks, cleanup)
```

Optional `REDIS_URL` shares rate limits across servers. `IDENTITY_PROVIDER=jwt` plus the `ES_SSO_*`
values switches sign-in to EssentiallySports accounts (see `.env.example`).

## What's built (PRD §6)

| ID | Feature | Where |
| --- | --- | --- |
| F01 | Verified stats with period, units, sample, source, freshness and stale warning | `components/client/Stats.tsx`, `components/Shell.tsx` (`Freshness`) |
| F02 | Full season / last 5 filter; tables and plain-English explanation change together | `lib/stats/compare.ts` (`explain`), `PeriodProvider` |
| F03 | Discussions tied to a matchup and stat context; stable `/{id}-{slug}` URLs | `app/fanpulse/nfl/discussions/[param]` |
| F04 | Polls: one counted vote per account, re-vote changes the choice not the total | `lib/store/store.ts` (`vote`) |
| F05 | Comments, replies, reactions, sort, report, moderation, auto-hold screen, rate limit | `components/client/Conversation.tsx` |
| F06 | Immutable evidence snapshots, incompatible comparisons refused, corrections flagged | `lib/stats/evidence.ts` |
| F07 | Read anonymously; sign in to take part | `components/client/AuthProvider.tsx` |
| F08 | Editor tools: create, approve, feature, close, archive; moderation queue; audit log; stat-signal drafts | `app/fanpulse/editor` |
| F09 | Follow a discussion (opt-in; notifications not built yet) | `FollowButton` |

Also: discovery ranking with the PRD §8 weights (`lib/stats/ranking.ts`), analytics events (PRD §12) pushed
to `dataLayer` without comment text (`lib/analytics.ts`), reserved ad slots, newsletter opt-in shown after
engagement and kept separate from sign-up, JSON-LD, canonical URLs, noindex for thin pages and demo data.

Not built yet: AI summaries (F10), live game feed (F11), team and player hubs, notifications,
the licensed provider adapter, live ES SSO credentials, CMS embeds (see the Phase 2 plan).

## API (PRD §10)

`GET /api/v1/matchups`, `GET /api/v1/matchups/:id/stats?period=`, `GET /api/v1/matchups/:id/discussions`,
`GET /api/v1/discussions/:id?sort=`, `POST /api/v1/discussions/:id/comments` (accepts `Idempotency-Key`),
`POST /api/v1/comments/:id/evidence`, `POST /api/v1/comments/:id/reactions`, `POST /api/v1/polls/:id/vote`,
`POST /api/v1/reports`, `POST /api/v1/follows`, `POST /api/v1/evidence/preview`, `POST /api/v1/newsletter`,
`/api/v1/auth/{signin,signout,me}`, `/api/v1/editor/...`.

## Phase 2a (polish + foundation)

- One sticky "Full season / Last 5 games" control per matchup page; stacked stat rows on phones.
- Text size control (A / A+ / A++) that scales every font; couch mode for tablets and TVs.
- "What's this?" on every stat, plus a glossary at `/fanpulse/glossary`; "How we get these numbers" drawer.
- Loading skeletons, error state with Try again, offline notice; ES mark and Lucide icons.
- PostgreSQL store, optional Redis rate limits, ES SSO-ready sign-in, background job runner.
- QA gates: axe (WCAG 2.2 AA), 820px tablet, A++ text, 200% zoom, couch mode, baseline diffs.

## Phase 2b (verdicts, embeds, newsletter loop)

- **Fan verdicts** (`/fanpulse/verdicts`): editors open a verdict on a controversy with the ES article and
  sourced facts; guardrails refuse private-life questions; threads pause themselves after a burst of reports.
- **"ES clarified"** staff replies pinned first; a respect-first guideline above the comment box.
- **Embeds** for ES articles: `<script async src="…/embed.js"></script><div class="fanpulse-embed" data-src="…/embed/poll/ID"></div>`
  (or `/embed/compare/GAME`). Readers vote in place (one vote per account; sign-in opens in a popup).
  `/api/oembed?url=…` returns the widget for CMS link pasting.
- **Share images** at `/api/og/discussion/ID` and `/api/og/evidence/COMMENT` (`?w=600` for newsletters);
  Copy/Facebook/Reddit/X/Email share buttons.
- **Newsletter poll results**: editors import a beehiiv poll (JSON or CSV); results show as
  "Newsletter readers (…)" next to, never merged with, FanPulse votes.

## Phase 2c (habit features)

- **Daily Huddle** (`/fanpulse/daily`): an original daily "higher or lower?" stat puzzle with streaks.
- **Sunday Six** (`/fanpulse/picks`): free weekly pick'em with private family/friends leagues (6-letter codes).
  No odds, no prizes.
- **Report Card**: grade your team A–F after each game (final matchup pages and team pages).
- **Team pages** (`/fanpulse/nfl/teams/ID`), **favourite team**, a home **Today** view, and an
  **account page** with an opt-in **weekly email** (digest + pick'em reminder, queued in an outbox).

Plan for the rest of Phase 2: `project-docs/phase-2-plan.md`.

## Checks

```bash
npm run typecheck
npm test            # memory store
npm run test:pg     # same tests against a throwaway Postgres
npm run build && FANPULSE_QA_ROUTES=1 npx next start -p 3100
BASE=http://localhost:3100 OUT=qa-shots npm run qa
```

## Design

Tokens come from the ES design system (`essentiallysports-design-tools`, used read-only), adapted for a
55+ audience: 18px reading text, 44px+ targets, WCAG AA contrast in light and dark. See `src/styles/tokens.css`.
