import Link from "next/link";
import type { VerdictCard as Card } from "@/lib/server/view";
import { hostOf, verdictPath } from "@/lib/server/view";
import { Crest } from "./Team";

export function VerdictCardView({ card }: { card: Card }) {
  const d = card.discussion;
  const lead = card.poll.total > 0 ? [...card.poll.options].sort((a, b) => b.votes - a.votes)[0] : null;
  const nl = card.poll.external.reduce((a, x) => a + x.total, 0);
  return (
    <article className="fp-disc-card fp-vcard">
      <p className="fp-vcard__kicker">
        {card.teams.length > 0 && <span className="fp-logo-pair" aria-hidden="true">{card.teams.map((t) => <Crest key={t.id} team={t} size="xs" />)}</span>}
        <span>Fan verdict{d.featured ? " | Featured" : ""}{d.status === "locked" ? " | Closed" : ""}</span>
      </p>
      <h3 className="fp-disc-card__q"><Link href={verdictPath(d)}>{d.question}</Link></h3>
      {d.facts?.[0] && <p className="fp-meta">{d.facts[0].text}</p>}
      <ul className="fp-meta-list">
        <li>{card.poll.total.toLocaleString("en-US")} FanPulse vote{card.poll.total === 1 ? "" : "s"}</li>
        {nl > 0 && <li>{nl.toLocaleString("en-US")} newsletter votes</li>}
        <li>{card.comments.toLocaleString("en-US")} comment{card.comments === 1 ? "" : "s"}</li>
        {lead && <li>Leading: {lead.label} ({lead.pct}%)</li>}
        {d.sourceUrl && <li>From {hostOf(d.sourceUrl)}</li>}
      </ul>
      <div><Link href={verdictPath(d)} className="fp-btn fp-btn--sm">Give your verdict</Link></div>
    </article>
  );
}
