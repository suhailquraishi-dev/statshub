"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Icon, type IconName } from "../Icon";
import { Chevron } from "../Chevron";
import { useAuth } from "./AuthProvider";
import { useMyTeam } from "./Home";

/** Main sections. A link is current for its own page and the pages under it. */
type Main = { key: string; href: string; label: string; icon: IconName; under: string[] };
const MAIN: Main[] = [
  { key: "home", href: "/fanpulse", label: "Home", icon: "home", under: [] },
  { key: "talk", href: "/fanpulse/nfl/discussions", label: "Discussions", icon: "discussions", under: [] },
  { key: "games", href: "/fanpulse/nfl/matchups", label: "Matchups", icon: "games", under: [] },
  { key: "team", href: "/fanpulse/nfl/teams", label: "My team", icon: "teams", under: [] },
  { key: "play", href: "/fanpulse/play", label: "Play", icon: "puzzle", under: ["/fanpulse/daily", "/fanpulse/picks", "/fanpulse/verdicts"] },
];
/** Reference pages: one step back from the main sections. */
const MORE: { href: string; label: string; icon: IconName }[] = [
  { href: "/fanpulse/nfl/standings", label: "Standings", icon: "standings" },
  { href: "/fanpulse/nfl/teams", label: "All teams", icon: "teams" },
  { href: "/fanpulse/glossary", label: "Stat glossary", icon: "glossary" },
];

function isCurrent(path: string, l: Main) {
  if (l.key === "home") return path === "/fanpulse";
  // "My team" is current where it leads: the chosen team's page, or (before a team is chosen) the teams page,
  // which then opens with "Follow your favorite NFL team".
  if (l.key === "team") return path === l.href;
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
  // "My team" opens the chosen team's page, or the team list until one is chosen (known after the page loads).
  const [myTeam] = useMyTeam();
  const main = MAIN.map((l) => (l.key === "team" && myTeam ? { ...l, href: `/fanpulse/nfl/teams/${myTeam}` } : l));
  const moreIs = (href: string) => !main.some((l) => l.key === "team" && l.href === path) && (path === href || path.startsWith(`${href}/`));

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

  const moreCurrent = MORE.some((l) => moreIs(l.href));

  return (
    <>
      <nav className="fp-nav" aria-label="Main">
        <ul>
          {main.map((l) => (
            <li key={l.key}><Link href={l.href} aria-current={isCurrent(path, l) ? "page" : undefined}>{l.label}</Link></li>
          ))}
          <li>
            <details className="fp-menu" ref={more}>
              <summary className={`fp-nav__more${moreCurrent ? " is-current" : ""}`}>More <Chevron direction="down" /></summary>
              <div className="fp-menu__panel fp-menu__panel--left">
                {MORE.map((l) => (
                  <Link key={l.href} href={l.href} className="fp-menu__item" aria-current={moreIs(l.href) ? "page" : undefined}><Icon name={l.icon} />{l.label}</Link>
                ))}
              </div>
            </details>
          </li>
        </ul>
      </nav>

      <button ref={button} type="button" className="fp-btn fp-btn--sm fp-navm__btn" aria-label={open ? "Close menu" : "Menu"} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((v) => !v)}>
        <Icon name={open ? "close" : "menu"} /> <span className="fp-navm__word">{open ? "Close" : "Menu"}</span>
      </button>
      <nav id={panelId} className="fp-navm" aria-label="Main menu" hidden={!open}>
        <ul>
          {main.map((l) => (
            <li key={l.key}><Link href={l.href} aria-current={isCurrent(path, l) ? "page" : undefined} onClick={() => setOpen(false)}><Icon name={l.icon} size="nav" />{l.label}<Chevron /></Link></li>
          ))}
        </ul>
        <p className="fp-navm__label">More</p>
        <ul>
          {MORE.map((l) => (
            <li key={l.href}><Link href={l.href} aria-current={moreIs(l.href) ? "page" : undefined} onClick={() => setOpen(false)}><Icon name={l.icon} size="nav" />{l.label}<Chevron /></Link></li>
          ))}
          {user && <li><Link href="/fanpulse/account" aria-current={path.startsWith("/fanpulse/account") ? "page" : undefined} onClick={() => setOpen(false)}><Icon name="profile" size="nav" />My account<Chevron /></Link></li>}
          {user && <li><button type="button" className="fp-navm__out" onClick={() => { setOpen(false); signOut(); }}><Icon name="signOut" size="nav" />Sign out</button></li>}
        </ul>
      </nav>
    </>
  );
}
