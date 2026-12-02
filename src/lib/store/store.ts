import { randomBytes } from "node:crypto";
import { getProvider } from "@/lib/data/provider";
import { evidenceState, type EvidenceSnapshot } from "@/lib/stats/evidence";
import type { Repo } from "./repo";
import type {
  AuditEntry, Comment, CommentView, Discussion, DiscussionKind, DiscussionStatus, ExternalCount, ExternalResults,
  NewsletterLink, PollResults, ReactionType, Report, Role, User, VerdictFact, VoteChannel,
} from "./types";
import { mapChoices, type NewsletterChoice } from "@/lib/newsletter/parse";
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

/**
 * Random, collision-safe ids that work across processes. Letters and digits only:
 * page URLs are "{id}-{slug}", so an id must never contain "-" (or "_").
 */
export function newId(prefix: string) {
  return `${prefix}${randomBytes(8).toString("hex").slice(0, 12)}`;
}

export async function audit(actorId: string, action: AuditEntry["action"], targetId: string, note?: string) {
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

export async function requireUser(userId: string | null | undefined): Promise<User> {
  const u = await getUser(userId);
  if (!u) throw new FanPulseError("unauthorized", "Sign in to take part.");
  if (u.suspended) throw new FanPulseError("forbidden", "Your account is suspended. You can still read FanPulse.");
  return u;
}

export async function requireEditor(userId: string | null | undefined): Promise<User> {
  const u = await requireUser(userId);
  if (u.role !== "editor") throw new FanPulseError("forbidden", "Editors only.");
  return u;
}

/* ───────────── Discussions ───────────── */

/** Lists matchup questions by default; pass kind "verdict" or "all" for the others. */
export async function listDiscussions(opts: { gameId?: string; statuses?: DiscussionStatus[]; kind?: DiscussionKind | "all" } = {}): Promise<Discussion[]> {
  const kind = opts.kind === "all" ? undefined : (opts.kind ?? "matchup");
  const list = await repo().listDiscussions(opts.statuses ?? ["published", "locked"], opts.gameId, kind);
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
  if (await r.discussionByQuestion(input.gameId, question.toLowerCase(), "matchup")) throw new FanPulseError("invalid", "That question already exists for this matchup.");
  if (input.signalId && (await r.discussionBySignal(input.signalId))) throw new FanPulseError("invalid", "A draft for this stat signal already exists.");
  const id = newId("d");
  const now = new Date().toISOString();
  const disc: Discussion = {
    id, kind: "matchup", slug: slugify(question), gameId: input.gameId, question, context: (input.context ?? "").trim(),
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
      if (d.gameId) await r.unfeatureGame(d.gameId);
      else for (const v of await r.listDiscussions(["published", "locked"], undefined, "verdict")) if (v.featured) await r.updateDiscussion(v.id, { featured: false });
      d.featured = true; break;
    case "unfeature": d.featured = false; break;
    case "lock": d.status = "locked"; break;
    case "unlock": d.status = "published"; d.autoLocked = false; break;
    case "archive": d.status = "archived"; d.featured = false; break;
  }
  d.updatedAt = now;
  await r.updateDiscussion(d.id, { status: d.status, featured: d.featured, updatedAt: now, ...(action === "unlock" ? { autoLocked: false } : {}) });
  await audit(actor.id, action, d.id);
  return d;
}

/** Editor's postgame answer to a matchup question (plain text, 20 to 600 characters). Not a "verdict" discussion. */
export async function setVerdict(actorId: string, discussionId: string, textRaw: string): Promise<Discussion> {
  const actor = await requireEditor(actorId);
  const r = repo();
  const d = await r.discussionById(discussionId);
  if (!d) throw new FanPulseError("not_found", "Discussion not found.");
  const text = String(textRaw ?? "").trim();
  if (text.length < 20 || text.length > 600) throw new FanPulseError("invalid", "Write a verdict of 20 to 600 characters.");
  d.verdict = { text, by: actor.displayName, at: new Date().toISOString() };
  d.updatedAt = d.verdict.at;
  await r.updateDiscussion(d.id, { verdict: d.verdict, updatedAt: d.updatedAt });
  await audit(actor.id, "verdict", d.id);
  return d;
}

/* ───────────── Verdicts (fan jury on a controversy) ───────────── */

/** Questions must be about actions or rules, never people's private lives (Phase 2 plan, C1 guardrails). */
const PRIVATE_SUBJECT_WORDS = ["wife", "husband", "girlfriend", "boyfriend", "fiancee", "fiancé", "fiance", "kids", "children", "son", "daughter", "family", "mother", "father", "mom", "dad", "divorce", "pregnant"];

export function verdictSourceHosts(): string[] {
  return (process.env.VERDICT_SOURCE_HOSTS || "essentiallysports.com").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
}

function isAllowedHost(url: URL, hosts: string[]) {
  const h = url.hostname.toLowerCase();
  return hosts.some((x) => h === x || h.endsWith(`.${x}`));
}

function httpsUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

export interface VerdictInput {
  question: string;
  context?: string;
  sourceUrl: string;
  facts: VerdictFact[];
  options: string[];
  teamIds?: string[];
  /** Editor confirms: about actions/rules, not character; no family members or private individuals. */
  attest: boolean;
}

export async function createVerdict(actorId: string, input: VerdictInput): Promise<Discussion> {
  const actor = await requireEditor(actorId);
  const question = (input.question ?? "").trim();
  const opts = (input.options ?? []).map((o) => o.trim()).filter(Boolean);
  if (question.length < 10 || question.length > 160) throw new FanPulseError("invalid", "Question must be 10 to 160 characters.");
  if (opts.length < 2 || opts.length > 4) throw new FanPulseError("invalid", "Give 2 to 4 verdict choices so more than one view is possible.");
  const lower = ` ${question.toLowerCase().replace(/[^a-z\u00e0-\u00ff ]/g, " ")} `;
  const hit = PRIVATE_SUBJECT_WORDS.find((w) => lower.includes(` ${w} `) || lower.includes(` ${w}s `) || lower.includes(` ${w}'s `));
  if (hit) throw new FanPulseError("invalid", `Verdicts can't be about family members or private people ("${hit}"). Ask about an action, a rule or a decision instead.`);
  if (!input.attest) throw new FanPulseError("invalid", "Confirm the question is about actions or rules, not anyone's character or private life.");
  const src = httpsUrl(input.sourceUrl ?? "");
  if (!src || !isAllowedHost(src, verdictSourceHosts())) throw new FanPulseError("invalid", `Link the EssentiallySports article this verdict comes from (${verdictSourceHosts().join(", ")}).`);
  const facts = (input.facts ?? []).map((f) => ({ text: (f.text ?? "").trim(), sourceUrl: (f.sourceUrl ?? "").trim() })).filter((f) => f.text || f.sourceUrl);
  if (facts.length < 1 || facts.length > 4) throw new FanPulseError("invalid", "Add 1 to 4 facts, each with its source.");
  for (const f of facts) {
    if (f.text.length < 5 || f.text.length > 280) throw new FanPulseError("invalid", "Each fact should be one sentence (5 to 280 characters).");
    if (!httpsUrl(f.sourceUrl)) throw new FanPulseError("invalid", `Add an https source link for: "${f.text.slice(0, 40)}".`);
  }
  const p = getProvider();
  const teamIds = (input.teamIds ?? []).filter((t) => p.team(t));
  const r = repo();
  if (await r.discussionByQuestion(null, question.toLowerCase(), "verdict")) throw new FanPulseError("invalid", "That verdict already exists.");
  const id = newId("v");
  const now = new Date().toISOString();
  const disc: Discussion = {
    id, kind: "verdict", slug: slugify(question), gameId: null, sourceUrl: src.toString(), facts, teamIds,
    question, context: (input.context ?? "").trim(), statCodes: [], period: "season",
    status: "pending", featured: false, source: "editor", createdBy: actor.id, createdAt: now, updatedAt: now,
    poll: { id: `poll_${id}`, discussionId: id, options: opts.map((label, i) => ({ id: `o${i + 1}`, label })) },
  };
  await r.insertDiscussion(disc);
  await audit(actor.id, "create_discussion", id, "verdict");
  return disc;
}

export const AUTOLOCK_WINDOW_MS = 30 * 60_000;
export function autolockThreshold() {
  return Number(process.env.VERDICT_AUTOLOCK_REPORTS ?? 5);
}

/** Verdict threads lock themselves when reports pile up fast; an editor reviews and reopens. */
async function maybeAutoLock(discussionId: string): Promise<boolean> {
  const r = repo();
  const d = await r.discussionById(discussionId);
  if (!d || d.kind !== "verdict" || d.status !== "published") return false;
  const n = await r.recentOpenReports(d.id, new Date(Date.now() - AUTOLOCK_WINDOW_MS).toISOString());
  if (n < autolockThreshold()) return false;
  await r.updateDiscussion(d.id, { status: "locked", autoLocked: true, updatedAt: new Date().toISOString() });
  await audit("system", "auto_lock", d.id, `${n} reports in 30 min`);
  return true;
}

export function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

/* ───────────── Polls ───────────── */

export async function vote(userId: string | null, discussionId: string, optionId: string, channel: VoteChannel = "site"): Promise<PollResults> {
  const user = await requireUser(userId);
  const d = await getDiscussion(discussionId);
  if (!d || d.status === "pending" || d.status === "archived") throw new FanPulseError("not_found", "Poll not found.");
  if (d.status === "locked") throw new FanPulseError("locked", "Voting is closed on this discussion.");
  if (!d.poll.options.some((o) => o.id === optionId)) throw new FanPulseError("invalid", "Pick one of the choices.");
  // One counted vote per account per poll (F04). Re-voting changes the choice, never the count.
  const { created } = await repo().upsertVote(d.poll.id, user.id, optionId, channel === "embed" ? "embed" : "site");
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
  const [counts, myVote, ext] = await Promise.all([
    r.voteCounts(d.poll.id),
    viewerId ? r.voteOf(d.poll.id, viewerId) : Promise.resolve(null),
    r.externalCounts(d.poll.id),
  ]);
  const votes = d.poll.options.map((o) => counts[o.id] ?? 0);
  const pct = percentages(votes);
  return {
    pollId: d.poll.id,
    total: votes.reduce((a, b) => a + b, 0),
    options: d.poll.options.map((o, i) => ({ id: o.id, label: o.label, votes: votes[i], pct: pct[i] })),
    myVote,
    external: externalResults(d, ext),
  };
}

function externalResults(d: Discussion, rows: ExternalCount[]): ExternalResults[] {
  const byChannel = new Map<string, ExternalCount[]>();
  for (const x of rows) byChannel.set(x.channel, [...(byChannel.get(x.channel) ?? []), x]);
  return [...byChannel.entries()].map(([channel, list]) => {
    // Same option order as the poll; unmatched newsletter choices are grouped as "Other".
    const opts = d.poll.options.map((o) => ({ id: o.id, label: o.label, votes: list.filter((x) => x.optionId === o.id).reduce((a, x) => a + x.votes, 0) }));
    const other = list.filter((x) => x.optionId === "other").reduce((a, x) => a + x.votes, 0);
    if (other > 0) opts.push({ id: "other", label: "Other answers", votes: other });
    const pct = percentages(opts.map((o) => o.votes));
    return {
      channel,
      label: `Newsletter readers (${list[0].channelLabel})`,
      total: opts.reduce((a, o) => a + o.votes, 0),
      options: opts.map((o, i) => ({ ...o, pct: pct[i] })),
      syncedAt: list.reduce((a, x) => (x.syncedAt > a ? x.syncedAt : a), ""),
    };
  });
}

/** Where votes came from: FanPulse pages vs embeds in ES articles. */
export async function voteChannels(discussionId: string): Promise<Record<string, number>> {
  const d = await getDiscussion(discussionId);
  if (!d) throw new FanPulseError("not_found", "Poll not found.");
  return repo().voteChannelCounts(d.poll.id);
}

/* ───────────── Newsletter poll results (aggregates only) ───────────── */

export async function importNewsletterResults(
  actorId: string,
  discussionId: string,
  input: { channelLabel: string; externalPollId: string; choices: NewsletterChoice[]; choiceMap?: Record<string, string> },
): Promise<PollResults> {
  const actor = await requireEditor(actorId);
  const d = await getDiscussion(discussionId);
  if (!d) throw new FanPulseError("not_found", "Discussion not found.");
  const channelLabel = (input.channelLabel ?? "").trim().slice(0, 60);
  if (!channelLabel) throw new FanPulseError("invalid", "Name the newsletter (for example, The Huddle).");
  if (!input.choices?.length) throw new FanPulseError("invalid", "No poll choices found in that file.");
  const r = repo();
  const existing = (await r.newsletterLinks(d.id)).find((l) => l.externalPollId === input.externalPollId);
  const mapping = mapChoices(d.poll.options, input.choices, { ...(existing?.choiceMap ?? {}), ...(input.choiceMap ?? {}) });
  const channel = `newsletter:${channelLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  const now = new Date().toISOString();
  const rows: ExternalCount[] = input.choices.map((c) => ({
    pollId: d.poll.id, channel, channelLabel, externalPollId: input.externalPollId || "manual",
    optionId: mapping[c.id ?? c.label] ?? "other", label: c.label.slice(0, 120), votes: Math.max(0, Math.floor(Number(c.votes) || 0)), syncedAt: now,
  }));
  await r.replaceExternalCounts(d.poll.id, channel, rows);
  const link: NewsletterLink = { discussionId: d.id, externalPollId: input.externalPollId || "manual", channelLabel, choiceMap: mapping };
  await r.upsertNewsletterLink(link);
  await audit(actor.id, "newsletter_sync", d.id, `${channelLabel}: ${rows.reduce((a, x) => a + x.votes, 0)} votes`);
  return pollResults(d.id, actor.id);
}

export async function newsletterLinks(discussionId?: string) {
  return repo().newsletterLinks(discussionId);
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
      status: c.status, createdAt: c.createdAt, clarified: !!c.clarified && c.status === "visible", reactions: counts, myReactions: mine, isMine: own,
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
    // The "ES clarified" reply is pinned first.
    if (a.clarified !== b.clarified) return a.clarified ? -1 : 1;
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
  await maybeAutoLock(c.discussionId);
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

export async function moderateComment(actorId: string, commentId: string, action: "hide_comment" | "remove_comment" | "restore_comment" | "suspend_user" | "clarify_comment" | "unclarify_comment"): Promise<Comment> {
  const actor = await requireEditor(actorId);
  const r = repo();
  const c = await r.commentById(commentId);
  if (!c) throw new FanPulseError("not_found", "Comment not found.");
  if (action === "clarify_comment" || action === "unclarify_comment") {
    if (action === "clarify_comment" && c.status !== "visible") throw new FanPulseError("invalid", "Only a visible comment can be marked ES clarified.");
    await r.setClarified(c.discussionId, action === "clarify_comment" ? c.id : null);
    c.clarified = action === "clarify_comment";
    await audit(actor.id, action, c.id);
    return c;
  }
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

/* ───────────── Reader preferences (Phase 2c) ───────────── */

export async function setFavoriteTeam(userId: string | null, teamId: string | null): Promise<User> {
  const user = await requireUser(userId);
  if (teamId !== null && !getProvider().team(teamId)) throw new FanPulseError("invalid", "Pick one of the teams.");
  await repo().setUserPrefs(user.id, { favoriteTeamId: teamId });
  return (await repo().userById(user.id))!;
}

/** Weekly email digest is opt-in and separate from ES newsletters (PRD §11). */
export async function setDigestOptIn(userId: string | null, optIn: boolean): Promise<User> {
  const user = await requireUser(userId);
  await repo().setUserPrefs(user.id, { digestOptIn: !!optIn });
  return (await repo().userById(user.id))!;
}
