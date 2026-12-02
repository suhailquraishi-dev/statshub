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
