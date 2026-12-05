import Link from "next/link";
import type { DiscussionCard as Card } from "@/lib/server/view";
import { discussionPath, matchupPath } from "@/lib/server/view";
import { Crest } from "./Team";
import { Chevron } from "./Chevron";
import { Icon } from "./Icon";

const DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "America/New_York" });

/** "12 min ago", "3 hr ago", "2 days ago"; older than a week, the date. */
function since(iso: string, now: number) {
  const mins = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} hr ago`;
  const d = Math.floor(h / 24);
  return d <= 7 ? `${d} day${d === 1 ? "" : "s"} ago` : DATE.format(new Date(iso));
}

/**
 * One fan question as an open editorial row: where it belongs, the question, what the numbers say,
 * the real vote and comment counts, when it was posted, one way in.
 */
export function DiscussionCardView({ card, showMatchup = true }: { card: Card; showMatchup?: boolean }) {
  const d = card.discussion;
  const lead = card.poll.total > 0 ? [...card.poll.options].sort((a, b) => b.votes - a.votes)[0] : null;
  const votes = card.poll.total;
  // eslint-disable-next-line react-hooks/purity -- server render time is the reference point
  const now = Date.now();
  return (
    <article className="fp-disc-card fp-disc-row">
      <div className="fp-disc-card__main">
        {(showMatchup || d.status === "locked") && (
          <p className="fp-disc-card__kicker">
            {showMatchup && (
              <Link href={matchupPath(card.game.id)} className="fp-disc-card__game">
                <span className="fp-logo-pair" aria-hidden="true">
                  <Crest team={card.away} size="xs" />
                  <Crest team={card.home} size="xs" />
                </span>
                {card.away.name} at {card.home.name} · Week {card.game.week}
              </Link>
            )}
            {d.status === "locked" && <span className="fp-disc-card__closed">Closed</span>}
          </p>
        )}
        <h3 className="fp-disc-card__q"><Link href={discussionPath(d)}>{d.question}</Link></h3>
        <p className="fp-disc-card__ctx">{d.context}</p>
        <ul className="fp-disc-card__meta">
          {lead && <li>Leading: <b>{lead.label}</b>, {lead.pct}%</li>}
          <li>{votes > 0 ? `${votes.toLocaleString("en-US")} vote${votes === 1 ? "" : "s"}` : "No votes yet"}</li>
          <li className="fp-disc-card__talk"><Icon name="discussion" size="sm" />{card.comments > 0 ? `${card.comments.toLocaleString("en-US")} comment${card.comments === 1 ? "" : "s"}` : "No comments yet"}</li>
          <li>Posted <time dateTime={d.createdAt}>{since(d.createdAt, now)}</time></li>
        </ul>
      </div>
      <Link href={discussionPath(d)} className="fp-link-chev fp-link-chev--tap fp-disc-card__go">
        {d.status === "locked" ? "Read fan comments" : card.comments > 0 ? "Join discussion" : "Write the first comment"}<span className="sr-only">: {d.question}</span> <Chevron />
      </Link>
    </article>
  );
}
