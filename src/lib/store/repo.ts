import type { AuditEntry, Comment, Discussion, DiscussionStatus, ReactionType, Report, User } from "./types";

/**
 * Data primitives the store needs. Business rules live in store.ts; a backend
 * only reads and writes. Two implementations: memory.ts (zero-config demo and
 * tests) and postgres.ts (DATABASE_URL).
 */
export interface Repo {
  readonly kind: "memory" | "postgres";

  // users
  userById(id: string): Promise<User | null>;
  userByEmail(email: string): Promise<User | null>;
  userByExternalId(externalId: string): Promise<User | null>;
  insertUser(u: User): Promise<User>;
  setSuspended(userId: string, suspended: boolean): Promise<void>;

  // discussions (poll options are part of the discussion object)
  listDiscussions(statuses: DiscussionStatus[], gameId?: string): Promise<Discussion[]>;
  discussionById(id: string): Promise<Discussion | null>;
  discussionByQuestion(gameId: string, questionLower: string): Promise<Discussion | null>;
  discussionBySignal(signalId: string): Promise<Discussion | null>;
  insertDiscussion(d: Discussion): Promise<void>;
  updateDiscussion(id: string, patch: Partial<Pick<Discussion, "status" | "featured" | "updatedAt">>): Promise<void>;
  unfeatureGame(gameId: string): Promise<void>;

  // votes: one row per (pollId, userId)
  upsertVote(pollId: string, userId: string, optionId: string): Promise<{ created: boolean }>;
  /** Counts per option, excluding suspended accounts. */
  voteCounts(pollId: string): Promise<Record<string, number>>;
  voteOf(pollId: string, userId: string): Promise<string | null>;

  // comments
  insertComment(c: Comment): Promise<void>;
  commentById(id: string): Promise<Comment | null>;
  updateComment(id: string, patch: Partial<Pick<Comment, "status" | "evidence">>): Promise<void>;
  commentsByDiscussion(discussionId: string): Promise<Comment[]>;
  countVisibleComments(discussionId: string): Promise<number>;
  heldOrReportedComments(): Promise<Comment[]>;

  // reactions
  toggleReaction(commentId: string, userId: string, type: ReactionType): Promise<void>;
  reactionsFor(commentIds: string[]): Promise<{ commentId: string; userId: string; type: ReactionType }[]>;

  // reports
  openReportBy(commentId: string, reporterId: string): Promise<Report | null>;
  insertReport(r: Report): Promise<void>;
  openReports(commentIds?: string[]): Promise<Report[]>;
  resolveReports(commentId: string): Promise<void>;

  // follows
  toggleFollow(userId: string, discussionId: string): Promise<boolean>;
  isFollowing(userId: string, discussionId: string): Promise<boolean>;

  // audit
  insertAudit(a: AuditEntry): Promise<void>;
  listAudit(limit: number): Promise<AuditEntry[]>;

  // idempotency: first writer wins; returns the stored value
  idemGet(key: string): Promise<unknown | undefined>;
  idemPut(key: string, value: unknown): Promise<unknown>;
  idemCleanup(olderThanMs: number): Promise<number>;

  // newsletter
  addNewsletter(email: string): Promise<void>;

  // participation for ranking
  participation(discussionId: string, sinceIso: string): Promise<{ recentComments: number; evidenceComments: number; distinctAuthors: number; votes: number }>;

  /** Tests only: wipe and reseed. */
  reset(): Promise<void>;
}
