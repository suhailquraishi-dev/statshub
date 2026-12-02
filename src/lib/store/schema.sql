-- FanPulse schema (PostgreSQL 14+). Applied by `npm run db:migrate`.
-- Idempotent: safe to run on every deploy.

CREATE TABLE IF NOT EXISTS users (
  id            text PRIMARY KEY,
  email         text NOT NULL UNIQUE,
  display_name  text NOT NULL,
  role          text NOT NULL CHECK (role IN ('fan', 'editor')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  suspended     boolean NOT NULL DEFAULT false,
  external_id   text UNIQUE
);

CREATE TABLE IF NOT EXISTS discussions (
  id          text PRIMARY KEY,
  slug        text NOT NULL,
  game_id     text NOT NULL,
  question    text NOT NULL,
  context     text NOT NULL DEFAULT '',
  stat_codes  text[] NOT NULL DEFAULT '{}',
  period      text NOT NULL CHECK (period IN ('season', 'last5')),
  status      text NOT NULL CHECK (status IN ('pending', 'published', 'locked', 'archived')),
  featured    boolean NOT NULL DEFAULT false,
  source      text NOT NULL CHECK (source IN ('editor', 'signal')),
  signal_id   text UNIQUE,
  created_by  text NOT NULL REFERENCES users(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  poll_id     text NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS discussions_game_idx ON discussions (game_id, status);
CREATE UNIQUE INDEX IF NOT EXISTS discussions_question_uq ON discussions (game_id, lower(question));

CREATE TABLE IF NOT EXISTS poll_options (
  poll_id   text NOT NULL REFERENCES discussions(poll_id) ON DELETE CASCADE,
  option_id text NOT NULL,
  label     text NOT NULL,
  position  int  NOT NULL,
  PRIMARY KEY (poll_id, option_id)
);

-- One counted vote per account per poll (PRD F04) is enforced by the primary key.
CREATE TABLE IF NOT EXISTS votes (
  poll_id    text NOT NULL REFERENCES discussions(poll_id) ON DELETE CASCADE,
  user_id    text NOT NULL REFERENCES users(id),
  option_id  text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, user_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id            text PRIMARY KEY,
  discussion_id text NOT NULL REFERENCES discussions(id) ON DELETE CASCADE,
  parent_id     text REFERENCES comments(id),
  author_id     text NOT NULL REFERENCES users(id),
  body          text NOT NULL,
  evidence      jsonb,           -- immutable evidence snapshot (PRD §7)
  status        text NOT NULL CHECK (status IN ('visible', 'held', 'hidden', 'removed')),
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS comments_discussion_idx ON comments (discussion_id, created_at);

CREATE TABLE IF NOT EXISTS reactions (
  comment_id text NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  user_id    text NOT NULL REFERENCES users(id),
  type       text NOT NULL CHECK (type IN ('agree', 'good_point')),
  PRIMARY KEY (comment_id, user_id, type)
);

CREATE TABLE IF NOT EXISTS reports (
  id          text PRIMARY KEY,
  comment_id  text NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  reporter_id text NOT NULL REFERENCES users(id),
  reason      text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  status      text NOT NULL CHECK (status IN ('open', 'resolved'))
);
CREATE INDEX IF NOT EXISTS reports_open_idx ON reports (comment_id) WHERE status = 'open';

CREATE TABLE IF NOT EXISTS follows (
  user_id       text NOT NULL REFERENCES users(id),
  discussion_id text NOT NULL REFERENCES discussions(id) ON DELETE CASCADE,
  created_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, discussion_id)
);

CREATE TABLE IF NOT EXISTS audit_log (
  id        text PRIMARY KEY,
  actor_id  text NOT NULL,
  action    text NOT NULL,
  target_id text NOT NULL,
  note      text,
  at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_log_at_idx ON audit_log (at DESC);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS newsletter_signups (
  email      text PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Phase 2b ───────────────────────────────────────────────
-- Verdicts: discussions not tied to one game, with cited facts.
ALTER TABLE discussions ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'matchup';
ALTER TABLE discussions ALTER COLUMN game_id DROP NOT NULL;
ALTER TABLE discussions ADD COLUMN IF NOT EXISTS source_url text;
ALTER TABLE discussions ADD COLUMN IF NOT EXISTS facts jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE discussions ADD COLUMN IF NOT EXISTS team_ids text[] NOT NULL DEFAULT '{}';
ALTER TABLE discussions ADD COLUMN IF NOT EXISTS auto_locked boolean NOT NULL DEFAULT false;
-- Editor's short postgame answer to a matchup question: { text, by, at }.
ALTER TABLE discussions ADD COLUMN IF NOT EXISTS editor_verdict jsonb;
CREATE INDEX IF NOT EXISTS discussions_kind_idx ON discussions (kind, status);
CREATE UNIQUE INDEX IF NOT EXISTS discussions_verdict_question_uq ON discussions (lower(question)) WHERE game_id IS NULL;

-- "ES clarified": one pinned factual reply per discussion.
ALTER TABLE comments ADD COLUMN IF NOT EXISTS clarified boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS comments_one_clarified_uq ON comments (discussion_id) WHERE clarified;

-- Where a vote was cast (site or an embed on an ES article).
ALTER TABLE votes ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'site';

-- Newsletter poll aggregates. Counts only: no subscriber identities are stored.
CREATE TABLE IF NOT EXISTS external_poll_counts (
  poll_id          text NOT NULL REFERENCES discussions(poll_id) ON DELETE CASCADE,
  channel          text NOT NULL,
  channel_label    text NOT NULL,
  external_poll_id text NOT NULL,
  option_id        text NOT NULL,
  label            text NOT NULL,
  votes            int  NOT NULL CHECK (votes >= 0),
  synced_at        timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (poll_id, channel, option_id, label)
);

CREATE TABLE IF NOT EXISTS newsletter_poll_links (
  discussion_id    text NOT NULL REFERENCES discussions(id) ON DELETE CASCADE,
  external_poll_id text NOT NULL,
  channel_label    text NOT NULL,
  choice_map       jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (discussion_id, external_poll_id)
);

-- ── Phase 2c ───────────────────────────────────────────────
ALTER TABLE users ADD COLUMN IF NOT EXISTS favorite_team_id text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS digest_opt_in boolean NOT NULL DEFAULT false;

-- Sunday Six: one pick per user per game; picks lock at kickoff (enforced in the app).
CREATE TABLE IF NOT EXISTS pickem_picks (
  user_id    text NOT NULL REFERENCES users(id),
  game_id    text NOT NULL,
  week_key   text NOT NULL,
  team_id    text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, game_id)
);
CREATE INDEX IF NOT EXISTS pickem_picks_week_idx ON pickem_picks (week_key);

CREATE TABLE IF NOT EXISTS pickem_tiebreaks (
  user_id    text NOT NULL REFERENCES users(id),
  week_key   text NOT NULL,
  total      int  NOT NULL CHECK (total BETWEEN 0 AND 200),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_key)
);

CREATE TABLE IF NOT EXISTS leagues (
  id         text PRIMARY KEY,
  name       text NOT NULL,
  code       text NOT NULL UNIQUE,
  owner_id   text NOT NULL REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS league_members (
  league_id text NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  user_id   text NOT NULL REFERENCES users(id),
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (league_id, user_id)
);

-- Daily Huddle: numbers are frozen when the puzzle is first created.
CREATE TABLE IF NOT EXISTS puzzles (
  date        text PRIMARY KEY,
  number      int  NOT NULL,
  rounds      jsonb NOT NULL,
  ingested_at timestamptz NOT NULL,
  regenerated int  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS puzzle_plays (
  user_id      text NOT NULL REFERENCES users(id),
  date         text NOT NULL,
  score        int  NOT NULL CHECK (score BETWEEN 0 AND 10),
  answers      jsonb NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, date)
);

CREATE TABLE IF NOT EXISTS report_cards (
  game_id    text NOT NULL,
  team_id    text NOT NULL,
  user_id    text NOT NULL REFERENCES users(id),
  offense    smallint NOT NULL CHECK (offense BETWEEN 0 AND 4),
  defense    smallint NOT NULL CHECK (defense BETWEEN 0 AND 4),
  coaching   smallint NOT NULL CHECK (coaching BETWEEN 0 AND 4),
  overall    smallint NOT NULL CHECK (overall BETWEEN 0 AND 4),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (game_id, team_id, user_id)
);

-- Emails waiting to be sent by an ESP adapter (digests, pick'em reminders).
CREATE TABLE IF NOT EXISTS email_outbox (
  id         text PRIMARY KEY,
  user_id    text NOT NULL REFERENCES users(id),
  kind       text NOT NULL,
  dedupe_key text NOT NULL UNIQUE,
  to_email   text NOT NULL,
  subject    text NOT NULL,
  html       text NOT NULL,
  text       text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at    timestamptz
);
