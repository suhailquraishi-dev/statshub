import type { Period } from "@/lib/data/types";
import type { EvidenceSnapshot } from "@/lib/stats/evidence";

export type Role = "fan" | "editor";

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: Role;
  createdAt: string;
  suspended: boolean;
  /** Id from an external identity provider (ES SSO), when signed in that way. */
  externalId?: string;
  favoriteTeamId?: string | null;
  digestOptIn?: boolean;
}

export type DiscussionStatus = "pending" | "published" | "locked" | "archived";

export interface PollOption {
  id: string;
  label: string;
}

export interface Poll {
  id: string;
  discussionId: string;
  options: PollOption[];
}

export type DiscussionKind = "matchup" | "verdict";

/** A cited fact shown under a verdict. Every fact carries its source (no unsourced claims). */
export interface VerdictFact {
  text: string;
  sourceUrl: string;
}

export interface Discussion {
  id: string;
  slug: string;
  /** "matchup": a question tied to a game. "verdict": a fan jury on a controversy (PRD Phase 2, C1). */
  kind: DiscussionKind;
  /** Set for matchup questions; null for verdicts not tied to one game. */
  gameId: string | null;
  /** Verdicts: the ES article the controversy comes from. */
  sourceUrl?: string;
  facts?: VerdictFact[];
  teamIds?: string[];
  /** Set when the report threshold locked it automatically. */
  autoLocked?: boolean;
  question: string;
  /** Data-backed framing: what the numbers say, with period and sample. */
  context: string;
  statCodes: string[];
  period: Period;
  status: DiscussionStatus;
  featured: boolean;
  source: "editor" | "signal";
  /** For signal-generated drafts: the signal id, so a job never drafts the same signal twice. */
  signalId?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  poll: Poll;
  /** Editor's short postgame answer to the question, written after the game. */
  verdict?: { text: string; by: string; at: string };
}

export type CommentStatus = "visible" | "held" | "hidden" | "removed";
export type ReactionType = "agree" | "good_point";

export interface Comment {
  id: string;
  discussionId: string;
  parentId: string | null;
  authorId: string;
  body: string;
  evidence?: EvidenceSnapshot;
  status: CommentStatus;
  createdAt: string;
  /** Pinned by an editor as the factual clarification for the thread (one per discussion). */
  clarified?: boolean;
}

export interface Report {
  id: string;
  commentId: string;
  reporterId: string;
  reason: string;
  createdAt: string;
  status: "open" | "resolved";
}

export type ModerationActionType =
  | "approve_discussion" | "feature" | "unfeature" | "lock" | "unlock" | "archive"
  | "hide_comment" | "remove_comment" | "restore_comment" | "resolve_report" | "suspend_user"
  | "clarify_comment" | "unclarify_comment" | "auto_lock" | "newsletter_sync" | "regenerate_puzzle" | "create_league" | "verdict";

export interface AuditEntry {
  id: string;
  actorId: string;
  action: ModerationActionType | "create_discussion" | "vote" | "comment" | "report";
  targetId: string;
  note?: string;
  at: string;
}

/** Public, display-safe view of a comment. Never includes the author's email. */
export interface CommentView {
  id: string;
  parentId: string | null;
  authorName: string;
  authorIsStaff: boolean;
  body: string;
  evidence?: EvidenceSnapshot & { state: "current" | "superseded" };
  status: CommentStatus;
  createdAt: string;
  clarified: boolean;
  reactions: Record<ReactionType, number>;
  myReactions: ReactionType[];
  isMine: boolean;
}

export type VoteChannel = "site" | "embed";

/** Aggregated votes from outside FanPulse (newsletter polls). Never merged into the one-per-account total. */
export interface ExternalResults {
  channel: string; // e.g. "newsletter:The Huddle"
  label: string; // "Newsletter readers (The Huddle)"
  total: number;
  options: { id: string; label: string; votes: number; pct: number }[];
  syncedAt: string;
}

export interface PollResults {
  pollId: string;
  total: number;
  options: { id: string; label: string; votes: number; pct: number }[];
  myVote: string | null;
  external: ExternalResults[];
}

export interface ExternalCount {
  pollId: string;
  channel: string;
  channelLabel: string;
  externalPollId: string;
  /** FanPulse option id, or "other" for a newsletter choice with no matching option. */
  optionId: string;
  label: string;
  votes: number;
  syncedAt: string;
}

export interface NewsletterLink {
  discussionId: string;
  externalPollId: string;
  channelLabel: string; // newsletter name, e.g. "The Huddle"
  /** beehiiv choice id -> FanPulse option id (or "other"). */
  choiceMap: Record<string, string>;
}

/* ───────────── Phase 2c: habit features ───────────── */

export interface UserPrefs {
  favoriteTeamId: string | null;
  digestOptIn: boolean;
}

export interface PickemPick {
  userId: string;
  gameId: string;
  weekKey: string; // e.g. "2026-w12"
  teamId: string;
  createdAt: string;
  updatedAt: string;
}

export interface PickemTiebreak {
  userId: string;
  weekKey: string;
  total: number;
  updatedAt: string;
}

export interface League {
  id: string;
  name: string;
  code: string; // 6 chars, A-Z (no I/O) and 2-9
  ownerId: string;
  createdAt: string;
}

export interface PuzzleSide {
  teamId: string;
  label: string;
  value: number;
  text: string; // formatted value
}

export interface PuzzleRound {
  metricCode: string;
  metricLabel: string;
  meaning: string;
  period: "season" | "last5";
  periodLabel: string;
  a: PuzzleSide;
  b: PuzzleSide;
  /** Which side has the higher number. */
  answer: "a" | "b";
}

export interface Puzzle {
  date: string; // YYYY-MM-DD (US Eastern)
  number: number;
  rounds: PuzzleRound[];
  ingestedAt: string; // provider data time the numbers were taken from
  regenerated: number; // how many times an editor regenerated it
}

export interface PuzzlePlay {
  userId: string;
  date: string;
  score: number;
  answers: ("a" | "b")[];
  completedAt: string;
}

export type Grade = 0 | 1 | 2 | 3 | 4; // F, D, C, B, A

export interface ReportCard {
  gameId: string;
  teamId: string;
  userId: string;
  offense: Grade;
  defense: Grade;
  coaching: Grade;
  overall: Grade;
  updatedAt: string;
}

export interface OutboxItem {
  id: string;
  userId: string;
  kind: "digest" | "pickem_reminder";
  dedupeKey: string; // one per user per kind per week
  toEmail: string;
  subject: string;
  html: string;
  text: string;
  createdAt: string;
  sentAt: string | null;
}
