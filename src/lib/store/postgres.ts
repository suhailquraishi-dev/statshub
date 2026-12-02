import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import type { Repo } from "./repo";
import type { AuditEntry, Comment, Discussion, DiscussionStatus, ReactionType, Report, User } from "./types";
import { seedDiscussions, STAFF_USER } from "./seed";

/**
 * PostgreSQL backend (DATABASE_URL). Plain parameterised SQL, no ORM, so every
 * query is easy to audit. Schema: schema.sql, applied by migrate().
 */

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));

const DISCUSSION_SELECT = `
  SELECT d.*, COALESCE(
    (SELECT json_agg(json_build_object('id', o.option_id, 'label', o.label) ORDER BY o.position)
       FROM poll_options o WHERE o.poll_id = d.poll_id), '[]'::json) AS options
  FROM discussions d`;

/* eslint-disable @typescript-eslint/no-explicit-any */
function toUser(r: any): User {
  return {
    id: r.id, email: r.email, displayName: r.display_name, role: r.role, createdAt: iso(r.created_at),
    suspended: r.suspended, ...(r.external_id ? { externalId: r.external_id } : {}),
  };
}

function toDiscussion(r: any): Discussion {
  return {
    id: r.id, slug: r.slug, gameId: r.game_id, question: r.question, context: r.context, statCodes: r.stat_codes ?? [],
    period: r.period, status: r.status, featured: r.featured, source: r.source,
    ...(r.signal_id ? { signalId: r.signal_id } : {}),
    createdBy: r.created_by, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
    poll: { id: r.poll_id, discussionId: r.id, options: r.options ?? [] },
  };
}

function toComment(r: any): Comment {
  return {
    id: r.id, discussionId: r.discussion_id, parentId: r.parent_id, authorId: r.author_id, body: r.body,
    ...(r.evidence ? { evidence: r.evidence } : {}), status: r.status, createdAt: iso(r.created_at),
  };
}

function toReport(r: any): Report {
  return { id: r.id, commentId: r.comment_id, reporterId: r.reporter_id, reason: r.reason, createdAt: iso(r.created_at), status: r.status };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function insertDiscussionTx(c: PoolClient, d: Discussion, onConflictIgnore = false) {
  const res = await c.query(
    `INSERT INTO discussions (id, slug, game_id, question, context, stat_codes, period, status, featured, source, signal_id, created_by, created_at, updated_at, poll_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) ${onConflictIgnore ? "ON CONFLICT DO NOTHING" : ""}`,
    [d.id, d.slug, d.gameId, d.question, d.context, d.statCodes, d.period, d.status, d.featured, d.source, d.signalId ?? null, d.createdBy, d.createdAt, d.updatedAt, d.poll.id],
  );
  if (res.rowCount === 0) return;
  for (const [i, o] of d.poll.options.entries()) {
    await c.query(`INSERT INTO poll_options (poll_id, option_id, label, position) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING`, [d.poll.id, o.id, o.label, i]);
  }
}

export function schemaSql(): string {
  return readFileSync(path.join(process.cwd(), "src/lib/store/schema.sql"), "utf8");
}

/** Create tables and seed the staff account and starter questions (idempotent). */
export async function migrate(pool: Pool): Promise<void> {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(424242)");
    await c.query(schemaSql());
    await c.query(
      `INSERT INTO users (id, email, display_name, role, created_at, suspended) VALUES ($1,$2,$3,$4,$5,false) ON CONFLICT DO NOTHING`,
      [STAFF_USER.id, STAFF_USER.email, STAFF_USER.displayName, STAFF_USER.role, STAFF_USER.createdAt],
    );
    for (const d of seedDiscussions(STAFF_USER.id)) await insertDiscussionTx(c, d, true);
    await c.query("COMMIT");
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

const pools = new Map<string, Pool>();

export function postgresRepo(url: string): Repo {
  let pool = pools.get(url);
  if (!pool) {
    pool = new Pool({ connectionString: url, max: Number(process.env.PG_POOL_MAX ?? 10) });
    pools.set(url, pool);
  }
  const p = pool;
  let ready: Promise<void> | null = process.env.FANPULSE_AUTO_MIGRATE === "0" ? Promise.resolve() : null;
  const q = async (text: string, params: unknown[] = []) => {
    if (!ready) ready = migrate(p);
    await ready;
    return p.query(text, params);
  };

  return {
    kind: "postgres",

    async userById(id) { const r = await q(`SELECT * FROM users WHERE id=$1`, [id]); return r.rows[0] ? toUser(r.rows[0]) : null; },
    async userByEmail(email) { const r = await q(`SELECT * FROM users WHERE email=$1`, [email]); return r.rows[0] ? toUser(r.rows[0]) : null; },
    async userByExternalId(x) { const r = await q(`SELECT * FROM users WHERE external_id=$1`, [x]); return r.rows[0] ? toUser(r.rows[0]) : null; },
    async insertUser(u) {
      // A racing sign-in with the same email returns the existing row.
      const r = await q(
        `INSERT INTO users (id, email, display_name, role, created_at, suspended, external_id) VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING *`,
        [u.id, u.email, u.displayName, u.role, u.createdAt, u.suspended, u.externalId ?? null],
      );
      return toUser(r.rows[0]);
    },
    async setSuspended(id, s) { await q(`UPDATE users SET suspended=$2 WHERE id=$1`, [id, s]); },

    async listDiscussions(statuses: DiscussionStatus[], gameId?: string) {
      const r = gameId
        ? await q(`${DISCUSSION_SELECT} WHERE d.status = ANY($1) AND d.game_id = $2`, [statuses, gameId])
        : await q(`${DISCUSSION_SELECT} WHERE d.status = ANY($1)`, [statuses]);
      return r.rows.map(toDiscussion);
    },
    async discussionById(id) { const r = await q(`${DISCUSSION_SELECT} WHERE d.id=$1`, [id]); return r.rows[0] ? toDiscussion(r.rows[0]) : null; },
    async discussionByQuestion(gameId, ql) {
      const r = await q(`${DISCUSSION_SELECT} WHERE d.game_id=$1 AND lower(d.question)=$2`, [gameId, ql]);
      return r.rows[0] ? toDiscussion(r.rows[0]) : null;
    },
    async discussionBySignal(sig) { const r = await q(`${DISCUSSION_SELECT} WHERE d.signal_id=$1`, [sig]); return r.rows[0] ? toDiscussion(r.rows[0]) : null; },
    async insertDiscussion(d) {
      if (!ready) ready = migrate(p);
      await ready;
      const c = await p.connect();
      try {
        await c.query("BEGIN");
        await insertDiscussionTx(c, d);
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    },
    async updateDiscussion(id, patch) {
      const sets: string[] = [];
      const vals: unknown[] = [id];
      if (patch.status !== undefined) { vals.push(patch.status); sets.push(`status=$${vals.length}`); }
      if (patch.featured !== undefined) { vals.push(patch.featured); sets.push(`featured=$${vals.length}`); }
      if (patch.updatedAt !== undefined) { vals.push(patch.updatedAt); sets.push(`updated_at=$${vals.length}`); }
      if (sets.length) await q(`UPDATE discussions SET ${sets.join(", ")} WHERE id=$1`, vals);
    },
    async unfeatureGame(gameId) { await q(`UPDATE discussions SET featured=false WHERE game_id=$1 AND featured`, [gameId]); },

    async upsertVote(pollId, userId, optionId) {
      // xmax = 0 only for a freshly inserted row: tells a new vote from a changed one.
      const r = await q(
        `INSERT INTO votes (poll_id, user_id, option_id) VALUES ($1,$2,$3)
         ON CONFLICT (poll_id, user_id) DO UPDATE SET option_id = EXCLUDED.option_id, updated_at = now()
         RETURNING (xmax = 0) AS created`,
        [pollId, userId, optionId],
      );
      return { created: !!r.rows[0]?.created };
    },
    async voteCounts(pollId) {
      const r = await q(
        `SELECT v.option_id, count(*)::int AS n FROM votes v JOIN users u ON u.id = v.user_id
         WHERE v.poll_id=$1 AND NOT u.suspended GROUP BY v.option_id`,
        [pollId],
      );
      return Object.fromEntries(r.rows.map((x) => [x.option_id, x.n]));
    },
    async voteOf(pollId, userId) { const r = await q(`SELECT option_id FROM votes WHERE poll_id=$1 AND user_id=$2`, [pollId, userId]); return r.rows[0]?.option_id ?? null; },

    async insertComment(c) {
      await q(
        `INSERT INTO comments (id, discussion_id, parent_id, author_id, body, evidence, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [c.id, c.discussionId, c.parentId, c.authorId, c.body, c.evidence ? JSON.stringify(c.evidence) : null, c.status, c.createdAt],
      );
    },
    async commentById(id) { const r = await q(`SELECT * FROM comments WHERE id=$1`, [id]); return r.rows[0] ? toComment(r.rows[0]) : null; },
    async updateComment(id, patch) {
      if (patch.status !== undefined) await q(`UPDATE comments SET status=$2 WHERE id=$1`, [id, patch.status]);
      // Evidence is write-once: the WHERE clause refuses to overwrite an existing snapshot.
      if (patch.evidence !== undefined) await q(`UPDATE comments SET evidence=$2 WHERE id=$1 AND evidence IS NULL`, [id, JSON.stringify(patch.evidence)]);
    },
    async commentsByDiscussion(id) { const r = await q(`SELECT * FROM comments WHERE discussion_id=$1 ORDER BY created_at`, [id]); return r.rows.map(toComment); },
    async countVisibleComments(id) { const r = await q(`SELECT count(*)::int AS n FROM comments WHERE discussion_id=$1 AND status='visible'`, [id]); return r.rows[0].n; },
    async heldOrReportedComments() {
      const r = await q(
        `SELECT c.* FROM comments c WHERE c.status='held'
           OR EXISTS (SELECT 1 FROM reports r WHERE r.comment_id=c.id AND r.status='open')`,
      );
      return r.rows.map(toComment);
    },

    async toggleReaction(commentId, userId, type) {
      const del = await q(`DELETE FROM reactions WHERE comment_id=$1 AND user_id=$2 AND type=$3`, [commentId, userId, type]);
      if (del.rowCount === 0) await q(`INSERT INTO reactions (comment_id, user_id, type) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [commentId, userId, type]);
    },
    async reactionsFor(ids) {
      if (ids.length === 0) return [];
      const r = await q(`SELECT comment_id, user_id, type FROM reactions WHERE comment_id = ANY($1)`, [ids]);
      return r.rows.map((x) => ({ commentId: x.comment_id, userId: x.user_id, type: x.type as ReactionType }));
    },

    async openReportBy(commentId, reporterId) {
      const r = await q(`SELECT * FROM reports WHERE comment_id=$1 AND reporter_id=$2 AND status='open' LIMIT 1`, [commentId, reporterId]);
      return r.rows[0] ? toReport(r.rows[0]) : null;
    },
    async insertReport(rep) {
      await q(`INSERT INTO reports (id, comment_id, reporter_id, reason, created_at, status) VALUES ($1,$2,$3,$4,$5,$6)`, [rep.id, rep.commentId, rep.reporterId, rep.reason, rep.createdAt, rep.status]);
    },
    async openReports(ids) {
      const r = ids
        ? await q(`SELECT * FROM reports WHERE status='open' AND comment_id = ANY($1)`, [ids])
        : await q(`SELECT * FROM reports WHERE status='open'`);
      return r.rows.map(toReport);
    },
    async resolveReports(commentId) { await q(`UPDATE reports SET status='resolved' WHERE comment_id=$1`, [commentId]); },

    async toggleFollow(userId, dId) {
      const del = await q(`DELETE FROM follows WHERE user_id=$1 AND discussion_id=$2`, [userId, dId]);
      if (del.rowCount && del.rowCount > 0) return false;
      await q(`INSERT INTO follows (user_id, discussion_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [userId, dId]);
      return true;
    },
    async isFollowing(userId, dId) { const r = await q(`SELECT 1 FROM follows WHERE user_id=$1 AND discussion_id=$2`, [userId, dId]); return (r.rowCount ?? 0) > 0; },

    async insertAudit(a: AuditEntry) {
      await q(`INSERT INTO audit_log (id, actor_id, action, target_id, note, at) VALUES ($1,$2,$3,$4,$5,$6)`, [a.id, a.actorId, a.action, a.targetId, a.note ?? null, a.at]);
    },
    async listAudit(limit) {
      const r = await q(`SELECT * FROM audit_log ORDER BY at DESC, id DESC LIMIT $1`, [limit]);
      return r.rows.map((x) => ({ id: x.id, actorId: x.actor_id, action: x.action, targetId: x.target_id, ...(x.note ? { note: x.note } : {}), at: iso(x.at) }));
    },

    async idemGet(key) { const r = await q(`SELECT value FROM idempotency_keys WHERE key=$1`, [key]); return r.rows[0]?.value; },
    async idemPut(key, value) {
      const r = await q(`INSERT INTO idempotency_keys (key, value) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING value`, [key, JSON.stringify(value)]);
      if (r.rows[0]) return r.rows[0].value;
      return (await q(`SELECT value FROM idempotency_keys WHERE key=$1`, [key])).rows[0]?.value;
    },
    async idemCleanup(olderThanMs) {
      const r = await q(`DELETE FROM idempotency_keys WHERE created_at < now() - ($1 || ' milliseconds')::interval`, [String(olderThanMs)]);
      return r.rowCount ?? 0;
    },

    async addNewsletter(email) { await q(`INSERT INTO newsletter_signups (email) VALUES ($1) ON CONFLICT DO NOTHING`, [email]); },

    async participation(discussionId, sinceIso) {
      const r = await q(
        `SELECT
           count(*) FILTER (WHERE c.created_at >= $2)::int AS recent,
           count(*) FILTER (WHERE c.evidence IS NOT NULL)::int AS evidence,
           count(DISTINCT c.author_id)::int AS authors,
           (SELECT count(*)::int FROM votes v JOIN discussions d ON d.poll_id = v.poll_id WHERE d.id = $1) AS votes
         FROM comments c WHERE c.discussion_id=$1 AND c.status='visible'`,
        [discussionId, sinceIso],
      );
      const x = r.rows[0];
      return { recentComments: x.recent, evidenceComments: x.evidence, distinctAuthors: x.authors, votes: x.votes };
    },

    async reset() {
      if (process.env.NODE_ENV === "production" && process.env.FANPULSE_ALLOW_RESET !== "1") {
        throw new Error("Refusing to reset a production database.");
      }
      if (!ready) ready = migrate(p);
      await ready;
      await p.query(`TRUNCATE votes, reactions, reports, follows, comments, poll_options, discussions, audit_log, idempotency_keys, newsletter_signups, users CASCADE`);
      await migrate(p);
    },
  };
}

/** Close pools (scripts and tests). */
export async function closePools() {
  await Promise.all([...pools.values()].map((pl) => pl.end()));
  pools.clear();
}
