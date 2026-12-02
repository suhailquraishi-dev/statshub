"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "../Icon";
import { Chevron } from "../Chevron";
import { useAuth } from "./AuthProvider";

/** Main sections. A link is current for its own page and the pages under it. */
const MAIN: { href: string; label: string; icon: IconName; under: string[] }[] = [
  { href: "/fanpulse", label: "Games", icon: "games", under: ["/fanpulse/nfl/matchups"] },
  { href: "/fanpulse/nfl/discussions", label: "Fan discussions", icon: "discussions", under: ["/fanpulse/verdicts"] },
  { href: "/fanpulse/nfl/teams", label: "Teams", icon: "teams", under: [] },
  { href: "/fanpulse/nfl/standings", label: "Standings", icon: "standings", under: [] },
];
/** Activities and reference pages: one step back from the main sections. */
const MORE: { href: string; label: string; icon: IconName }[] = [
  { href: "/fanpulse/daily", label: "Daily Huddle puzzle", icon: "puzzle" },
  { href: "/fanpulse/picks", label: "Sunday Six picks", icon: "picks" },
  { href: "/fanpulse/verdicts", label: "Fan verdicts", icon: "verdict" },
  { href: "/fanpulse/glossary", label: "What the stats mean", icon: "glossary" },
];

function isCurrent(path: string, l: (typeof MAIN)[number]) {
  if (l.href === "/fanpulse") return path === "/fanpulse" || l.under.some((u) => path.startsWith(u));
  return path === l.href || path.startsWith(`${l.href}/`) || l.under.some((u) => path.startsWith(u));
}

/**
 * Site navigation. Wide screens: links in the header with a "More" menu.
 * Narrow screens: one "Menu" button that opens every link as a full-width row.
 */
export function SiteNav() {
  const path = usePathname() ?? "";
  const [open, setOpen] = useState(false);
  const more = useRef<HTMLDetailsElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const { user, signOut } = useAuth();

  // Close on navigation, on Escape (focus returns to the control) and on a click outside the "More" menu.
  useEffect(() => { setOpen(false); if (more.current) more.current.open = false; }, [path]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (more.current?.open) { more.current.open = false; more.current.querySelector("summary")?.focus(); }
      setOpen((was) => { if (was) button.current?.focus(); return false; });
    };
    const onClick = (e: MouseEvent) => {
      if (more.current?.open && !more.current.contains(e.target as Node)) more.current.open = false;
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("click", onClick); };
  }, []);

  const moreCurrent = MORE.some((l) => path.startsWith(l.href)) && !path.startsWith("/fanpulse/verdicts");

  return (
    <>
      <nav className="fp-nav" aria-label="Main">
        <ul>
          {MAIN.map((l) => (
            <li key={l.href}><Link href={l.href} aria-current={isCurrent(path, l) ? "page" : undefined}>{l.label}</Link></li>
          ))}
          <li>
            <details className="fp-menu" ref={more}>
              <summary className={`fp-nav__more${moreCurrent ? " is-current" : ""}`}>More <Chevron direction="down" /></summary>
              <div className="fp-menu__panel fp-menu__panel--left">
                {MORE.map((l) => (
                  <Link key={l.href} href={l.href} className="fp-menu__item" aria-current={path.startsWith(l.href) ? "page" : undefined}><Icon name={l.icon} />{l.label}</Link>
                ))}
              </div>
            </details>
          </li>
        </ul>
      </nav>

      <button ref={button} type="button" className="fp-btn fp-btn--sm fp-navm__btn" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}>
        <Icon name={open ? "close" : "menu"} /> {open ? "Close" : "Menu"}
      </button>
      <nav id={panelId} className="fp-navm" aria-label="Main menu" hidden={!open}>
        <ul>
          {MAIN.map((l) => (
            <li key={l.href}><Link href={l.href} aria-current={isCurrent(path, l) ? "page" : undefined} onClick={() => setOpen(false)}><Icon name={l.icon} size="nav" />{l.label}<Chevron /></Link></li>
          ))}
        </ul>
        <p className="fp-navm__label">More</p>
        <ul>
          {MORE.map((l) => (
            <li key={l.href}><Link href={l.href} aria-current={path.startsWith(l.href) ? "page" : undefined} onClick={() => setOpen(false)}><Icon name={l.icon} size="nav" />{l.label}<Chevron /></Link></li>
          ))}
          {user && <li><Link href="/fanpulse/account" aria-current={path.startsWith("/fanpulse/account") ? "page" : undefined} onClick={() => setOpen(false)}><Icon name="profile" size="nav" />My account<Chevron /></Link></li>}
          {user && <li><button type="button" className="fp-navm__out" onClick={() => { setOpen(false); signOut(); }}><Icon name="signOut" size="nav" />Sign out</button></li>}
        </ul>
      </nav>
    </>
  );
}
