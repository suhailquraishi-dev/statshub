import { readFileSync } from "node:fs";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import type { Repo } from "./repo";
import type { AuditEntry, Comment, Discussion, DiscussionKind, DiscussionStatus, ExternalCount, League, OutboxItem, PickemPick, Puzzle, PuzzlePlay, ReactionType, ReportCard, Report, User } from "./types";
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
    favoriteTeamId: r.favorite_team_id ?? null, digestOptIn: !!r.digest_opt_in,
  };
}

function toDiscussion(r: any): Discussion {
  return {
    id: r.id, kind: r.kind ?? "matchup", slug: r.slug, gameId: r.game_id ?? null, question: r.question,
    ...(r.source_url ? { sourceUrl: r.source_url } : {}),
    ...(r.kind === "verdict" ? { facts: r.facts ?? [], teamIds: r.team_ids ?? [] } : {}),
    ...(r.auto_locked ? { autoLocked: true } : {}), ...(r.editor_verdict ? { verdict: r.editor_verdict } : {}), context: r.context, statCodes: r.stat_codes ?? [],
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
    ...(r.clarified ? { clarified: true } : {}),
  };
}

function toPick(r: any): PickemPick {
  return { userId: r.user_id, gameId: r.game_id, weekKey: r.week_key, teamId: r.team_id, createdAt: iso(r.created_at), updatedAt: iso(r.updated_at) };
}

function toLeague(r: any): League {
  return { id: r.id, name: r.name, code: r.code, ownerId: r.owner_id, createdAt: iso(r.created_at) };
}

function toPuzzle(r: any): Puzzle {
  return { date: r.date, number: r.number, rounds: r.rounds, ingestedAt: iso(r.ingested_at), regenerated: r.regenerated };
}

function toReport(r: any): Report {
  return { id: r.id, commentId: r.comment_id, reporterId: r.reporter_id, reason: r.reason, createdAt: iso(r.created_at), status: r.status };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

async function insertDiscussionTx(c: PoolClient, d: Discussion, onConflictIgnore = false) {
  const res = await c.query(
    `INSERT INTO discussions (id, slug, game_id, question, context, stat_codes, period, status, featured, source, signal_id, created_by, created_at, updated_at, poll_id,
                              kind, source_url, facts, team_ids)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19) ${onConflictIgnore ? "ON CONFLICT DO NOTHING" : ""}`,
    [d.id, d.slug, d.gameId, d.question, d.context, d.statCodes, d.period, d.status, d.featured, d.source, d.signalId ?? null, d.createdBy, d.createdAt, d.updatedAt, d.poll.id,
      d.kind, d.sourceUrl ?? null, JSON.stringify(d.facts ?? []), d.teamIds ?? []],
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

    async listDiscussions(statuses: DiscussionStatus[], gameId?: string, kind?: DiscussionKind) {
      const r = await q(
        `${DISCUSSION_SELECT} WHERE d.status = ANY($1) AND ($2::text IS NULL OR d.game_id = $2) AND ($3::text IS NULL OR d.kind = $3)`,
        [statuses, gameId ?? null, kind ?? null],
      );
      return r.rows.map(toDiscussion);
    },
    async discussionById(id) { const r = await q(`${DISCUSSION_SELECT} WHERE d.id=$1`, [id]); return r.rows[0] ? toDiscussion(r.rows[0]) : null; },
    async discussionByQuestion(gameId, ql, kind) {
      const r = await q(`${DISCUSSION_SELECT} WHERE d.game_id IS NOT DISTINCT FROM $1 AND lower(d.question)=$2 AND d.kind=$3`, [gameId, ql, kind]);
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
      if (patch.autoLocked !== undefined) { vals.push(patch.autoLocked); sets.push(`auto_locked=$${vals.length}`); }
      if (patch.verdict !== undefined) { vals.push(JSON.stringify(patch.verdict)); sets.push(`editor_verdict=$${vals.length}`); }
      if (sets.length) await q(`UPDATE discussions SET ${sets.join(", ")} WHERE id=$1`, vals);
    },
    async unfeatureGame(gameId) { await q(`UPDATE discussions SET featured=false WHERE game_id=$1 AND featured`, [gameId]); },

    async upsertVote(pollId, userId, optionId, channel) {
      // xmax = 0 only for a freshly inserted row: tells a new vote from a changed one.
      const r = await q(
        `INSERT INTO votes (poll_id, user_id, option_id, channel) VALUES ($1,$2,$3,$4)
         ON CONFLICT (poll_id, user_id) DO UPDATE SET option_id = EXCLUDED.option_id, channel = EXCLUDED.channel, updated_at = now()
         RETURNING (xmax = 0) AS created`,
        [pollId, userId, optionId, channel],
      );
      return { created: !!r.rows[0]?.created };
    },
    async voteChannelCounts(pollId) {
      const r = await q(
        `SELECT v.channel, count(*)::int AS n FROM votes v JOIN users u ON u.id = v.user_id
         WHERE v.poll_id=$1 AND NOT u.suspended GROUP BY v.channel`,
        [pollId],
      );
      return Object.fromEntries(r.rows.map((x) => [x.channel, x.n]));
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
    async setClarified(discussionId, commentId) {
      if (!ready) ready = migrate(p);
      await ready;
      const c = await p.connect();
      try {
        await c.query("BEGIN");
        await c.query(`UPDATE comments SET clarified=false WHERE discussion_id=$1 AND clarified`, [discussionId]);
        if (commentId) await c.query(`UPDATE comments SET clarified=true WHERE id=$1 AND discussion_id=$2`, [commentId, discussionId]);
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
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
    async recentOpenReports(discussionId, sinceIso) {
      const r = await q(
        `SELECT count(*)::int AS n FROM reports r JOIN comments c ON c.id = r.comment_id
         WHERE c.discussion_id=$1 AND r.status='open' AND r.created_at >= $2`,
        [discussionId, sinceIso],
      );
      return r.rows[0].n;
    },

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

    async replaceExternalCounts(pollId, channel, rows: ExternalCount[]) {
      if (!ready) ready = migrate(p);
      await ready;
      const c = await p.connect();
      try {
        await c.query("BEGIN");
        // A re-sync replaces this channel's counts for the poll; it never adds to them.
        await c.query(`DELETE FROM external_poll_counts WHERE poll_id=$1 AND channel=$2`, [pollId, channel]);
        for (const x of rows) {
          await c.query(
            `INSERT INTO external_poll_counts (poll_id, channel, channel_label, external_poll_id, option_id, label, votes, synced_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
             ON CONFLICT (poll_id, channel, option_id, label) DO UPDATE SET votes = external_poll_counts.votes + EXCLUDED.votes`,
            [x.pollId, x.channel, x.channelLabel, x.externalPollId, x.optionId, x.label, x.votes, x.syncedAt],
          );
        }
        await c.query("COMMIT");
      } catch (e) {
        await c.query("ROLLBACK");
        throw e;
      } finally {
        c.release();
      }
    },
    async externalCounts(pollId) {
      const r = await q(`SELECT * FROM external_poll_counts WHERE poll_id=$1 ORDER BY channel, option_id, label`, [pollId]);
      return r.rows.map((x) => ({
        pollId: x.poll_id, channel: x.channel, channelLabel: x.channel_label, externalPollId: x.external_poll_id,
        optionId: x.option_id, label: x.label, votes: x.votes, syncedAt: iso(x.synced_at),
      }));
    },
    async upsertNewsletterLink(link) {
      await q(
        `INSERT INTO newsletter_poll_links (discussion_id, external_poll_id, channel_label, choice_map) VALUES ($1,$2,$3,$4)
         ON CONFLICT (discussion_id, external_poll_id) DO UPDATE SET channel_label = EXCLUDED.channel_label, choice_map = EXCLUDED.choice_map`,
        [link.discussionId, link.externalPollId, link.channelLabel, JSON.stringify(link.choiceMap)],
      );
    },
    async newsletterLinks(discussionId) {
      const r = await q(`SELECT * FROM newsletter_poll_links WHERE ($1::text IS NULL OR discussion_id=$1)`, [discussionId ?? null]);
      return r.rows.map((x) => ({ discussionId: x.discussion_id, externalPollId: x.external_poll_id, channelLabel: x.channel_label, choiceMap: x.choice_map ?? {} }));
    },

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

    async setUserPrefs(userId, prefs) {
      if (prefs.favoriteTeamId !== undefined) await q(`UPDATE users SET favorite_team_id=$2 WHERE id=$1`, [userId, prefs.favoriteTeamId]);
      if (prefs.digestOptIn !== undefined) await q(`UPDATE users SET digest_opt_in=$2 WHERE id=$1`, [userId, prefs.digestOptIn]);
    },
    async digestUsers() { return (await q(`SELECT * FROM users WHERE digest_opt_in AND NOT suspended`)).rows.map(toUser); },
    async followedDiscussionIds(userId) { return (await q(`SELECT discussion_id FROM follows WHERE user_id=$1`, [userId])).rows.map((x) => x.discussion_id); },

    async upsertPick(p: PickemPick) {
      await q(
        `INSERT INTO pickem_picks (user_id, game_id, week_key, team_id, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (user_id, game_id) DO UPDATE SET team_id = EXCLUDED.team_id, updated_at = EXCLUDED.updated_at`,
        [p.userId, p.gameId, p.weekKey, p.teamId, p.createdAt, p.updatedAt],
      );
    },
    async picksForUser(userId) { return (await q(`SELECT * FROM pickem_picks WHERE user_id=$1`, [userId])).rows.map(toPick); },
    async picksForWeek(weekKey) { return (await q(`SELECT * FROM pickem_picks WHERE week_key=$1`, [weekKey])).rows.map(toPick); },
    async allPicks() { return (await q(`SELECT * FROM pickem_picks`)).rows.map(toPick); },
    async upsertTiebreak(t) {
      await q(
        `INSERT INTO pickem_tiebreaks (user_id, week_key, total, updated_at) VALUES ($1,$2,$3,$4)
         ON CONFLICT (user_id, week_key) DO UPDATE SET total = EXCLUDED.total, updated_at = EXCLUDED.updated_at`,
        [t.userId, t.weekKey, t.total, t.updatedAt],
      );
    },
    async tiebreaksForWeek(weekKey) {
      return (await q(`SELECT * FROM pickem_tiebreaks WHERE week_key=$1`, [weekKey])).rows.map((x) => ({ userId: x.user_id, weekKey: x.week_key, total: x.total, updatedAt: iso(x.updated_at) }));
    },

    async insertLeague(l: League) {
      const r = await q(`INSERT INTO leagues (id, name, code, owner_id, created_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (code) DO NOTHING`, [l.id, l.name, l.code, l.ownerId, l.createdAt]);
      return (r.rowCount ?? 0) > 0;
    },
    async leagueByCode(code) { const r = await q(`SELECT * FROM leagues WHERE code=$1`, [code]); return r.rows[0] ? toLeague(r.rows[0]) : null; },
    async leagueById(id) { const r = await q(`SELECT * FROM leagues WHERE id=$1`, [id]); return r.rows[0] ? toLeague(r.rows[0]) : null; },
    async leaguesForUser(userId) {
      return (await q(`SELECT l.* FROM leagues l JOIN league_members m ON m.league_id = l.id WHERE m.user_id=$1 ORDER BY l.created_at`, [userId])).rows.map(toLeague);
    },
    async addLeagueMember(leagueId, userId) { await q(`INSERT INTO league_members (league_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [leagueId, userId]); },
    async removeLeagueMember(leagueId, userId) { await q(`DELETE FROM league_members WHERE league_id=$1 AND user_id=$2`, [leagueId, userId]); },
    async leagueMemberIds(leagueId) { return (await q(`SELECT user_id FROM league_members WHERE league_id=$1 ORDER BY joined_at`, [leagueId])).rows.map((x) => x.user_id); },

    async puzzleByDate(date) { const r = await q(`SELECT * FROM puzzles WHERE date=$1`, [date]); return r.rows[0] ? toPuzzle(r.rows[0]) : null; },
    async insertPuzzle(p: Puzzle) {
      await q(`INSERT INTO puzzles (date, number, rounds, ingested_at, regenerated) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (date) DO NOTHING`, [p.date, p.number, JSON.stringify(p.rounds), p.ingestedAt, p.regenerated]);
      return toPuzzle((await q(`SELECT * FROM puzzles WHERE date=$1`, [p.date])).rows[0]);
    },
    async replacePuzzle(p) {
      await q(
        `INSERT INTO puzzles (date, number, rounds, ingested_at, regenerated) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (date) DO UPDATE SET rounds = EXCLUDED.rounds, ingested_at = EXCLUDED.ingested_at, regenerated = EXCLUDED.regenerated`,
        [p.date, p.number, JSON.stringify(p.rounds), p.ingestedAt, p.regenerated],
      );
    },
    async insertPlay(p: PuzzlePlay) {
      const r = await q(
        `INSERT INTO puzzle_plays (user_id, date, score, answers, completed_at) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (user_id, date) DO NOTHING`,
        [p.userId, p.date, p.score, JSON.stringify(p.answers), p.completedAt],
      );
      return (r.rowCount ?? 0) > 0;
    },
    async playsForUser(userId) {
      return (await q(`SELECT * FROM puzzle_plays WHERE user_id=$1 ORDER BY date`, [userId])).rows.map((x) => ({ userId: x.user_id, date: x.date, score: x.score, answers: x.answers, completedAt: iso(x.completed_at) }));
    },

    async upsertReportCard(c: ReportCard) {
      await q(
        `INSERT INTO report_cards (game_id, team_id, user_id, offense, defense, coaching, overall, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (game_id, team_id, user_id) DO UPDATE SET offense=EXCLUDED.offense, defense=EXCLUDED.defense, coaching=EXCLUDED.coaching, overall=EXCLUDED.overall, updated_at=EXCLUDED.updated_at`,
        [c.gameId, c.teamId, c.userId, c.offense, c.defense, c.coaching, c.overall, c.updatedAt],
      );
    },
    async reportCards(gameId, teamId) {
      return (await q(`SELECT * FROM report_cards WHERE game_id=$1 AND team_id=$2`, [gameId, teamId])).rows.map((x) => ({
        gameId: x.game_id, teamId: x.team_id, userId: x.user_id, offense: x.offense, defense: x.defense, coaching: x.coaching, overall: x.overall, updatedAt: iso(x.updated_at),
      }));
    },

    async insertOutbox(o: OutboxItem) {
      const r = await q(
        `INSERT INTO email_outbox (id, user_id, kind, dedupe_key, to_email, subject, html, text, created_at, sent_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (dedupe_key) DO NOTHING`,
        [o.id, o.userId, o.kind, o.dedupeKey, o.toEmail, o.subject, o.html, o.text, o.createdAt, o.sentAt],
      );
      return (r.rowCount ?? 0) > 0;
    },
    async listOutbox(limit) {
      return (await q(`SELECT * FROM email_outbox ORDER BY created_at DESC LIMIT $1`, [limit])).rows.map((x) => ({
        id: x.id, userId: x.user_id, kind: x.kind, dedupeKey: x.dedupe_key, toEmail: x.to_email, subject: x.subject, html: x.html, text: x.text,
        createdAt: iso(x.created_at), sentAt: x.sent_at ? iso(x.sent_at) : null,
      }));
    },

    async reset() {
      if (process.env.NODE_ENV === "production" && process.env.FANPULSE_ALLOW_RESET !== "1") {
        throw new Error("Refusing to reset a production database.");
      }
      if (!ready) ready = migrate(p);
      await ready;
      await p.query(`TRUNCATE email_outbox, report_cards, puzzle_plays, puzzles, league_members, leagues, pickem_tiebreaks, pickem_picks, external_poll_counts, newsletter_poll_links, votes, reactions, reports, follows, comments, poll_options, discussions, audit_log, idempotency_keys, newsletter_signups, users CASCADE`);
      await migrate(p);
    },
  };
}

/** Close pools (scripts and tests). */
export async function closePools() {
  await Promise.all([...pools.values()].map((pl) => pl.end()));
  pools.clear();
}
