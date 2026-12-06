import Link from "next/link";
import type { DiscussionCard as Card } from "@/lib/server/view";
import { discussionPath } from "@/lib/server/view";
import { Crest } from "./Team";
import { Chevron } from "./Chevron";
import { Icon } from "./Icon";

const DAY = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/New_York" });
const rec = (t: Card["home"]) => `${t.record.w}-${t.record.l}${t.record.t ? `-${t.record.t}` : ""}`;

/**
 * One fan question as a compact row (simplify brief, Dec 2026): the game and day, the question (the row's
 * one link), both records, one engagement line. No context paragraph, no repeated CTA, no zero counts.
 */
export function DiscussionCardView({ card, showMatchup = true }: { card: Card; showMatchup?: boolean }) {
  const d = card.discussion;
  const g = card.game;
  const votes = card.poll.total;
  const when = g.status === "final" ? "Final" : g.status === "postponed" ? "Postponed" : DAY.format(new Date(g.kickoff));
  const engagement = [
    votes > 0 ? `${votes.toLocaleString("en-US")} vote${votes === 1 ? "" : "s"}` : "",
    card.comments > 0 ? `${card.comments.toLocaleString("en-US")} comment${card.comments === 1 ? "" : "s"}` : "",
  ].filter(Boolean).join(" | ");
  return (
    <article className="fp-disc-card fp-disc-row">
      <div className="fp-disc-card__main">
        {showMatchup && (
          <p className="fp-disc-card__kicker">
            <span className="fp-logo-pair" aria-hidden="true"><Crest team={card.away} size="xs" /><Crest team={card.home} size="xs" /></span>
            <span>{card.away.name} at {card.home.name} | {when}</span>
            {d.status === "locked" && <span className="fp-disc-card__closed"><Icon name="locked" size="xs" />Closed</span>}
          </p>
        )}
        <h3 className="fp-disc-card__q"><Link href={discussionPath(d)} className="fp-disc-card__link">{d.question}</Link></h3>
        <p className="fp-disc-card__meta">
          <span>{card.away.abbr} {rec(card.away)} | {card.home.abbr} {rec(card.home)}</span>
          <span className="fp-disc-card__talk"><Icon name="discussion" size="sm" />{engagement || (d.status === "locked" ? "No comments" : "No votes yet")}</span>
        </p>
      </div>
      <Chevron className="fp-disc-card__chev" />
    </article>
  );
}
