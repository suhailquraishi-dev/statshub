import type { StandingRow } from "@/lib/pickem";

export function StandingsTable({ rows, caption, viewerId, showTiebreak }: { rows: StandingRow[]; caption: string; viewerId?: string | null; showTiebreak?: boolean }) {
  if (rows.length === 0) return <p className="fp-meta">No picks yet. Standings appear once people make picks.</p>;
  return (
    <div className="fp-table-wrap" tabIndex={0} role="region" aria-label={`${caption} (scrolls sideways)`}>
      <table className="fp-table fp-standings">
        <caption className="sr-only">{caption}</caption>
        <thead><tr><th scope="col">Rank</th><th scope="col">Player</th><th scope="col">Correct</th><th scope="col">Picks</th>{showTiebreak && <th scope="col">Tiebreak off by</th>}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.userId} className={r.userId === viewerId ? "is-me" : ""}>
              <td>{r.rank}</td>
              <th scope="row">{r.name}{r.userId === viewerId && <span className="fp-badge fp-badge--brand" style={{ marginLeft: 8 }}>You</span>}</th>
              <td>{r.points}</td>
              <td>{r.picks}</td>
              {showTiebreak && <td>{r.tiebreakError ?? "—"}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
