import type { Repo } from "./repo";
import type { AuditEntry, Comment, Discussion, ExternalCount, NewsletterLink, ReactionType, Report, User } from "./types";
import { seedDiscussions, STAFF_USER } from "./seed";

/**
 * In-memory backend: the zero-config demo and the fast test backend. Kept on
 * globalThis so dev hot reloads don't wipe it. Everything is lost on restart;
 * set DATABASE_URL to use Postgres instead.
 */
interface Mem {
  users: Map<string, User>;
  discussions: Map<string, Discussion>;
  votes: Map<string, { pollId: string; userId: string; optionId: string; channel: string }>;
  comments: Map<string, Comment>;
  reactions: Set<string>;
  reports: Map<string, Report>;
  follows: Set<string>;
  audit: AuditEntry[];
  idem: Map<string, { value: unknown; at: number }>;
  newsletter: Set<string>;
  external: ExternalCount[];
  links: NewsletterLink[];
}

const g = globalThis as unknown as { __fanpulseMem?: Mem };

function fresh(): Mem {
  const m: Mem = {
    users: new Map(), discussions: new Map(), votes: new Map(), comments: new Map(), reactions: new Set(),
    reports: new Map(), follows: new Set(), audit: [], idem: new Map(), newsletter: new Set(),
    external: [], links: [],
  };
  const staff = { ...STAFF_USER, createdAt: new Date().toISOString() };
  m.users.set(staff.id, staff);
  for (const d of seedDiscussions(staff.id)) m.discussions.set(d.id, d);
  return m;
}

function mem(): Mem {
  if (!g.__fanpulseMem) g.__fanpulseMem = fresh();
  return g.__fanpulseMem;
}

const clone = <T>(v: T): T => (v === undefined ? v : structuredClone(v));

export const memoryRepo: Repo = {
  kind: "memory",

  async userById(id) { return clone(mem().users.get(id) ?? null); },
  async userByEmail(email) { for (const u of mem().users.values()) if (u.email === email) return clone(u); return null; },
  async userByExternalId(x) { for (const u of mem().users.values()) if (u.externalId === x) return clone(u); return null; },
  async insertUser(u) { mem().users.set(u.id, clone(u)); return clone(u); },
  async setSuspended(id, s) { const u = mem().users.get(id); if (u) u.suspended = s; },

  async listDiscussions(statuses, gameId, kind) {
    return [...mem().discussions.values()]
      .filter((d) => statuses.includes(d.status) && (!gameId || d.gameId === gameId) && (!kind || d.kind === kind))
      .map(clone);
  },
  async discussionById(id) { return clone(mem().discussions.get(id) ?? null); },
  async discussionByQuestion(gameId, q, kind) {
    for (const d of mem().discussions.values()) if (d.kind === kind && d.gameId === gameId && d.question.toLowerCase() === q) return clone(d);
    return null;
  },
  async discussionBySignal(sig) { for (const d of mem().discussions.values()) if (d.signalId === sig) return clone(d); return null; },
  async insertDiscussion(d) { mem().discussions.set(d.id, clone(d)); },
  async updateDiscussion(id, patch) { const d = mem().discussions.get(id); if (d) Object.assign(d, patch); },
  async unfeatureGame(gameId) { for (const d of mem().discussions.values()) if (d.gameId === gameId) d.featured = false; },

  async upsertVote(pollId, userId, optionId, channel) {
    const key = `${pollId}:${userId}`;
    const created = !mem().votes.has(key);
    mem().votes.set(key, { pollId, userId, optionId, channel });
    return { created };
  },
  async voteChannelCounts(pollId) {
    const out: Record<string, number> = {};
    for (const v of mem().votes.values()) {
      if (v.pollId !== pollId || mem().users.get(v.userId)?.suspended) continue;
      out[v.channel] = (out[v.channel] ?? 0) + 1;
    }
    return out;
  },
  async voteCounts(pollId) {
    const out: Record<string, number> = {};
    for (const v of mem().votes.values()) {
      if (v.pollId !== pollId || mem().users.get(v.userId)?.suspended) continue;
      out[v.optionId] = (out[v.optionId] ?? 0) + 1;
    }
    return out;
  },
  async voteOf(pollId, userId) { return mem().votes.get(`${pollId}:${userId}`)?.optionId ?? null; },

  async insertComment(c) { mem().comments.set(c.id, clone(c)); },
  async commentById(id) { return clone(mem().comments.get(id) ?? null); },
  async updateComment(id, patch) { const c = mem().comments.get(id); if (c) Object.assign(c, clone(patch)); },
  async setClarified(discussionId, commentId) {
    for (const c of mem().comments.values()) if (c.discussionId === discussionId) c.clarified = c.id === commentId;
  },
  async commentsByDiscussion(id) { return [...mem().comments.values()].filter((c) => c.discussionId === id).map(clone); },
  async countVisibleComments(id) {
    let n = 0;
    for (const c of mem().comments.values()) if (c.discussionId === id && c.status === "visible") n++;
    return n;
  },
  async heldOrReportedComments() {
    const reported = new Set([...mem().reports.values()].filter((r) => r.status === "open").map((r) => r.commentId));
    return [...mem().comments.values()].filter((c) => c.status === "held" || reported.has(c.id)).map(clone);
  },

  async toggleReaction(commentId, userId, type) {
    const key = `${commentId}:${userId}:${type}`;
    const r = mem().reactions;
    if (r.has(key)) r.delete(key); else r.add(key);
  },
  async reactionsFor(ids) {
    const set = new Set(ids);
    const out: { commentId: string; userId: string; type: ReactionType }[] = [];
    for (const key of mem().reactions) {
      const [commentId, userId, type] = key.split(":") as [string, string, ReactionType];
      if (set.has(commentId)) out.push({ commentId, userId, type });
    }
    return out;
  },

  async openReportBy(commentId, reporterId) {
    for (const r of mem().reports.values()) if (r.commentId === commentId && r.reporterId === reporterId && r.status === "open") return clone(r);
    return null;
  },
  async insertReport(r) { mem().reports.set(r.id, clone(r)); },
  async openReports(ids) {
    const set = ids ? new Set(ids) : null;
    return [...mem().reports.values()].filter((r) => r.status === "open" && (!set || set.has(r.commentId))).map(clone);
  },
  async resolveReports(commentId) { for (const r of mem().reports.values()) if (r.commentId === commentId) r.status = "resolved"; },
  async recentOpenReports(discussionId, sinceIso) {
    const since = Date.parse(sinceIso);
    let n = 0;
    for (const r of mem().reports.values()) {
      if (r.status !== "open" || Date.parse(r.createdAt) < since) continue;
      if (mem().comments.get(r.commentId)?.discussionId === discussionId) n++;
    }
    return n;
  },

  async toggleFollow(userId, dId) {
    const key = `${userId}:${dId}`;
    const f = mem().follows;
    if (f.has(key)) { f.delete(key); return false; }
    f.add(key);
    return true;
  },
  async isFollowing(userId, dId) { return mem().follows.has(`${userId}:${dId}`); },

  async insertAudit(a) { mem().audit.unshift(clone(a)); },
  async listAudit(limit) { return mem().audit.slice(0, limit).map(clone); },

  async idemGet(key) { return clone(mem().idem.get(key)?.value); },
  async idemPut(key, value) {
    const existing = mem().idem.get(key);
    if (existing) return clone(existing.value);
    mem().idem.set(key, { value: clone(value), at: Date.now() });
    return clone(value);
  },
  async idemCleanup(olderThanMs) {
    const cutoff = Date.now() - olderThanMs;
    let n = 0;
    for (const [k, v] of mem().idem) if (v.at < cutoff) { mem().idem.delete(k); n++; }
    return n;
  },

  async addNewsletter(email) { mem().newsletter.add(email); },

  async replaceExternalCounts(pollId, channel, rows) {
    const m = mem();
    m.external = m.external.filter((x) => !(x.pollId === pollId && x.channel === channel)).concat(clone(rows));
  },
  async externalCounts(pollId) { return mem().external.filter((x) => x.pollId === pollId).map(clone); },
  async upsertNewsletterLink(link) {
    const m = mem();
    m.links = m.links.filter((l) => !(l.discussionId === link.discussionId && l.externalPollId === link.externalPollId)).concat(clone(link));
  },
  async newsletterLinks(discussionId) { return mem().links.filter((l) => !discussionId || l.discussionId === discussionId).map(clone); },

  async participation(discussionId, sinceIso) {
    const since = Date.parse(sinceIso);
    const d = mem().discussions.get(discussionId);
    let recentComments = 0, evidenceComments = 0;
    const authors = new Set<string>();
    for (const c of mem().comments.values()) {
      if (c.discussionId !== discussionId || c.status !== "visible") continue;
      if (Date.parse(c.createdAt) >= since) recentComments++;
      if (c.evidence) evidenceComments++;
      authors.add(c.authorId);
    }
    let votes = 0;
    if (d) for (const v of mem().votes.values()) if (v.pollId === d.poll.id) votes++;
    return { recentComments, evidenceComments, distinctAuthors: authors.size, votes };
  },

  async reset() { g.__fanpulseMem = fresh(); },
};
