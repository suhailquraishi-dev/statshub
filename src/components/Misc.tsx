import Link from "next/link";
import type { Article } from "@/lib/data/types";
import { Chevron } from "./Chevron";

/** Breadcrumb trail with ES chevrons between steps. The last item is the current page. */
export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="fp-crumbs">
      <ol>
        {items.map((it, i) => (
          <li key={i}>
            {i > 0 && <Chevron />}
            {it.href ? <Link href={it.href}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Reserved-height ad slot so ads never shift the layout (PRD §13, §17). Renders only when ads are switched on
    (`FANPULSE_AD_SLOTS=1`): an empty placeholder box is noise. */
export function AdSlot({ wide }: { wide?: boolean }) {
  if (process.env.FANPULSE_AD_SLOTS !== "1") return null;
  return <aside className={`fp-ad${wide ? " fp-ad--wide" : ""}`} aria-label="Advertisement">Advertisement</aside>;
}

export function RelatedCoverage({ articles, sample = true }: { articles: Article[]; sample?: boolean }) {
  // An empty module is noise: show related coverage only when there is some.
  if (articles.length === 0) return null;
  return (
    <section className="fp-rail" aria-labelledby="related-title">
      <h2 id="related-title" className="fp-section-title fp-section-title--sm">Related coverage</h2>
      {articles.length === 0 ? (
        <p className="fp-meta">No related stories yet.</p>
      ) : (
        <ul className="fp-list">
          {articles.map((a) => (
            <li key={a.id}><a href={a.url}>{a.title}</a></li>
          ))}
        </ul>
      )}
      {sample && <p className="fp-hint" style={{ marginTop: 12 }}>Sample headlines. Live builds pull matching EssentiallySports stories.</p>}
    </section>
  );
}
