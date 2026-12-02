import Link from "next/link";
import { MessageSquare } from "lucide-react";
import type { DiscussionCard as Card } from "@/lib/server/view";
import { discussionPath, matchupPath } from "@/lib/server/view";
import { Crest } from "./Team";
import { Chevron } from "./Chevron";
import { Icon } from "./Icon";

/** One fan question: where it belongs, the question, the real vote and comment counts, one way in. */
export function DiscussionCardView({ card, showMatchup = true }: { card: Card; showMatchup?: boolean }) {
  const d = card.discussion;
  const lead = card.poll.total > 0 ? [...card.poll.options].sort((a, b) => b.votes - a.votes)[0] : null;
  const votes = card.poll.total;
  return (
    <article className="fp-card fp-disc-card">
      <div className="fp-disc-card__kicker">
        <span className="fp-kicker"><Icon icon={MessageSquare} size="sm" /> Fan discussion</span>
        {showMatchup && (
          <Link href={matchupPath(card.game.id)} className="fp-disc-card__game">
            <span className="fp-logo-pair" aria-hidden="true">
              <Crest team={card.away} size="xs" />
              <Crest team={card.home} size="xs" />
            </span>
            {card.away.name} at {card.home.name} · Week {card.game.week}
          </Link>
        )}
        {d.status === "locked" && <span className="fp-badge">Closed</span>}
      </div>
      <h3 className="fp-disc-card__q"><Link href={discussionPath(d)}>{d.question}</Link></h3>
      <p className="fp-disc-card__ctx">{d.context}</p>
      {lead && (
        <div className="fp-disc-card__lead">
          <div className="fp-result__row"><span>Leading: <b>{lead.label}</b></span><strong>{lead.pct}%</strong></div>
          <div className="fp-result__bar" aria-hidden="true"><span style={{ width: `${lead.pct}%` }} /></div>
        </div>
      )}
      <div className="fp-disc-card__foot">
        <p className="fp-meta">
          {votes === 0 && card.comments === 0
            ? "No votes or comments yet. Be the first."
            : `${votes.toLocaleString()} vote${votes === 1 ? "" : "s"} · ${card.comments.toLocaleString()} comment${card.comments === 1 ? "" : "s"}`}
        </p>
        <Link href={discussionPath(d)} className="fp-btn fp-btn--sm">
          {d.status === "locked" ? "Read discussion" : "Join discussion"}<span className="sr-only">: {d.question}</span> <Chevron />
        </Link>
      </div>
    </article>
  );
}
