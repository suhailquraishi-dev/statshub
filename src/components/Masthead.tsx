import Link from "next/link";
import { getProvider } from "@/lib/data/provider";
import { TeamCluster } from "./client/TeamCluster";

/** The four teams the cluster opens on, when the provider has them. */
const LEAD = ["KC", "GB", "CIN", "SF"];

/**
 * Home page masthead (Figma "1920w light"): the EssentiallySports wordmark over a large
 * FanPulse title, then a cycling cluster of team logos that links to the Teams page.
 * Sits above the site header; on the home page the header drops its own brand mark.
 */
export function Masthead() {
  const all = getProvider().teams();
  const lead = LEAD.map((a) => all.find((t) => t.abbr === a)).filter((t) => !!t);
  const teams = [...lead, ...all.filter((t) => !lead.includes(t))].map((t) => ({ id: t.id, abbr: t.abbr, colors: t.colors, logoUrl: t.logoUrl }));
  const more = teams.length - 4;
  return (
    <div className="fp-masthead">
      <div className="fp-container">
        <p className="fp-masthead__title">
          {/* eslint-disable-next-line @next/next/no-img-element -- local SVG wordmark, fixed size */}
          <img className="fp-masthead__es" src="/brand/es-wordmark.svg" width={296} height={35} alt="EssentiallySports" />
          <span className="fp-masthead__name">FanPulse</span>
        </p>
        {teams.length > 0 && (
          <Link href="/fanpulse/nfl/teams" className="fp-masthead__teams">
            <TeamCluster teams={teams} />
            <span>{more > 0 ? `+${more} more NFL teams` : "All NFL teams"}</span>
          </Link>
        )}
      </div>
    </div>
  );
}
