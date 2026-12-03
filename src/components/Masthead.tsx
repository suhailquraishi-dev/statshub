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
        <div className="fp-masthead__band">
          <p className="fp-masthead__title">
            {/* eslint-disable-next-line @next/next/no-img-element -- local SVG wordmark, fixed size */}
            <img className="fp-masthead__es" src="/brand/es-wordmark.svg" width={296} height={35} alt="EssentiallySports" />
            <span className="fp-masthead__name">Fan Pulse</span>
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- local art from the design team's frame, decorative */}
          <img className="fp-masthead__art" src="/brand/masthead-players.webp" width={1044} height={684} alt="" decoding="async" />
        </div>
        {teams.length > 0 && (
          <div className="fp-masthead__foot">
            <Link href="/fanpulse/nfl/teams" className="fp-masthead__teams">
              <TeamCluster teams={teams} />
              <span>{more > 0 ? `+${more} more NFL teams` : "All NFL teams"}</span>
            </Link>
            <span className="fp-masthead__rule" aria-hidden="true" />
          </div>
        )}
      </div>
    </div>
  );
}
