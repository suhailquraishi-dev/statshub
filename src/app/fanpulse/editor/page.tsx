import type { Metadata } from "next";
import Link from "next/link";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { auditLog, commentCount, listDiscussions, moderationQueue, pollResults, verdictSourceHosts, voteChannels } from "@/lib/store/store";
import { findSignals } from "@/lib/stats/signals";
import { hostOf, pathFor } from "@/lib/server/view";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { CreateDiscussion, CreateVerdict, DiscussionActions, CommentActions, DistributionTools, RegeneratePuzzle, RunJobButton, SignalDraft } from "@/components/client/Editor";
import { editorPreview } from "@/lib/puzzle";
import { outboxForEditors } from "@/lib/digest";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Editor tools", robots: { index: false, follow: false } };

const TIME = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });

export default async function EditorPage() {
  await ensureStats();
  const user = await currentUser();
  if (!user || user.role !== "editor") {
    return (
      <>
        <SiteChrome user={user} current="editor" />
        <main id="main" className="fp-main">
          <div className="fp-container">
            <div className="fp-card fp-empty">
              <h1 className="fp-page-title fp-page-title--sm">Editor tools</h1>
              <p>{user ? "Your account doesn't have editor access." : "Sign in with an EssentiallySports email to use editor tools."}</p>
              <Link href="/fanpulse" className="fp-btn">Back to FanPulse</Link>
            </div>
          </div>
        </main>
      </>
    );
  }
  const p = getProvider();
  const [pending, liveRaw, queue] = await Promise.all([
    listDiscussions({ statuses: ["pending"], kind: "all" }),
    listDiscussions({ statuses: ["published", "locked"], kind: "all" }),
    moderationQueue(user.id),
  ]);
  const live = await Promise.all(liveRaw.map(async (d) => {
    const [poll, comments, channels] = await Promise.all([pollResults(d.id), commentCount(d.id), voteChannels(d.id)]);
    return { ...d, votes: poll.total, embedVotes: channels.embed ?? 0, newsletterVotes: poll.external.reduce((a, x) => a + x.total, 0), comments };
  }));
  const teamsList = p.teams().map((t) => ({ id: t.id, label: `${t.city} ${t.name}` }));
  const signals = findSignals(p).slice(0, 6);
  const log = await auditLog(user.id, 25);
  const [puzzleToday, puzzleTomorrow] = await editorPreview(user.id);
  const outbox = await outboxForEditors(user.id);
  const label = (gameId: string | null) => {
    if (!gameId) return "Verdict";
    const g = p.game(gameId)!;
    return `${p.team(g.awayTeamId)!.name} at ${p.team(g.homeTeamId)!.name}`;
  };
  const games = p.games().map((g) => ({ id: g.id, label: `Week ${g.week}: ${label(g.id)}` }));

  return (
    <>
      <SiteChrome user={user} current="editor" />
      <main id="main" className="fp-main">
        <div className="fp-container fp-stack">
          <div className="fp-hero">
            <p className="fp-eyebrow">Editorial</p>
            <h1 className="fp-page-title">Editor tools</h1>
            <p className="fp-lede">Approve questions, feature one per matchup, close discussions and review reported comments. Every action is logged.</p>
          </div>

          <section className="fp-card" aria-labelledby="queue-h">
            <div className="fp-section-head">
              <h2 id="queue-h" className="fp-section-title">Moderation queue</h2>
              <span className="fp-badge">{queue.length} to review</span>
            </div>
            {queue.length === 0 ? (
              <p className="fp-meta">Nothing to review. Reported and auto-held comments appear here, most severe first.</p>
            ) : (
              <ul className="fp-comments">
                {queue.map((q) => (
                  <li key={q.comment.id} className="fp-comment">
                    <div className="fp-comment__head">
                      <span className={`fp-badge ${q.severity === "high" ? "fp-badge--bad" : q.severity === "medium" ? "fp-badge--warn" : ""}`}>{q.severity === "high" ? "High" : q.severity === "medium" ? "Medium" : "Low"} priority</span>
                      <span className="fp-comment__author">{q.authorName}</span>
                      <span className="fp-meta">on “{q.discussionQuestion}” · {TIME.format(new Date(q.comment.createdAt))}</span>
                    </div>
                    <p className="fp-comment__body">{q.comment.body}</p>
                    <p className="fp-meta">
                      {q.comment.status === "held" ? "Held by the automatic screen. " : ""}
                      {q.reports.length > 0 && `Reports: ${q.reports.map((r) => r.reason).join(", ")}`}
                    </p>
                    <CommentActions commentId={q.comment.id} status={q.comment.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="fp-card" aria-labelledby="pending-h">
            <div className="fp-section-head">
              <h2 id="pending-h" className="fp-section-title">Waiting for approval</h2>
              <span className="fp-badge">{pending.length}</span>
            </div>
            {pending.length === 0 ? <p className="fp-meta">No drafts waiting. Create one below or start from a stat signal.</p> : (
              <ul className="fp-list">
                {pending.map((d) => (
                  <li key={d.id} className="fp-stack-sm">
                    <p style={{ fontWeight: 600 }}>{d.question}</p>
                    <p className="fp-meta">{label(d.gameId)} · {d.source === "signal" ? "From a stat signal" : "Written by an editor"} · Choices: {d.poll.options.map((o) => o.label).join(" / ")}</p>
                    {d.context && <p className="fp-meta">{d.context}</p>}
                    {d.kind === "verdict" && (
                      <ul className="fp-meta" style={{ margin: 0, paddingLeft: 20 }}>
                        {(d.facts ?? []).map((f, i) => <li key={i}>{f.text} (<a href={f.sourceUrl} target="_blank" rel="noreferrer">{hostOf(f.sourceUrl)}</a>)</li>)}
                        {d.sourceUrl && <li>Article: <a href={d.sourceUrl} target="_blank" rel="noreferrer">{d.sourceUrl}</a></li>}
                      </ul>
                    )}
                    <DiscussionActions id={d.id} status={d.status} featured={d.featured} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="fp-grid-2">
            <section className="fp-card" aria-labelledby="signals-h">
              <h2 id="signals-h" className="fp-section-title" style={{ marginBottom: 8 }}>Stat signals</h2>
              <p className="fp-meta" style={{ marginBottom: 12 }}>Notable changes between full season and last 5 games, found automatically. Drafts need your approval before anyone sees them.</p>
              {signals.length === 0 ? <p className="fp-meta">No notable changes right now.</p> : (
                <ul className="fp-list">
                  {signals.map((s) => <li key={s.id}><SignalDraft signal={s} matchupLabel={label(s.gameId)} /></li>)}
                </ul>
              )}
            </section>
            <section className="fp-card" aria-labelledby="create-h">
              <h2 id="create-h" className="fp-section-title" style={{ marginBottom: 12 }}>New question</h2>
              <CreateDiscussion games={games} />
            </section>
          </div>

          <section className="fp-card" aria-labelledby="verdict-h">
            <h2 id="verdict-h" className="fp-section-title" style={{ marginBottom: 8 }}>New verdict</h2>
            <p className="fp-meta" style={{ marginBottom: 12 }}>For a controversy fans are arguing about: a call, a fine, a decision. Link the ES article and give every fact a source.</p>
            <CreateVerdict teams={teamsList} hosts={verdictSourceHosts()} />
          </section>

          <section className="fp-card" aria-labelledby="live-h">
            <h2 id="live-h" className="fp-section-title" style={{ marginBottom: 12 }}>Live discussions</h2>
            <div className="fp-table-wrap" tabIndex={0} role="region" aria-label="Live discussions table (scrolls sideways)">
              <table className="fp-table">
                <thead><tr><th scope="col">Question</th><th scope="col">Matchup</th><th scope="col">Votes</th><th scope="col">Comments</th><th scope="col">Actions</th></tr></thead>
                <tbody>
                  {live.map((d) => (
                    <tr key={d.id}>
                      <td><Link href={pathFor(d)}>{d.question}</Link> {d.featured && <span className="fp-badge fp-badge--brand">Featured</span>} {d.status === "locked" && <span className="fp-badge">{d.autoLocked ? "Auto-locked: review" : "Closed"}</span>}</td>
                      <td>{label(d.gameId)}</td>
                      <td>{d.votes}{d.embedVotes > 0 && <span className="fp-meta"> ({d.embedVotes} via embeds)</span>}{d.newsletterVotes > 0 && <span className="fp-meta"> · {d.newsletterVotes} newsletter</span>}</td>
                      <td>{d.comments}</td>
                      <td><DiscussionActions id={d.id} status={d.status} featured={d.featured} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="fp-card" aria-labelledby="dist-h">
            <h2 id="dist-h" className="fp-section-title" style={{ marginBottom: 8 }}>Embeds and newsletter results</h2>
            <p className="fp-meta" style={{ marginBottom: 12 }}>Put a poll inside an ES article, or bring in the results of the same question from a newsletter poll.</p>
            <DistributionTools discussions={live.map((d) => ({ id: d.id, question: d.question, path: pathFor(d), options: d.poll.options }))} />
          </section>

          <div className="fp-grid-2">
            <section className="fp-card fp-stack-sm" aria-labelledby="puz-h">
              <h2 id="puz-h" className="fp-section-title fp-section-title--sm">Daily Huddle</h2>
              <p className="fp-meta">Built automatically from provider stats. Check tomorrow&apos;s before it opens at midnight Eastern.</p>
              {[{ label: "Today", p: puzzleToday }, { label: "Tomorrow", p: puzzleTomorrow }].map(({ label, p: z }) => (
                <div key={z.date} className="fp-stack-sm">
                  <h3 className="fp-card-title">{label}: #{z.number} ({z.date})</h3>
                  <ol className="fp-meta" style={{ margin: 0, paddingLeft: 20 }}>
                    {z.rounds.map((r, i) => <li key={i}>{r.metricLabel} ({r.periodLabel}): {r.a.label} {r.a.text} vs {r.b.label} {r.b.text}</li>)}
                  </ol>
                  {label === "Tomorrow" && <RegeneratePuzzle date={z.date} />}
                </div>
              ))}
            </section>
            <section className="fp-card fp-stack-sm" aria-labelledby="mail-h">
              <h2 id="mail-h" className="fp-section-title fp-section-title--sm">Weekly email</h2>
              <p className="fp-meta">Readers opt in on their account page. Emails wait in the outbox until an email service is connected.</p>
              <div className="fp-btn-row">
                <a className="fp-btn fp-btn--sm fp-btn--ghost" href="/api/v1/editor/digest-preview" target="_blank" rel="noreferrer">Preview my weekly email</a>
                <RunJobButton job="send-digests" label="Queue this week's emails" />
                <RunJobButton job="pickem-reminders" label="Queue pick'em reminders" />
              </div>
              <h3 className="fp-card-title">Outbox</h3>
              {outbox.length === 0 ? <p className="fp-meta">Nothing queued yet.</p> : (
                <ul className="fp-list">
                  {outbox.map((o) => <li key={o.id}><strong>{o.subject}</strong><div className="fp-meta">To {o.to} · {o.kind === "digest" ? "Weekly email" : "Pick'em reminder"} · {TIME.format(new Date(o.createdAt))} · {o.sentAt ? "Sent" : "Waiting"}</div></li>)}
                </ul>
              )}
            </section>
          </div>

          <section className="fp-card" aria-labelledby="log-h">
            <h2 id="log-h" className="fp-section-title" style={{ marginBottom: 12 }}>Action history</h2>
            {log.length === 0 ? <p className="fp-meta">No actions yet.</p> : (
              <div className="fp-table-wrap" tabIndex={0} role="region" aria-label="Action history table (scrolls sideways)">
                <table className="fp-table">
                  <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">Target</th></tr></thead>
                  <tbody>
                    {log.map((a) => (
                      <tr key={a.id}><td>{TIME.format(new Date(a.at))}</td><td>{a.actorName}</td><td>{a.action.replace(/_/g, " ")}{a.note ? ` (${a.note})` : ""}</td><td>{a.targetId}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
