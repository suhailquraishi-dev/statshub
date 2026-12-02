import { randomBytes } from "node:crypto";
import { getProvider } from "@/lib/data/provider";
import { evidenceState, type EvidenceSnapshot } from "@/lib/stats/evidence";
import type { Repo } from "./repo";
import type {
  AuditEntry, Comment, CommentView, Discussion, DiscussionStatus, PollResults, ReactionType, Report, Role, User,
} from "./types";
import { memoryRepo } from "./memory";
import { postgresRepo } from "./postgres";
import { rateLimit } from "./ratelimit";

/**
 * FanPulse store: every business rule lives here; data access goes through a
 * Repo. DATABASE_URL selects Postgres, otherwise the in-memory demo backend.
 * Every function is async.
 */
const g = globalThis as unknown as { __fanpulseRepo?: Repo };

export function repo(): Repo {
  if (!g.__fanpulseRepo) {
    if (process.env.DATABASE_URL) {
      g.__fanpulseRepo = postgresRepo(process.env.DATABASE_URL);
    } else {
      g.__fanpulseRepo = memoryRepo;
    }
  }
  return g.__fanpulseRepo;
}

/** Tests: swap the backend. */
export function useRepo(r: Repo) {
  g.__fanpulseRepo = r;
}

/** Tests only: wipe and reseed the current backend. */
export async function resetDB() {
  await repo().reset();
}

export class FanPulseError extends Error {
  constructor(public code: "unauthorized" | "forbidden" | "not_found" | "invalid" | "rate_limited" | "locked", message: string) {
    super(message);
  }
}

export const HTTP_STATUS: Record<FanPulseError["code"], number> = {
  unauthorized: 401, forbidden: 403, not_found: 404, invalid: 400, rate_limited: 429, locked: 409,
};

/** Random, collision-safe ids that work across processes. */
export function newId(prefix: string) {
  return `${prefix}${randomBytes(6).toString("base64url")}`;
}

async function audit(actorId: string, action: AuditEntry["action"], targetId: string, note?: string) {
  await repo().insertAudit({ id: newId("al_"), actorId, action, targetId, note, at: new Date().toISOString() });
}

/** Run a write once per idempotency key (PRD §10). */
export async function idempotent<T>(key: string | null | undefined, fn: () => Promise<T>): Promise<T> {
  if (!key) return fn();
  const r = repo();
  const hit = await r.idemGet(key);
  if (hit !== undefined) return hit as T;
  const out = await fn();
  return (await r.idemPut(key, out)) as T;
}

/* ───────────── Users ───────────── */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function roleFor(email: string): Role {
  // Demo rule: ES staff emails get editor tools. A real build uses ES identity roles.
  return email.endsWith("@essentiallysports.com") ? "editor" : "fan";
}

export async function signIn(emailRaw: string, displayNameRaw: string): Promise<User> {
  const email = emailRaw.trim().toLowerCase();
  const displayName = displayNameRaw.trim().replace(/\s+/g, " ");
  if (!EMAIL_RE.test(email)) throw new FanPulseError("invalid", "Enter a valid email address, like name@example.com.");
  if (displayName.length < 2 || displayName.length > 30) throw new FanPulseError("invalid", "Display name must be 2 to 30 characters.");
  const r = repo();
  const existing = await r.userByEmail(email);
  if (existing) return existing;
  return r.insertUser({ id: newId("u_"), email, displayName, role: roleFor(email), createdAt: new Date().toISOString(), suspended: false });
}

/** Find or create the local account for an externally verified identity (ES SSO). */
export async function upsertExternalUser(x: { externalId: string; email: string; displayName: string }): Promise<User> {
  const r = repo();
  const byExt = await r.userByExternalId(x.externalId);
  if (byExt) return byExt;
  const email = x.email.trim().toLowerCase();
  const byEmail = await r.userByEmail(email);
  if (byEmail) return byEmail;
  const name = (x.displayName || email.split("@")[0]).trim().slice(0, 30) || "Fan";
  return r.insertUser({ id: newId("u_"), email, displayName: name.length < 2 ? `${name} fan` : name, role: roleFor(email), createdAt: new Date().toISOString(), suspended: false, externalId: x.externalId });
}

export async function getUser(id: string | undefined | null): Promise<User | null> {
  if (!id) return null;
  return repo().userById(id);
}

async function requireUser(userId: string | null | undefined): Promise<User> {
  const u = await getUser(userId);
  if (!u) throw new FanPulseError("unauthorized", "Sign in to take part.");
  if (u.suspended) throw new FanPulseError("forbidden", "Your account is suspended. You can still read FanPulse.");
  return u;
}

async function requireEditor(userId: string | null | undefined): Promise<User> {
  const u = await requireUser(userId);
  if (u.role !== "editor") throw new FanPulseError("forbidden", "Editors only.");
  return u;
}

/* ───────────── Discussions ───────────── */

export async function listDiscussions(opts: { gameId?: string; statuses?: DiscussionStatus[] } = {}): Promise<Discussion[]> {
  const list = await repo().listDiscussions(opts.statuses ?? ["published", "locked"], opts.gameId);
  return list.sort((a, b) => Number(b.featured) - Number(a.featured) || b.createdAt.localeCompare(a.createdAt));
}

export async function getDiscussion(id: string): Promise<Discussion | null> {
  return repo().discussionById(id);
}

export async function createDiscussion(
  actorId: string,
  input: { gameId: string; question: string; context: string; options: string[]; statCodes?: string[]; period?: "season" | "last5"; source?: "editor" | "signal"; signalId?: string },
): Promise<Discussion> {
  const actor = await requireEditor(actorId);
  const question = input.question.trim();
  const opts = input.options.map((o) => o.trim()).filter(Boolean);
  if (!getProvider().game(input.gameId)) throw new FanPulseError("invalid", "Pick a matchup.");
  if (question.length < 10 || question.length > 160) throw new FanPulseError("invalid", "Question must be 10 to 160 characters.");
  if (opts.length < 2 || opts.length > 4) throw new FanPulseError("invalid", "Give 2 to 4 answer choices so more than one view is possible.");
  const r = repo();
  if (await r.discussionByQuestion(input.gameId, question.toLowerCase())) throw new FanPulseError("invalid", "That question already exists for this matchup.");
  if (input.signalId && (await r.discussionBySignal(input.signalId))) throw new FanPulseError("invalid", "A draft for this stat signal already exists.");
  const id = newId("d");
  const now = new Date().toISOString();
  const disc: Discussion = {
    id, slug: slugify(question), gameId: input.gameId, question, context: (input.context ?? "").trim(),
    statCodes: input.statCodes ?? [], period: input.period ?? "season",
    status: "pending", featured: false, source: input.source ?? "editor", signalId: input.signalId,
    createdBy: actor.id, createdAt: now, updatedAt: now,
    poll: { id: `poll_${id}`, discussionId: id, options: opts.map((label, i) => ({ id: `o${i + 1}`, label })) },
  };
  await r.insertDiscussion(disc);
  await audit(actor.id, "create_discussion", id);
  return disc;
}

export async function moderateDiscussion(actorId: string, discussionId: string, action: "approve_discussion" | "feature" | "unfeature" | "lock" | "unlock" | "archive"): Promise<Discussion> {
  const actor = await requireEditor(actorId);
  const r = repo();
  const d = await r.discussionById(discussionId);
  if (!d) throw new FanPulseError("not_found", "Discussion not found.");
  const now = new Date().toISOString();
  switch (action) {
    case "approve_discussion": d.status = "published"; break;
    case "feature":
      if (d.status !== "published") throw new FanPulseError("invalid", "Only published discussions can be featured.");
      await r.unfeatureGame(d.gameId);
      d.featured = true; break;
    case "unfeature": d.featured = false; break;
    case "lock": d.status = "locked"; break;
    case "unlock": d.status = "published"; break;
    case "archive": d.status = "archived"; d.featured = false; break;
  }
  d.updatedAt = now;
  await r.updateDiscussion(d.id, { status: d.status, featured: d.featured, updatedAt: now });
  await audit(actor.id, action, d.id);
  return d;
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

/* ───────────── Polls ───────────── */

export async function vote(userId: string | null, discussionId: string, optionId: string): Promise<PollResults> {
  const user = await requireUser(userId);
  const d = await getDiscussion(discussionId);
  if (!d || d.status === "pending" || d.status === "archived") throw new FanPulseError("not_found", "Poll not found.");
  if (d.status === "locked") throw new FanPulseError("locked", "Voting is closed on this discussion.");
  if (!d.poll.options.some((o) => o.id === optionId)) throw new FanPulseError("invalid", "Pick one of the choices.");
  // One counted vote per account per poll (F04). Re-voting changes the choice, never the count.
  const { created } = await repo().upsertVote(d.poll.id, user.id, optionId);
  if (created) await audit(user.id, "vote", d.poll.id);
  return pollResults(discussionId, user.id);
}

/** Largest-remainder rounding so percentages always sum to 100. */
export function percentages(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return counts.map(() => 0);
  const exact = counts.map((c) => (c / total) * 100);
  const floors = exact.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => ({ i, rem: e - floors[i] })).sort((a, b) => b.rem - a.rem);
  for (const o of order) { if (left <= 0) break; floors[o.i] += 1; left -= 1; }
  return floors;
}

export async function pollResults(discussionId: string, viewerId?: string | null): Promise<PollResults> {
  const d = await getDiscussion(discussionId);
  if (!d) throw new FanPulseError("not_found", "Poll not found.");
  const r = repo();
  const [counts, myVote] = await Promise.all([r.voteCounts(d.poll.id), viewerId ? r.voteOf(d.poll.id, viewerId) : Promise.resolve(null)]);
  const votes = d.poll.options.map((o) => counts[o.id] ?? 0);
  const pct = percentages(votes);
  return {
    pollId: d.poll.id,
    total: votes.reduce((a, b) => a + b, 0),
    options: d.poll.options.map((o, i) => ({ id: o.id, label: o.label, votes: votes[i], pct: pct[i] })),
    myVote,
  };
}

/* ───────────── Comments ───────────── */

/** Lightweight automated screen. Suspicious posts are held for review, not silently dropped. */
export function screen(body: string): "visible" | "held" {
  const links = (body.match(/https?:\/\//gi) ?? []).length;
  if (links > 1) return "held";
  if (/(.)\1{9,}/.test(body)) return "held";
  if (body.length > 40 && body === body.toUpperCase() && /[A-Z]/.test(body)) return "held";
  return "visible";
}

export async function addComment(
  userId: string | null,
  input: { discussionId: string; body: string; parentId?: string | null; evidence?: EvidenceSnapshot },
): Promise<Comment> {
  const user = await requireUser(userId);
  const d = await getDiscussion(input.discussionId);
  if (!d || d.status === "pending" || d.status === "archived") throw new FanPulseError("not_found", "Discussion not found.");
  if (d.status === "locked") throw new FanPulseError("locked", "This discussion is closed to new comments.");
  const body = input.body.trim();
  if (body.length < 2) throw new FanPulseError("invalid", "Write a comment before posting.");
  if (body.length > 2000) throw new FanPulseError("invalid", "Comments can be up to 2,000 characters.");
  const r = repo();
  if (input.parentId) {
    const parent = await r.commentById(input.parentId);
    if (!parent || parent.discussionId !== d.id) throw new FanPulseError("invalid", "The comment you're replying to no longer exists.");
  }
  if (!(await rateLimit(`comment:${user.id}`))) throw new FanPulseError("rate_limited", "You're posting quickly. Wait a minute, then try again.");
  const c: Comment = {
    id: newId("c"), discussionId: d.id, parentId: input.parentId ?? null, authorId: user.id, body,
    evidence: input.evidence, status: screen(body), createdAt: new Date().toISOString(),
  };
  await r.insertComment(c);
  await audit(user.id, "comment", c.id, c.status === "held" ? "auto-held" : undefined);
  return c;
}

/** Attach evidence to your own comment after posting (POST /comments/:id/evidence). */
export async function attachEvidence(userId: string | null, commentId: string, evidence: EvidenceSnapshot): Promise<Comment> {
  const user = await requireUser(userId);
  const r = repo();
  const c = await r.commentById(commentId);
  if (!c) throw new FanPulseError("not_found", "Comment not found.");
  if (c.authorId !== user.id) throw new FanPulseError("forbidden", "You can only add evidence to your own comments.");
  if (c.evidence) throw new FanPulseError("invalid", "This comment already has evidence. Evidence can't be changed once posted.");
  c.evidence = evidence;
  await r.updateComment(c.id, { evidence });
  return c;
}

export async function toggleReaction(userId: string | null, commentId: string, type: ReactionType): Promise<CommentView> {
  const user = await requireUser(userId);
  const r = repo();
  const c = await r.commentById(commentId);
  if (!c || c.status !== "visible") throw new FanPulseError("not_found", "Comment not found.");
  if (type !== "agree" && type !== "good_point") throw new FanPulseError("invalid", "Unknown reaction.");
  await r.toggleReaction(c.id, user.id, type);
  return (await toViews([c], user.id))[0];
}

async function toViews(comments: Comment[], viewerId?: string | null): Promise<CommentView[]> {
  const r = repo();
  const reactions = await r.reactionsFor(comments.map((c) => c.id));
  const authorIds = [...new Set(comments.map((c) => c.authorId))];
  const authors = new Map((await Promise.all(authorIds.map((id) => r.userById(id)))).filter(Boolean).map((u) => [u!.id, u!]));
  const provider = getProvider();
  return comments.map((c) => {
    const author = authors.get(c.authorId);
    const counts: Record<ReactionType, number> = { agree: 0, good_point: 0 };
    const mine: ReactionType[] = [];
    for (const x of reactions) {
      if (x.commentId !== c.id) continue;
      counts[x.type] += 1;
      if (x.userId === viewerId) mine.push(x.type);
    }
    const own = c.authorId === viewerId;
    const hiddenBody = c.status === "removed" ? "This comment was removed by a moderator." : c.status === "hidden" ? "This comment is hidden while a moderator reviews it." : c.body;
    return {
      id: c.id, parentId: c.parentId, authorName: author?.displayName ?? "Former member", authorIsStaff: author?.role === "editor",
      body: c.status === "visible" || own ? c.body : hiddenBody,
      evidence: c.evidence && (c.status === "visible" || own) ? { ...c.evidence, state: evidenceState(provider, c.evidence) } : undefined,
      status: c.status, createdAt: c.createdAt, reactions: counts, myReactions: mine, isMine: own,
    };
  });
}

export async function listComments(discussionId: string, viewerId?: string | null, sort: "newest" | "oldest" | "top" = "newest"): Promise<CommentView[]> {
  const all = await repo().commentsByDiscussion(discussionId);
  // Held comments are visible only to their author until reviewed.
  const shown = all.filter((c) => c.status !== "held" || c.authorId === viewerId);
  const views = await toViews(shown, viewerId);
  const score = (v: CommentView) => v.reactions.agree + v.reactions.good_point * 2 + (v.evidence ? 1 : 0);
  views.sort((a, b) => {
    if (sort === "top") return score(b) - score(a) || b.createdAt.localeCompare(a.createdAt);
    if (sort === "oldest") return a.createdAt.localeCompare(b.createdAt);
    return b.createdAt.localeCompare(a.createdAt);
  });
  return views;
}

export async function commentCount(discussionId: string): Promise<number> {
  return repo().countVisibleComments(discussionId);
}

/* ───────────── Reports and moderation ───────────── */

export const REPORT_REASONS = ["Spam", "Abuse or harassment", "False information", "Off topic", "Other"];

export async function report(userId: string | null, commentId: string, reason: string): Promise<Report> {
  const user = await requireUser(userId);
  const r = repo();
  const c = await r.commentById(commentId);
  if (!c) throw new FanPulseError("not_found", "Comment not found.");
  const clean = reason.trim();
  if (!REPORT_REASONS.includes(clean)) throw new FanPulseError("invalid", "Pick a reason.");
  const existing = await r.openReportBy(c.id, user.id);
  if (existing) return existing;
  const rep: Report = { id: newId("r"), commentId: c.id, reporterId: user.id, reason: clean, createdAt: new Date().toISOString(), status: "open" };
  await r.insertReport(rep);
  await audit(user.id, "report", c.id, clean);
  return rep;
}

export interface QueueItem {
  comment: Comment;
  authorName: string;
  discussionQuestion: string;
  reports: Report[];
  severity: "high" | "medium" | "low";
}

export async function moderationQueue(actorId: string): Promise<QueueItem[]> {
  await requireEditor(actorId);
  const r = repo();
  const comments = await r.heldOrReportedComments();
  const reports = await r.openReports(comments.map((c) => c.id));
  const items: QueueItem[] = [];
  for (const c of comments) {
    const reps = reports.filter((x) => x.commentId === c.id);
    if (reps.length === 0 && c.status !== "held") continue;
    const abusive = reps.some((x) => x.reason === "Abuse or harassment");
    const severity = abusive || reps.length >= 3 ? "high" : reps.length >= 1 ? "medium" : "low";
    const [author, disc] = await Promise.all([r.userById(c.authorId), r.discussionById(c.discussionId)]);
    items.push({ comment: c, authorName: author?.displayName ?? "?", discussionQuestion: disc?.question ?? "?", reports: reps, severity });
  }
  const rank = { high: 0, medium: 1, low: 2 };
  return items.sort((a, b) => rank[a.severity] - rank[b.severity] || a.comment.createdAt.localeCompare(b.comment.createdAt));
}

export async function moderateComment(actorId: string, commentId: string, action: "hide_comment" | "remove_comment" | "restore_comment" | "suspend_user"): Promise<Comment> {
  const actor = await requireEditor(actorId);
  const r = repo();
  const c = await r.commentById(commentId);
  if (!c) throw new FanPulseError("not_found", "Comment not found.");
  if (action === "hide_comment") c.status = "hidden";
  if (action === "remove_comment") c.status = "removed";
  if (action === "restore_comment") c.status = "visible";
  if (action === "suspend_user") {
    const u = await r.userById(c.authorId);
    if (u && u.role !== "editor") await r.setSuspended(u.id, true);
    c.status = "removed";
  }
  await r.updateComment(c.id, { status: c.status });
  await r.resolveReports(c.id);
  await audit(actor.id, action, action === "suspend_user" ? c.authorId : c.id);
  return c;
}

export async function auditLog(actorId: string, limit = 50): Promise<(AuditEntry & { actorName: string })[]> {
  await requireEditor(actorId);
  const r = repo();
  const rows = await r.listAudit(limit);
  const names = new Map<string, string>();
  for (const a of rows) if (!names.has(a.actorId)) names.set(a.actorId, (await r.userById(a.actorId))?.displayName ?? a.actorId);
  return rows.map((a) => ({ ...a, actorName: names.get(a.actorId)! }));
}

/* ───────────── Follows and newsletter ───────────── */

export async function toggleFollow(userId: string | null, discussionId: string): Promise<boolean> {
  const user = await requireUser(userId);
  if (!(await getDiscussion(discussionId))) throw new FanPulseError("not_found", "Discussion not found.");
  return repo().toggleFollow(user.id, discussionId);
}

export async function isFollowing(userId: string | null | undefined, discussionId: string): Promise<boolean> {
  return !!userId && repo().isFollowing(userId, discussionId);
}

/** Newsletter opt-in is separate from account creation (PRD §11). */
export async function newsletterSignup(emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new FanPulseError("invalid", "Enter a valid email address, like name@example.com.");
  await repo().addNewsletter(email);
}

/* ───────────── Discovery ranking (PRD §8) ───────────── */

export async function participationStats(discussionId: string, sinceMs = 72 * 3600_000) {
  return repo().participation(discussionId, new Date(Date.now() - sinceMs).toISOString());
}
