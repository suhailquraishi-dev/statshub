import type { League, OutboxItem, PickemPick, PickemTiebreak, Puzzle, PuzzlePlay, ReportCard, UserPrefs, AuditEntry, Comment, Discussion, DiscussionKind, DiscussionStatus, ExternalCount, NewsletterLink, ReactionType, Report, User, VoteChannel } from "./types";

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
  listDiscussions(statuses: DiscussionStatus[], gameId?: string, kind?: DiscussionKind): Promise<Discussion[]>;
  discussionById(id: string): Promise<Discussion | null>;
  /** Duplicate check: same game (or, for verdicts, gameId null) and same question. */
  discussionByQuestion(gameId: string | null, questionLower: string, kind: DiscussionKind): Promise<Discussion | null>;
  discussionBySignal(signalId: string): Promise<Discussion | null>;
  insertDiscussion(d: Discussion): Promise<void>;
  updateDiscussion(id: string, patch: Partial<Pick<Discussion, "status" | "featured" | "updatedAt" | "autoLocked" | "verdict">>): Promise<void>;
  unfeatureGame(gameId: string): Promise<void>;

  // votes: one row per (pollId, userId)
  upsertVote(pollId: string, userId: string, optionId: string, channel: VoteChannel): Promise<{ created: boolean }>;
  /** Votes per channel (site vs embed), excluding suspended accounts. */
  voteChannelCounts(pollId: string): Promise<Record<string, number>>;
  /** Counts per option, excluding suspended accounts. */
  voteCounts(pollId: string): Promise<Record<string, number>>;
  voteOf(pollId: string, userId: string): Promise<string | null>;

  // comments
  insertComment(c: Comment): Promise<void>;
  commentById(id: string): Promise<Comment | null>;
  updateComment(id: string, patch: Partial<Pick<Comment, "status" | "evidence">>): Promise<void>;
  /** Pin one comment as "ES clarified" for its discussion (null clears it). */
  setClarified(discussionId: string, commentId: string | null): Promise<void>;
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
  /** Open reports on any comment in the discussion created since the given time. */
  recentOpenReports(discussionId: string, sinceIso: string): Promise<number>;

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

  // external (newsletter) poll aggregates: no subscriber identities are stored
  replaceExternalCounts(pollId: string, channel: string, rows: ExternalCount[]): Promise<void>;
  externalCounts(pollId: string): Promise<ExternalCount[]>;
  upsertNewsletterLink(link: NewsletterLink): Promise<void>;
  newsletterLinks(discussionId?: string): Promise<NewsletterLink[]>;

  // participation for ranking
  participation(discussionId: string, sinceIso: string): Promise<{ recentComments: number; evidenceComments: number; distinctAuthors: number; votes: number }>;

  // ── Phase 2c ──
  setUserPrefs(userId: string, prefs: Partial<UserPrefs>): Promise<void>;
  digestUsers(): Promise<User[]>;
  followedDiscussionIds(userId: string): Promise<string[]>;

  upsertPick(p: PickemPick): Promise<void>;
  picksForUser(userId: string): Promise<PickemPick[]>;
  picksForWeek(weekKey: string): Promise<PickemPick[]>;
  allPicks(): Promise<PickemPick[]>;
  upsertTiebreak(t: PickemTiebreak): Promise<void>;
  tiebreaksForWeek(weekKey: string): Promise<PickemTiebreak[]>;

  insertLeague(l: League): Promise<boolean>; // false if the code is taken
  leagueByCode(code: string): Promise<League | null>;
  leagueById(id: string): Promise<League | null>;
  leaguesForUser(userId: string): Promise<League[]>;
  addLeagueMember(leagueId: string, userId: string): Promise<void>;
  removeLeagueMember(leagueId: string, userId: string): Promise<void>;
  leagueMemberIds(leagueId: string): Promise<string[]>;

  puzzleByDate(date: string): Promise<Puzzle | null>;
  /** First writer wins: returns the stored puzzle. */
  insertPuzzle(p: Puzzle): Promise<Puzzle>;
  replacePuzzle(p: Puzzle): Promise<void>;
  /** Returns false if the user already has a play for that date. */
  insertPlay(p: PuzzlePlay): Promise<boolean>;
  playsForUser(userId: string): Promise<PuzzlePlay[]>;

  upsertReportCard(c: ReportCard): Promise<void>;
  reportCards(gameId: string, teamId: string): Promise<ReportCard[]>;

  /** Returns false when an item with the same dedupe key exists. */
  insertOutbox(o: OutboxItem): Promise<boolean>;
  listOutbox(limit: number): Promise<OutboxItem[]>;

  /** Tests only: wipe and reseed. */
  reset(): Promise<void>;
}
