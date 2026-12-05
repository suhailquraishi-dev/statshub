"use client";

import { etFormatter } from "@/lib/time";
import { useEffect, useRef, useState } from "react";
import type { CommentView, ReactionType } from "@/lib/store/types";
import type { EvidenceRequest, EvidenceSnapshot } from "@/lib/stats/evidence";
import { api, ApiError, newKey } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { Icon } from "../Icon";
import { useAuth } from "./AuthProvider";
import { EvidenceBuilder, EvidenceCard, type EvidenceOptions } from "./Evidence";
import { NewsletterCard } from "./Newsletter";
import { USE_STAT_EVENT, type UseStatDetail } from "./Stats";

type Sort = "newest" | "oldest" | "top";
const REASONS = ["Spam", "Abuse or harassment", "False information", "Off topic", "Other"];
// Fixed zone so server and browser render the same text (no hydration mismatch); ES readers are US-based.
const TIME = etFormatter({ month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

function Composer({
  discussionId, gameId, parentId, evidenceOpts, onPosted, onCancel, autoFocus, preset,
}: {
  discussionId: string; gameId: string; parentId?: string; evidenceOpts: EvidenceOptions;
  onPosted: (c: CommentView) => void; onCancel?: () => void; autoFocus?: boolean;
  /** A stat picked elsewhere on the page ("Use this stat in my reply"); `n` makes each pick unique. */
  preset?: (UseStatDetail & { n: number }) | null;
}) {
  const { user, requireAuth } = useAuth();
  const [text, setText] = useState("");
  const [building, setBuilding] = useState(false);
  const [evidence, setEvidence] = useState<{ req: EvidenceRequest; snap: EvidenceSnapshot } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const key = useRef(newKey());
  const id = `cmp-${parentId ?? "root"}`;
  const box = useRef<HTMLTextAreaElement>(null);

  // Attach the picked stat: values are always rebuilt on the server, never taken from the page.
  useEffect(() => {
    if (!preset || !user) return;
    let cancelled = false;
    const req: EvidenceRequest = { kind: "team", metricCode: preset.metricCode, period: preset.period, season: evidenceOpts.season, entityIds: evidenceOpts.defaultTeams, contextGameId: evidenceOpts.gameId };
    api<{ preview: EvidenceSnapshot }>("/api/v1/evidence/preview", { body: req })
      .then(({ preview }) => {
        if (cancelled) return;
        setEvidence({ req, snap: preview });
        setBuilding(false);
        setError("");
        box.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        box.current?.focus({ preventScroll: true });
      })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Couldn't attach that stat. Try again."); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preset?.n, user?.id]);

  if (!user) {
    return (
      <div className="fp-callout fp-btn-row" style={{ justifyContent: "space-between" }}>
        <span>{parentId ? "Sign in to reply." : <><b>Have a take?</b> Sign in to join the discussion. Other fans see your display name, never your email.</>}</span>
        <button className="fp-btn fp-btn--primary" type="button" onClick={() => requireAuth("Sign in to join the discussion. Other fans see your display name, never your email.")}><Icon name="signIn" />Sign in to comment</button>
      </div>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (text.trim().length < 2) { setError("Write a comment before posting."); return; }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { comment } = await api<{ comment: CommentView }>(`/api/v1/discussions/${discussionId}/comments`, {
        body: { body: text, parentId, evidence: evidence?.req }, idempotencyKey: key.current,
      });
      key.current = newKey();
      setText("");
      setEvidence(null);
      track(parentId ? "reply_published" : "comment_published", { matchup: gameId, discussion: discussionId, has_evidence: !!comment.evidence, auth: "signed_in" });
      if (comment.evidence) track("stat_attached", { matchup: gameId, discussion: discussionId, metric: comment.evidence.metricCode });
      setNotice(comment.status === "held" ? "Thanks. Your comment will appear after a moderator reviews it." : parentId ? "" : "Your comment has been posted.");
      onPosted(comment);
    } catch (err) {
      setError(`${err instanceof ApiError ? err.message : "We couldn't post your comment."} Your text has been kept, so you can try again.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="fp-stack-sm" noValidate>
      {!parentId && <p className="fp-guideline">Keep it about the play, not the person.</p>}
      <div className="fp-field">
        <label htmlFor={id} className={parentId ? "sr-only" : "fp-label"}>{parentId ? "Your reply" : `Your take, ${user.displayName}`}</label>
        <textarea
          id={id} ref={box} className="fp-textarea" value={text} maxLength={2000} autoFocus={autoFocus}
          onChange={(e) => { setText(e.target.value); setError(""); setNotice(""); }}
          placeholder={parentId ? "Reply with your reasoning" : "Their pass rush has been better lately, and here's why…"}
          aria-invalid={!!error || undefined} aria-describedby={`${id}-hint${error ? ` ${id}-err` : ""}`}
        />
        <span id={`${id}-hint`} className="fp-hint">{2000 - text.length} characters left. Keep it civil; disagreements are welcome.</span>
      </div>
      {evidence && (
        <div className="fp-stack-sm">
          <EvidenceCard snap={evidence.snap} preview />
          <div><button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => setEvidence(null)}>Remove stat</button></div>
        </div>
      )}
      {building && !evidence && (
        <EvidenceBuilder opts={evidenceOpts} onAttach={(req, snap) => { setEvidence({ req, snap }); setBuilding(false); }} onCancel={() => setBuilding(false)} />
      )}
      {error && <p id={`${id}-err`} className="fp-error" role="alert">{error}</p>}
      <p className={notice ? "fp-confirm" : "sr-only"} role="status">{notice && <><Icon name="correct" size="sm" />{notice}</>}</p>
      <div className="fp-btn-row">
        <button type="submit" className="fp-btn fp-btn--primary" disabled={busy} aria-busy={busy || undefined}>{busy ? (parentId ? "Posting your reply…" : "Posting your comment…") : parentId ? "Post reply" : "Post comment"}</button>
        {!evidence && !building && (
          <button type="button" className="fp-btn" onClick={() => setBuilding(true)}>
            Add a stat
          </button>
        )}
        {onCancel && <button type="button" className="fp-btn fp-btn--ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

function CommentItem({
  c, replies, discussionId, gameId, locked, evidenceOpts, onChange, onPosted, onRefresh,
}: {
  c: CommentView; replies: CommentView[]; discussionId: string; gameId: string; locked: boolean; evidenceOpts: EvidenceOptions;
  onChange: (c: CommentView) => void; onPosted: (c: CommentView) => void; onRefresh: () => void;
}) {
  const { requireAuth, user } = useAuth();
  const isEditor = user?.role === "editor";
  async function toggleClarified() {
    try {
      await api(`/api/v1/editor/comments/${c.id}`, { body: { action: c.clarified ? "unclarify_comment" : "clarify_comment" } });
      onRefresh();
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "That didn't work. Try again.");
    }
  }
  const [replying, setReplying] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const [msg, setMsg] = useState("");
  const muted = c.status !== "visible";

  function react(type: ReactionType) {
    requireAuth("Sign in to react to comments.", async () => {
      try {
        const { comment } = await api<{ comment: CommentView }>(`/api/v1/comments/${c.id}/reactions`, { body: { type } });
        onChange(comment);
      } catch (err) {
        setMsg(err instanceof ApiError ? err.message : "That didn't work. Try again.");
      }
    });
  }

  async function sendReport(reason: string) {
    try {
      await api("/api/v1/reports", { body: { commentId: c.id, reason } });
      setReported(true);
      setReporting(false);
      track("report_submitted", { matchup: gameId, discussion: discussionId, reason });
    } catch (err) {
      setMsg(err instanceof ApiError ? err.message : "Report failed. Try again.");
    }
  }

  return (
    <li className={`fp-comment${muted ? " fp-comment--muted" : ""}${c.clarified ? " fp-comment--clarified" : ""}`}>
      {c.clarified && <p className="fp-clarified"><Icon name="verified" size="sm" /> ES clarified: an editor pinned this reply because it answers a factual question.</p>}
      <div className="fp-comment__head">
        <span className="fp-comment__author">{c.authorName}</span>
        {c.authorIsStaff && <span className="fp-badge fp-badge--brand">ES staff</span>}
        {c.isMine && c.status === "held" && <span className="fp-badge fp-badge--warn">Waiting for review</span>}
        <span className="fp-meta"><time dateTime={c.createdAt}>{TIME.format(new Date(c.createdAt))}</time></span>
      </div>
      <p className="fp-comment__body">{c.body}</p>
      {c.evidence && <EvidenceCard snap={c.evidence} state={c.evidence.state} />}
      {c.status === "visible" && (
        <div className="fp-comment__actions">
          <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost fp-react" aria-pressed={c.myReactions.includes("agree")} onClick={() => react("agree")}>
            <Icon name="agree" size="sm" />Agree{c.reactions.agree ? ` · ${c.reactions.agree}` : ""}
          </button>
          <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost fp-react" aria-pressed={c.myReactions.includes("good_point")} onClick={() => react("good_point")}>
            <Icon name="goodPoint" size="sm" />Good point{c.reactions.good_point ? ` · ${c.reactions.good_point}` : ""}
          </button>
          {!locked && !c.parentId && (
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" aria-expanded={replying} onClick={() => requireAuth("Sign in to reply.", () => setReplying((r) => !r))}>Reply</button>
          )}
          {!c.isMine && !reported && (
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" aria-expanded={reporting} onClick={() => requireAuth("Sign in to report a comment.", () => setReporting((r) => !r))}>Report</button>
          )}
          {reported && <span className="fp-meta" role="status" style={{ alignSelf: "center", paddingLeft: 12 }}>Reported. A moderator will review it.</span>}
          {isEditor && (
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={toggleClarified}>{c.clarified ? "Unpin ES clarified" : "Mark ES clarified"}</button>
          )}
        </div>
      )}
      {reporting && (
        <div className="fp-callout fp-stack-sm" role="group" aria-label="Why are you reporting this comment?">
          <p style={{ fontWeight: 600 }}>Why are you reporting this?</p>
          <div className="fp-btn-row">
            {REASONS.map((r) => <button key={r} type="button" className="fp-btn fp-btn--sm" onClick={() => sendReport(r)}>{r}</button>)}
            <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost" onClick={() => setReporting(false)}>Cancel</button>
          </div>
        </div>
      )}
      {msg && <p className="fp-error" role="alert">{msg}</p>}
      {replying && (
        <Composer discussionId={discussionId} gameId={gameId} parentId={c.id} evidenceOpts={evidenceOpts} autoFocus
          onPosted={(r) => { onPosted(r); setReplying(false); }} onCancel={() => setReplying(false)} />
      )}
      {replies.length > 0 && (
        <ul className="fp-comments fp-comments--replies" aria-label={`Replies to ${c.authorName}`}>
          {replies.map((r) => (
            <CommentItem key={r.id} c={r} replies={[]} discussionId={discussionId} gameId={gameId} locked={locked} evidenceOpts={evidenceOpts} onChange={onChange} onPosted={onPosted} onRefresh={onRefresh} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function Conversation({
  discussionId, gameId, initial, locked, evidenceOpts,
}: { discussionId: string; gameId: string; initial: CommentView[]; locked: boolean; evidenceOpts: EvidenceOptions }) {
  const [comments, setComments] = useState(initial);
  const [sort, setSort] = useState<Sort>("newest");
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(false);
  const [posted, setPosted] = useState(false);
  const [preset, setPreset] = useState<(UseStatDetail & { n: number }) | null>(null);
  const { requireAuth } = useAuth();

  useEffect(() => {
    if (locked) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<UseStatDetail>).detail;
      requireAuth("Sign in to reply with this stat.", () => setPreset({ ...d, n: Date.now() }));
    };
    window.addEventListener(USE_STAT_EVENT, on);
    return () => window.removeEventListener(USE_STAT_EVENT, on);
  }, [locked, requireAuth]);

  async function changeSort(s: Sort) {
    setSort(s);
    setLoading(true);
    try {
      const d = await api<{ comments: CommentView[] }>(`/api/v1/discussions/${discussionId}?sort=${s}`);
      setComments(d.comments);
      setLoadError("");
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Couldn't load comments.");
    } finally {
      setLoading(false);
    }
  }

  const upsert = (c: CommentView) => setComments((list) => (list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [c, ...list]));
  const top = comments.filter((c) => !c.parentId);
  const repliesOf = (id: string) => comments.filter((c) => c.parentId === id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const visibleCount = comments.filter((c) => c.status === "visible").length;

  return (
    <div className="fp-stack-sm">
      <div className="fp-section-head" style={{ marginBottom: 0 }}>
        <h2 className="fp-section-title fp-conv__title fp-anchor" id="conversation">Fan discussion <span className="fp-conv__count">{visibleCount} comment{visibleCount === 1 ? "" : "s"}</span></h2>
        <div className="fp-field fp-field--inline">
          <label htmlFor={`sort-${discussionId}`} className="fp-label">Sort</label>
          <select id={`sort-${discussionId}`} className="fp-select" value={sort} onChange={(e) => changeSort(e.target.value as Sort)} style={{ width: "auto" }}>
            <option value="newest">Newest first</option>
            <option value="top">Most helpful</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>
      {locked ? (
        <p className="fp-alert fp-alert--warn" role="status">An editor has closed this discussion to new comments. You can still read it.</p>
      ) : (
        <Composer discussionId={discussionId} gameId={gameId} evidenceOpts={evidenceOpts} preset={preset} onPosted={(c) => { upsert(c); setPosted(true); setPreset(null); }} />
      )}
      {posted && <NewsletterCard context="comment" />}
      {loadError && (
        <div className="fp-alert fp-alert--bad fp-btn-row" role="alert" style={{ justifyContent: "space-between" }}>
          <span>{loadError}</span>
          <button type="button" className="fp-btn fp-btn--sm" onClick={() => changeSort(sort)}>Try again</button>
        </div>
      )}
      {loading && (
        <div className="fp-stack-sm" aria-busy="true">
          <p className="sr-only" role="status">Loading comments…</p>
          {[0, 1, 2].map((i) => <span key={i} className="fp-skeleton fp-skeleton--line" style={{ height: 72 }} aria-hidden="true" />)}
        </div>
      )}
      {loading ? null : top.length === 0 ? (
        <div className="fp-empty">
          <p className="fp-empty__title">No comments yet</p>
          <p>{locked ? "This discussion closed before anyone commented." : "Be the first to share your thoughts on this matchup. You can add a stat to back up your take."}</p>
        </div>
      ) : (
        <ul className="fp-comments">
          {top.map((c) => (
            <CommentItem key={c.id} c={c} replies={repliesOf(c.id)} discussionId={discussionId} gameId={gameId} locked={locked} evidenceOpts={evidenceOpts} onChange={upsert} onPosted={upsert} onRefresh={() => changeSort(sort)} />
          ))}
        </ul>
      )}
    </div>
  );
}

export function FollowButton({ discussionId, initial, postgame }: { discussionId: string; initial: boolean; postgame?: boolean }) {
  const { requireAuth } = useAuth();
  const [following, setFollowing] = useState(initial);
  const [msg, setMsg] = useState("");
  function toggle() {
    requireAuth("Sign in to follow this discussion.", async () => {
      try {
        const r = await api<{ following: boolean }>("/api/v1/follows", { body: { discussionId } });
        setFollowing(r.following);
        setMsg(r.following ? (postgame ? "Following. The postgame answer will show here." : "Following.") : "Unfollowed.");
        if (r.following) track("discussion_followed", { discussion: discussionId });
      } catch (err) {
        setMsg(err instanceof ApiError ? err.message : "That didn't work. Try again.");
      }
    });
  }
  return (
    <span className="fp-btn-row">
      <button type="button" className="fp-btn fp-btn--sm" aria-pressed={following} onClick={toggle}>{following ? "Following" : postgame ? "Follow for the postgame answer" : "Follow discussion"}</button>
      <span className="fp-meta" role="status">{msg}</span>
    </span>
  );
}
