/**
 * Newsletter poll results → FanPulse. Only aggregate counts are kept; any
 * subscriber identity in an export (email, name, id) is ignored on purpose.
 *
 * Supported inputs:
 *  - beehiiv poll JSON, as returned for one poll: { id, question, choices: [{ id, label, votes }] }
 *    (shape confirmed against The Huddle's polls, 2026-12-02).
 *  - beehiiv CSV export: either one row per choice (choice/answer + votes/count columns)
 *    or one row per response (a choice/answer column; rows are counted).
 */
export interface NewsletterChoice {
  id?: string;
  label: string;
  votes: number;
}

export interface ParsedPoll {
  externalPollId: string;
  question?: string;
  choices: NewsletterChoice[];
}

export class ParseError extends Error {}

export function parseBeehiivPollJson(text: string): ParsedPoll {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ParseError("That isn't valid JSON. Paste the poll exactly as exported from beehiiv.");
  }
  // Accept either the poll itself or a wrapper like { data: poll }.
  const poll = (data && typeof data === "object" && "data" in (data as Record<string, unknown>) ? (data as { data: unknown }).data : data) as Record<string, unknown>;
  const choices = Array.isArray(poll?.choices) ? (poll.choices as Record<string, unknown>[]) : null;
  if (!choices || choices.length === 0) throw new ParseError("No choices found. The JSON needs a \"choices\" list with a label and votes for each.");
  const out = choices.map((c) => {
    const label = String(c.label ?? c.text ?? c.name ?? "").trim();
    const votes = Number(c.votes ?? c.count ?? c.responses ?? 0);
    if (!label) throw new ParseError("A choice is missing its label.");
    if (!Number.isFinite(votes) || votes < 0) throw new ParseError(`"${label}" has an invalid vote count.`);
    return { id: c.id ? String(c.id) : undefined, label, votes: Math.floor(votes) };
  });
  return { externalPollId: String(poll.id ?? "manual"), question: poll.question ? String(poll.question) : undefined, choices: out };
}

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, commas and newlines in fields). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && s[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

const CHOICE_HEADERS = ["choice", "answer", "option", "response", "label", "choice label", "poll choice"];
const COUNT_HEADERS = ["votes", "count", "responses", "total", "vote count"];

export function parseBeehiivPollCsv(text: string, externalPollId = "csv"): ParsedPoll {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new ParseError("The CSV needs a header row and at least one data row.");
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const ci = header.findIndex((h) => CHOICE_HEADERS.includes(h));
  if (ci < 0) throw new ParseError(`Couldn't find a choice column. Expected one of: ${CHOICE_HEADERS.join(", ")}.`);
  const ni = header.findIndex((h) => COUNT_HEADERS.includes(h));
  const totals = new Map<string, number>();
  for (const r of rows.slice(1)) {
    const label = (r[ci] ?? "").trim();
    if (!label) continue;
    const add = ni >= 0 ? Number((r[ni] ?? "").replace(/,/g, "")) : 1;
    if (!Number.isFinite(add) || add < 0) throw new ParseError(`"${label}" has an invalid count.`);
    totals.set(label, (totals.get(label) ?? 0) + Math.floor(add));
  }
  if (totals.size === 0) throw new ParseError("No answers found in the CSV.");
  return { externalPollId, choices: [...totals.entries()].map(([label, votes]) => ({ label, votes })) };
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Map newsletter choices to FanPulse options: an explicit map wins, then an exact
 * (case/punctuation-insensitive) label match. Anything else becomes "other".
 * Keys are the newsletter choice id, or its label when there is no id.
 */
export function mapChoices(
  options: { id: string; label: string }[],
  choices: NewsletterChoice[],
  explicit: Record<string, string> = {},
): Record<string, string> {
  const valid = new Set([...options.map((o) => o.id), "other"]);
  const out: Record<string, string> = {};
  for (const c of choices) {
    const key = c.id ?? c.label;
    const pick = explicit[key] ?? explicit[c.label];
    if (pick && valid.has(pick)) { out[key] = pick; continue; }
    const match = options.find((o) => norm(o.label) === norm(c.label));
    out[key] = match ? match.id : "other";
  }
  return out;
}
