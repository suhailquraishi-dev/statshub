import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { currentUser } from "@/lib/server/session";
import { ensureStats } from "@/lib/data/provider";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { Icon, type IconName, type IconSize } from "@/components/Icon";
import { ICON_GROUPS, ICON_SIZES } from "@/components/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Icon showcase", robots: { index: false, follow: false } };

const COLOURS: [string, string][] = [
  ["Text (default)", "var(--es-ink)"],
  ["Secondary", "var(--es-ink-2)"],
  ["Muted (decorative)", "var(--fp-icon-muted)"],
  ["Action", "var(--fp-action)"],
  ["Good", "var(--es-good)"],
  ["Bad", "var(--es-bad)"],
  ["Warning", "var(--es-warn)"],
];

/** Development only: every approved icon, size, colour and state. Off in production unless FANPULSE_QA_ROUTES=1. */
export default async function IconShowcase() {
  if (process.env.NODE_ENV === "production" && process.env.FANPULSE_QA_ROUTES !== "1") notFound();
  await ensureStats();
  const user = await currentUser();
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <div className="fp-container fp-stack">
          <header className="fp-stack-sm">
            <h1 className="fp-page-title">Icon showcase</h1>
            <p>Every icon the site may use. Icons are Lucide outlines, asked for by meaning through <code>&lt;Icon name size&gt;</code>. One meaning, one icon.</p>
          </header>

          {Object.entries(ICON_GROUPS).map(([group, icons]) => (
            <section key={group} className="fp-stack-sm" aria-label={group}>
              <h2 className="fp-section-title fp-section-title--sm">{group}</h2>
              <ul className="fp-icons">
                {Object.entries(icons).map(([name, [, meaning]]) => (
                  <li key={name}>
                    <Icon name={name as IconName} size="nav" />
                    <code>{name}</code>
                    <span className="fp-meta">{meaning}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <section className="fp-stack-sm" aria-label="Sizes">
            <h2 className="fp-section-title fp-section-title--sm">Sizes and stroke</h2>
            <ul className="fp-icons__row">
              {(Object.entries(ICON_SIZES) as [IconSize, (typeof ICON_SIZES)[IconSize]][]).map(([size, s]) => (
                <li key={size}>
                  <Icon name="games" size={size} />
                  <code>{size}</code>
                  <span className="fp-meta">{s.px}px | stroke {s.stroke}</span>
                  <span className="fp-meta">{s.use}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="fp-stack-sm" aria-label="Colours">
            <h2 className="fp-section-title fp-section-title--sm">Colours</h2>
            <ul className="fp-icons__row">
              {COLOURS.map(([label, color]) => (
                <li key={label} style={{ color }}>
                  <Icon name="stats" size="lg" />
                  <span className="fp-meta">{label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="fp-stack-sm" aria-label="States">
            <h2 className="fp-section-title fp-section-title--sm">States</h2>
            <p className="fp-meta">Hover and keyboard focus show on the live buttons below. Important actions always keep their text label.</p>
            <div className="fp-btn-row">
              <button type="button" className="fp-btn"><Icon name="stats" />Default</button>
              <button type="button" className="fp-btn fp-btn--primary"><Icon name="check" />Primary</button>
              <button type="button" className="fp-btn fp-btn--ghost"><Icon name="copyLink" />Text button</button>
              <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost fp-react" aria-pressed="true"><Icon name="agree" size="sm" />Pressed</button>
              <button type="button" className="fp-btn fp-btn--sm fp-btn--ghost fp-react" aria-pressed="false"><Icon name="agree" size="sm" />Not pressed</button>
              <button type="button" className="fp-btn" disabled><Icon name="locked" />Disabled</button>
              <button type="button" className="fp-btn fp-icon-btn" aria-label="Close" title="Close"><Icon name="close" /></button>
            </div>
            <p className="fp-meta fp-meta--icon"><Icon name="venue" size="sm" />Metadata line with a small muted icon</p>
          </section>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
