"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import type { Leaderboard, Team, TeamResult } from "@/lib/data/types";
import { TeamLogo } from "@/components/TeamLogo";
import { Chevron } from "@/components/Chevron";
import { track } from "@/lib/analytics";
import { Icon } from "../Icon";
import { PlayerAvatar } from "./PlayerAvatar";

/* ───── "My team": one choice per device, shared by every home section ───── */

const KEY = "fp-my-team";
const EVENT = "fp-my-team";

function readTeam(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function useMyTeam(): [string | null, (id: string | null) => void] {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    setId(readTeam());
    const on = () => setId(readTeam());
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const set = (next: string | null) => {
    try { if (next) localStorage.setItem(KEY, next); else localStorage.removeItem(KEY); } catch { /* storage blocked: remember for this visit only */ }
    setId(next);
    window.dispatchEvent(new Event(EVENT));
  };
  return [id, set];
}

export interface TeamSummary {
  team: Team;
  record: string;
  division: string | null;
  next: { href: string; label: string; when: string } | null;
  form: TeamResult[];
}

export function MyTeam({ teams, cta, change }: {
  teams: TeamSummary[];
  /** A bigger primary button with this label, for the home "Follow your team" block. */
  cta?: string;
  /** Once a team is chosen, show a plain "Change team" button instead of the team chip. */
  change?: boolean;
}) {
  const [myId, setMyId] = useMyTeam();
  const dialog = useRef<HTMLDialogElement>(null);
  // The picker's 32 logos load only while the dialog is open.
  const [pickerOpen, setPickerOpen] = useState(false);
  const titleId = useId();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const abbr = Object.fromEntries(teams.map((s) => [s.team.id, s.team.abbr]));
  const mine = teams.find((s) => s.team.id === myId) ?? null;
  const sorted = [...teams].sort((a, b) => `${a.team.city} ${a.team.name}`.localeCompare(`${b.team.city} ${b.team.name}`));
  const shown = needle ? sorted.filter((s) => `${s.team.city} ${s.team.name} ${s.team.abbr}`.toLowerCase().includes(needle)) : sorted;

  const [said, setSaid] = useState("");
  const open = () => { setQ(""); setPickerOpen(true); dialog.current?.showModal(); };
  const choose = (id: string) => {
    setMyId(id);
    track("my_team_selected", { team: id });
    const t = teams.find((s) => s.team.id === id)?.team;
    setSaid(t ? `You're now following the ${t.name}.` : "");
    dialog.current?.close();
  };

  return (
    <>
      <button type="button" className={cta && !mine ? "fp-btn fp-btn--primary" : change && mine ? "fp-btn" : "fp-btn fp-btn--sm fp-myteam-btn"} onClick={open} aria-haspopup="dialog">
        {cta && !mine ? <>{cta}</> : change && mine ? <>Change team</> : mine ? (
          <><span className="fp-myteam-btn__k">Your team</span><TeamLogo team={mine.team} size="xs" />{mine.team.name}</>
        ) : <>Choose team</>}
        <Chevron direction="down" />
      </button>
      <span className="sr-only" role="status">{said}</span>

      <dialog ref={dialog} className="fp-dialog fp-dialog--wide" aria-labelledby={titleId} onClose={() => setPickerOpen(false)}>
        {pickerOpen && <div className="fp-dialog__body">
          <div className="fp-section-head" style={{ marginBottom: 0 }}>
            <h2 id={titleId} className="fp-card-title">{mine ? `Following the ${mine.team.name}` : "Choose your favorite NFL team"}</h2>
            <button type="button" className="fp-btn fp-btn--ghost fp-btn--sm" onClick={() => dialog.current?.close()}><Icon name="close" />Close</button>
          </div>
          <div className="fp-field">
            <label className="sr-only" htmlFor={`${titleId}-q`}>Search teams</label>
            <input id={`${titleId}-q`} className="fp-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by city or name" autoComplete="off" />
          </div>
          {mine && (
            <div className="fp-myteam">
              <p className="fp-myteam__id">
                <TeamLogo team={mine.team} size="md" />
                <span><b>{mine.team.city} {mine.team.name}</b><br /><span className="fp-meta">{mine.record}{mine.division ? ` | ${mine.division}` : ""}</span></span>
              </p>
              {mine.form.length > 0 && (
                <p className="fp-myteam__form" aria-label={`Last ${mine.form.length} games, newest first: ${mine.form.map((r) => `${r.result} ${r.pf} to ${r.pa} ${r.home ? "against" : "at"} ${abbr[r.opponentId] ?? r.opponentId}`).join(", ")}`}>
                  <span className="fp-meta">Last {mine.form.length}:</span>
                  {mine.form.map((r) => <span key={r.gameId} aria-hidden="true" className={`fp-mybar__r fp-mybar__r--${r.result.toLowerCase()}`}>{r.result}</span>)}
                </p>
              )}
              {mine.next
                ? <Link href={mine.next.href} className="fp-btn fp-btn--primary" onClick={() => dialog.current?.close()}>Next game: {mine.next.label} <Chevron /></Link>
                : <p className="fp-meta">No game scheduled.</p>}
              <h3 className="fp-eyebrow">Change team</h3>
            </div>
          )}
          {shown.length === 0 && <p className="fp-meta" role="status">No team matches “{q.trim()}”.</p>}
          <ul className="fp-teampick">
            {shown.map((s) => (
              <li key={s.team.id}>
                <button type="button" className="fp-teampick__btn" aria-pressed={s.team.id === myId} onClick={() => choose(s.team.id)}>
                  <TeamLogo team={s.team} size="sm" />
                  <span>{s.team.city} {s.team.name}</span>
                </button>
              </li>
            ))}
          </ul>
          {mine && <button type="button" className="fp-btn fp-btn--ghost fp-btn--sm" onClick={() => { setMyId(null); setSaid("You're no longer following a team."); dialog.current?.close(); }}>Stop following</button>}
        </div>}
      </dialog>
    </>
  );
}

/** Home shortcut to the reader's next game, once they have picked a team. */
export function MyTeamShortcut({ teams }: { teams: TeamSummary[] }) {
  const [myId] = useMyTeam();
  const mine = teams.find((s) => s.team.id === myId);
  if (!mine?.next) return null;
  return (
    <Link href={mine.next.href} className="fp-myshort">
      <TeamLogo team={mine.team} size="sm" />
      <span><span className="fp-kicker">Your team</span><b>{mine.team.name} {mine.next.label}</b> <span className="fp-meta">{mine.next.when}</span></span>
      <Chevron />
    </Link>
  );
}

/**
 * Teams page header: the "My team" destination for a reader who has not chosen one yet, so the link leads to a
 * clear choice; once chosen, it says which team is followed with a link to its page and a way to change it.
 */
export function TeamFollow({ teams }: { teams: TeamSummary[] }) {
  const [myId] = useMyTeam();
  const mine = teams.find((s) => s.team.id === myId) ?? null;
  return (
    <section className="fp-rail fp-follow" aria-labelledby="follow-h">
      {mine ? (
        <>
          <p className="fp-follow__id"><TeamLogo team={mine.team} size="md" /><span><span className="fp-kicker">Your team</span><b id="follow-h">Following the {mine.team.city} {mine.team.name}</b></span></p>
          <div className="fp-btn-row">
            <Link href={`/fanpulse/nfl/teams/${mine.team.id}`} className="fp-btn fp-btn--primary">View team <Chevron /></Link>
            <MyTeam teams={teams} change />
          </div>
        </>
      ) : (
        <>
          <h2 id="follow-h" className="fp-section-title fp-section-title--sm">Your team</h2>
          <p>Choose your favorite NFL team. Opening a team page below does not follow it.</p>
          <div><MyTeam teams={teams} cta="Choose team" /></div>
        </>
      )}
    </section>
  );
}

/**
 * Home "Your team": the chosen team's next game, its open fan question and its last five results.
 * Until a team is chosen it asks for one. The choice lives on this device, so this fills in after load.
 */
export function YourTeam({ teams, talk }: { teams: TeamSummary[]; talk: Record<string, { href: string; question: string }> }) {
  const [myId] = useMyTeam();
  const mine = teams.find((s) => s.team.id === myId) ?? null;
  const abbr = Object.fromEntries(teams.map((s) => [s.team.id, s.team.abbr]));
  const q = mine ? talk[mine.team.id] : undefined;
  return (
    <section className="fp-rail fp-yourteam" aria-labelledby="yourteam-h" data-track-section="your_team">
      <div className="fp-section-head">
        <h2 id="yourteam-h" className="fp-section-title fp-section-title--sm">Your team</h2>
        {mine && <Link href={`/fanpulse/nfl/teams/${mine.team.id}`} className="fp-link-chev fp-link-chev--tap">View team <Chevron /></Link>}
      </div>
      {!mine ? (
        <div className="fp-yourteam__pick">
          <p>Choose your favorite NFL team.</p>
          <MyTeam teams={teams} cta="Choose team" />
        </div>
      ) : (
        <div className="fp-yourteam__body">
          <p className="fp-yourteam__id">
            <TeamLogo team={mine.team} size="md" />
            <span><b>{mine.team.city} {mine.team.name}</b><span className="fp-meta">{mine.record}{mine.division ? ` | ${mine.division}` : ""}</span></span>
          </p>
          {mine.form.length > 0 && (
            <div className="fp-yourteam__cell">
              <span className="fp-yourteam__k">Last {mine.form.length}</span>
              <span className="fp-yourteam__form" role="img" aria-label={`Last ${mine.form.length} games, newest first: ${mine.form.map((r) => `${r.result === "W" ? "won" : r.result === "L" ? "lost" : "tied"} ${r.pf} to ${r.pa} ${r.home ? "against" : "at"} ${abbr[r.opponentId] ?? r.opponentId}`).join(", ")}`}>
                {mine.form.map((r) => <span key={r.gameId} className={`fp-yourteam__r is-${r.result.toLowerCase()}`}>{r.result}</span>)}
              </span>
            </div>
          )}
          <div className="fp-yourteam__cell">
            <span className="fp-yourteam__k">Next game</span>
            {mine.next
              ? <Link href={mine.next.href} className="fp-yourteam__next"><b>{mine.next.label}</b><Chevron /><span className="fp-yourteam__when"> {mine.next.when}</span></Link>
              : <span className="fp-meta">No game scheduled.</span>}
          </div>
          {q && (
            <div className="fp-yourteam__cell fp-yourteam__q">
              <span className="fp-yourteam__k">Fan discussion</span>
              <Link href={q.href} className="fp-yourteam__next"><b>{q.question}</b><Chevron /></Link>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/* ───── Standings ───── */

export interface StandingRow { team: Team; rank: number; w: number; l: number; t: number }

const pct = (r: StandingRow) => {
  const gp = r.w + r.l + r.t;
  return gp ? ((r.w + r.t / 2) / gp).toFixed(3).replace(/^0/, "") : "—";
};

/** One division's table. Every table has the same columns (W, L, T, Pct), ties or not. */
export function DivisionTable({ division, rows, myId, head = "Team" }: { division: string; rows: StandingRow[]; myId?: string | null; head?: string }) {
  return (
    <table className="fp-standings">
      <caption className="sr-only">{division} standings</caption>
      <thead>
        <tr>
          <th scope="col">{head}</th>
          <th scope="col"><abbr title="Wins">W</abbr></th>
          <th scope="col"><abbr title="Losses">L</abbr></th>
          <th scope="col"><abbr title="Ties">T</abbr></th>
          <th scope="col"><abbr title="Win percentage">Pct</abbr></th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.team.id} className={r.team.id === myId ? "is-mine" : undefined}>
            <th scope="row">
              <Link href={`/fanpulse/nfl/teams/${r.team.id}`} className="fp-standings__team">
                <span className="fp-standings__rank">{r.rank}</span><TeamLogo team={r.team} size="xs" />
                <span>{r.team.name}{r.team.id === myId && <span className="sr-only">, your team</span>}</span>
              </Link>
            </th>
            <td>{r.w}</td><td>{r.l}</td><td>{r.t}</td><td>{pct(r)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Standings({ divisions, fallback }: { divisions: Record<string, StandingRow[]>; fallback: string }) {
  const [myId] = useMyTeam();
  const names = Object.keys(divisions).sort();
  const myDivision = names.find((d) => divisions[d].some((r) => r.team.id === myId));
  const [picked, setPicked] = useState<string | null>(null);
  const division = picked ?? myDivision ?? (names.includes(fallback) ? fallback : names[0]);
  const rows = divisions[division] ?? [];
  const id = useId();
  if (names.length === 0) return null;
  return (
    <section className="fp-rail" aria-labelledby={`${id}-t`}>
      <div className="fp-section-head fp-section-head--tight">
        <h2 id={`${id}-t`} className="fp-section-title fp-section-title--sm">Standings</h2>
        <label className="sr-only" htmlFor={`${id}-d`}>Division</label>
        <select id={`${id}-d`} className="fp-select fp-standings__pick" value={division} onChange={(e) => setPicked(e.target.value)}>
          {names.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </div>
      <DivisionTable division={division} rows={rows} myId={myId} />
      <Link href="/fanpulse/nfl/standings" className="fp-link-chev fp-link-chev--tap fp-rail__more">All standings <Chevron /></Link>
    </section>
  );
}

/** Every division at once (standings page), grouped by conference. Open tables, no boxes. */
export function AllStandings({ divisions }: { divisions: Record<string, StandingRow[]> }) {
  const [myId] = useMyTeam();
  const names = Object.keys(divisions).sort();
  if (names.length === 0) return <p className="fp-meta">Standings aren&apos;t available right now.</p>;
  const groups = new Map<string, string[]>();
  for (const n of names) {
    const conf = /^(AFC|NFC)\b/.exec(n)?.[1] ?? "";
    groups.set(conf, [...(groups.get(conf) ?? []), n]);
  }
  return (
    <div className="fp-stack">
      {[...groups.entries()].map(([conf, list]) => (
        <section key={conf || "all"} className="fp-conf" aria-label={conf || "Divisions"}>
          {conf && <h2 className="fp-section-title fp-ruled">{conf}</h2>}
          <div className="fp-divisions">
            {list.map((n) => <DivisionTable key={n} division={n} rows={divisions[n]} myId={myId} head={conf ? n.replace(`${conf} `, "") : n} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ───── Team directory: search by city or name, grouped by division when the provider has one ───── */

export function TeamDirectory({ teams, headingLevel = 3 }: { teams: Team[]; headingLevel?: 2 | 3 }) {
  const [q, setQ] = useState("");
  const [myId] = useMyTeam();
  const id = useId();
  const H = `h${headingLevel}` as "h2" | "h3";
  const needle = q.trim().toLowerCase();
  const shown = teams.filter((t) => !needle || `${t.city} ${t.name} ${t.abbr}`.toLowerCase().includes(needle));
  const groups = new Map<string, Team[]>();
  for (const t of [...shown].sort((a, b) => `${a.city} ${a.name}`.localeCompare(`${b.city} ${b.name}`))) {
    const g = t.division ?? "All teams";
    groups.set(g, [...(groups.get(g) ?? []), t]);
  }
  const names = [...groups.keys()].sort();
  return (
    <div className="fp-stack-sm">
      <div className="fp-field fp-teamdir__search">
        <label className="fp-label" htmlFor={`${id}-q`}>Search teams by city or name</label>
        <div className="fp-search"><Icon name="search" /><input id={`${id}-q`} type="search" className="fp-input" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></div>
      </div>
      <p className="sr-only" role="status">{needle ? `${shown.length} team${shown.length === 1 ? "" : "s"} found` : ""}</p>
      {shown.length === 0 ? (
        <div className="fp-empty">
          <p className="fp-empty__title">No team matches &ldquo;{q.trim()}&rdquo;</p>
          <p>Check the spelling, or search by city.</p>
          <button type="button" className="fp-btn fp-btn--sm" onClick={() => setQ("")}>Show all teams</button>
        </div>
      ) : (
        <div className="fp-teamdir">
          {names.map((n) => (
            <div key={n} className="fp-teamdir__group">
              <H className="fp-teamdir__h">{n}</H>
              <ul>
                {groups.get(n)!.map((t) => (
                  <li key={t.id}>
                    <Link href={`/fanpulse/nfl/teams/${t.id}`} className="fp-teamdir__team">
                      <TeamLogo team={t} size="sm" />
                      <span><b>{t.city} {t.name}</b><span className="fp-meta">{t.record.w}-{t.record.l}{t.record.t ? `-${t.record.t}` : ""}{t.id === myId ? " | your team" : ""}</span></span>
                      <Chevron />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ───── League leaders ───── */

export function Leaders({ boards, teams }: { boards: Leaderboard[]; teams: Team[] }) {
  const [i, setI] = useState(0);
  const id = useId();
  if (boards.length === 0) return null;
  const b = boards[Math.min(i, boards.length - 1)];
  const team = (tid: string) => teams.find((t) => t.id === tid);
  // Photos only when every player on the board has one; otherwise club logos for all (one look per list).
  const photos = b.rows.every((r) => !!r.imageUrl);
  // "Passing yards" → "yds"; "Sacks" → "sacks".
  const unit = /yards/i.test(b.label) ? "yds" : b.label.toLowerCase();
  function onKey(e: React.KeyboardEvent, idx: number) {
    let n = idx;
    if (e.key === "ArrowRight") n = (idx + 1) % boards.length;
    else if (e.key === "ArrowLeft") n = (idx - 1 + boards.length) % boards.length;
    else return;
    e.preventDefault();
    setI(n);
    document.getElementById(`${id}-tab-${n}`)?.focus();
  }
  return (
    <section className="fp-rail" aria-labelledby={`${id}-t`}>
      <div className="fp-section-head fp-section-head--tight">
        <h2 id={`${id}-t`} className="fp-section-title fp-section-title--sm">League leaders</h2>
        <span className="fp-meta">Season totals</span>
      </div>
      <div className="fp-tabs fp-tabs--wrap" role="tablist" aria-label="Stat">
        {boards.map((x, idx) => (
          <button key={x.code} id={`${id}-tab-${idx}`} type="button" role="tab" className="fp-tab" aria-selected={idx === i} aria-controls={`${id}-panel`} tabIndex={idx === i ? 0 : -1} onClick={() => setI(idx)} onKeyDown={(e) => onKey(e, idx)}>
            {x.label.replace(" yards", "")}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-tab-${i}`}>
      <ol className="fp-leaders">
        {b.rows.map((r) => {
          const t = team(r.teamId);
          return (
            <li key={`${r.rank}-${r.playerName}`}>
              <span className="fp-leaders__rank" aria-hidden="true">{r.rank}</span>
              <PlayerAvatar name={r.playerName} imageUrl={r.imageUrl} team={t} size="sm" photo={photos} />
              <span className="fp-leaders__who"><b>{r.playerName}</b><span className="fp-meta">{t ? `${t.city} ${t.name}` : r.teamId.toUpperCase()}</span></span>
              <span className="fp-leaders__val">{r.value.toLocaleString()}<span className="fp-leaders__unit"> {unit}</span></span>
            </li>
          );
        })}
      </ol>
      </div>
    </section>
  );
}
