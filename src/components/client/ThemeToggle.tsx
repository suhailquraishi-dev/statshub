"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Icon } from "../Icon";

type Theme = "light" | "dark";

/** Runs before paint: applies the saved theme and text size so nothing jumps. */
export const THEME_BOOT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem('fp-theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}d.setAttribute('data-theme',t);var s=localStorage.getItem('fp-text');if(s==='lg'||s==='xl')d.setAttribute('data-text',s)}catch(e){d.setAttribute('data-theme','light')}})();`;

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
  }, []);
  function flip() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("fp-theme", next); } catch { /* storage blocked: still switches for this visit */ }
    setTheme(next);
  }
  const dark = theme === "dark";
  return (
    <button className="fp-btn fp-btn--ghost fp-icon-btn" onClick={flip} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"}>
      <Icon icon={dark ? Sun : Moon} />
    </button>
  );
}
