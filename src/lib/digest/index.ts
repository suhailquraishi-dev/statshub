import { getProvider } from "@/lib/data/provider";
import type { Game } from "@/lib/data/types";
import { newId, repo, requireEditor } from "@/lib/store/store";
import type { OutboxItem, User } from "@/lib/store/types";
import { signFor, verifyFor } from "@/lib/server/identity";
import { siteOrigin } from "@/lib/server/embed";
import { currentWeek, myWeek, standings } from "@/lib/pickem";
import { puzzleStats } from "@/lib/puzzle";
import { lastFinalFor, nextGameFor, reportCardSummary } from "@/lib/reportcard";
import { addDays, etDate } from "@/lib/time";
import { pathFor } from "@/lib/server/view";

/**
 * Opt-in weekly email digest and pick'em reminders. Emails go through an
 * EmailSender; the default writes them to the outbox table, from which an ESP
 * adapter (beehiiv/SES/…) sends them once credentials exist.
 */
export interface EmailSender {
  send(item: OutboxItem): Promise<boolean>;
}

export const outboxSender: EmailSender = { send: (item) => repo().insertOutbox(item) };

const UNSUB = "digest-unsubscribe";
export const unsubscribeToken = (userId: string) => signFor(UNSUB, userId);
export const userFromUnsubscribeToken = (t: string | null | undefined) => verifyFor(UNSUB, t);

/** Monday of the current week (US Eastern), used to send at most one digest per week. */
export function weekStart(now: Date): string {
  const today = etDate(now);
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(today, -((dow + 6) % 7));
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const DAY = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });

interface Section { title: string; lines: string[]; link?: { href: string; label: string } }

function gameLine(g: Game, teamId: string): string {
  const p = getProvider();
  const home = p.team(g.homeTeamId)!, away = p.team(g.awayTeamId)!;
  if (g.status === "final" && g.score) {
    const mine = g.homeTeamId === teamId ? g.score.home : g.score.away;
    const theirs = g.homeTeamId === teamId ? g.score.away : g.score.home;
    const opp = g.homeTeamId === teamId ? away : home;
    return `${mine > theirs ? "Won" : mine < theirs ? "Lost" : "Tied"} ${mine}–${theirs} vs the ${opp.name}`;
  }
  return `${away.name} at ${home.name}, ${DAY.format(new Date(g.kickoff))}`;
}

export async function buildDigest(user: User, now = new Date()): Promise<{ subject: string; html: string; text: string; sections: Section[] }> {
  const p = getProvider();
  const origin = siteOrigin();
  const sections: Section[] = [];
  const team = user.favoriteTeamId ? p.team(user.favoriteTeamId) : undefined;
  if (team) {
    const lines: string[] = [];
    const last = lastFinalFor(team.id);
    if (last) {
      lines.push(`Last game: ${gameLine(last, team.id)}.`);
      const rc = await reportCardSummary(last.id, team.id, null, now);
      const overall = rc.categories.find((c) => c.key === "overall");
      if (rc.count > 0 && overall?.letter) lines.push(`Fans graded the ${team.name} ${overall.letter} overall (${rc.count} report card${rc.count === 1 ? "" : "s"}).`);
    }
    const next = nextGameFor(team.id);
    if (next) lines.push(`Next: ${gameLine(next, team.id)}.`);
    sections.push({ title: `${team.city} ${team.name}`, lines, link: { href: `${origin}/fanpulse/nfl/teams/${team.id}`, label: "Open your team page" } });
  }
  const wk = await myWeek(user.id, now);
  const season = await standings();
  const me = season.find((r) => r.userId === user.id);
  const pickLines = [`This week: ${wk.picked} of ${wk.games.length} games picked.`];
  if (me) pickLines.push(`Season: ${me.points} correct, ranked ${me.rank} of ${season.length}.`);
  sections.push({ title: "Sunday Six", lines: pickLines, link: { href: `${origin}/fanpulse/picks`, label: wk.picked < wk.games.length ? "Make your picks" : "See the standings" } });
  const ps = await puzzleStats(user.id, now);
  sections.push({
    title: "Daily Huddle",
    lines: [ps.currentStreak > 0 ? `You're on a ${ps.currentStreak}-day streak.` : "Start a new streak with today's puzzle.", ps.played ? `${ps.played} played, average ${ps.average} of 5.` : ""].filter(Boolean),
    link: { href: `${origin}/fanpulse/daily`, label: "Play today's puzzle" },
  });
  const since = addDays(etDate(now), -7);
  const followed = await repo().followedDiscussionIds(user.id);
  const activity: string[] = [];
  for (const id of followed.slice(0, 10)) {
    const d = await repo().discussionById(id);
    if (!d) continue;
    const n = (await repo().commentsByDiscussion(id)).filter((c) => c.status === "visible" && c.authorId !== user.id && c.createdAt.slice(0, 10) >= since).length;
    if (n > 0) activity.push(`${n} new repl${n === 1 ? "y" : "ies"} on "${d.question}" ${origin}${pathFor(d)}`);
  }
  if (activity.length) sections.push({ title: "Discussions you follow", lines: activity });

  const subject = team ? `Your FanPulse week: ${team.name}, picks and your streak` : "Your FanPulse week: picks and your streak";
  const unsub = `${origin}/fanpulse/unsubscribe?t=${encodeURIComponent(unsubscribeToken(user.id))}`;
  const demoNote = p.isDemo ? "This prototype uses fictional demo teams and numbers." : "";
  const text = [
    `Hi ${user.displayName},`, "",
    ...sections.flatMap((s) => [s.title.toUpperCase(), ...s.lines, ...(s.link ? [`${s.link.label}: ${s.link.href}`] : []), ""]),
    demoNote, `You get this because you turned on the weekly FanPulse email. Unsubscribe: ${unsub}`,
  ].join("\n");
  // Large type and a single column for older readers; inline styles for email clients.
  const html = `<!doctype html><html><body style="margin:0;background:#f7f7f8;font-family:Roboto,Arial,sans-serif;color:#0e1014">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 28px 8px;font-size:22px;font-weight:800;color:#0a6fde;text-transform:uppercase">ES FanPulse</td></tr>
<tr><td style="padding:0 28px 8px;font-size:20px">Hi ${esc(user.displayName)}, here's your week.</td></tr>
${sections.map((s) => `<tr><td style="padding:16px 28px 4px;font-size:20px;font-weight:700">${esc(s.title)}</td></tr>
${s.lines.map((l) => `<tr><td style="padding:2px 28px;font-size:18px;line-height:1.5">${esc(l)}</td></tr>`).join("")}
${s.link ? `<tr><td style="padding:10px 28px 6px"><a href="${esc(s.link.href)}" style="display:inline-block;background:#0a6fde;color:#ffffff;text-decoration:none;font-size:18px;font-weight:700;padding:12px 20px;border-radius:10px">${esc(s.link.label)}</a></td></tr>` : ""}`).join("")}
<tr><td style="padding:24px 28px 28px;font-size:15px;color:#565c67;line-height:1.5">${esc(demoNote)} You get this because you turned on the weekly FanPulse email. <a href="${esc(unsub)}" style="color:#0a62c7">Unsubscribe</a>.</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, html, text, sections };
}

/** Job: one digest per opted-in reader per week. Idempotent through the dedupe key. */
export async function sendDigests(now = new Date(), sender: EmailSender = outboxSender): Promise<{ queued: number; skipped: number }> {
  let queued = 0, skipped = 0;
  for (const u of await repo().digestUsers()) {
    const d = await buildDigest(u, now);
    const ok = await sender.send({
      id: newId("m"), userId: u.id, kind: "digest", dedupeKey: `digest:${u.id}:${weekStart(now)}`, toEmail: u.email,
      subject: d.subject, html: d.html, text: d.text, createdAt: now.toISOString(), sentAt: null,
    });
    if (ok) queued++; else skipped++;
  }
  return { queued, skipped };
}

/** Job: remind opted-in readers who still have open, unpicked games this week. */
export async function sendPickemReminders(now = new Date(), sender: EmailSender = outboxSender): Promise<{ queued: number; skipped: number }> {
  let queued = 0, skipped = 0;
  const wk = currentWeek().key;
  for (const u of await repo().digestUsers()) {
    const week = await myWeek(u.id, now, wk);
    const open = week.games.filter((g) => !g.locked && !g.myPick);
    if (open.length === 0) { skipped++; continue; }
    const link = `${siteOrigin()}/fanpulse/picks`;
    const unsub = `${siteOrigin()}/fanpulse/unsubscribe?t=${encodeURIComponent(unsubscribeToken(u.id))}`;
    const first = week.nextLock ? DAY.format(new Date(week.nextLock)) : "kickoff";
    const text = `Hi ${u.displayName},\n\nYou have ${open.length} game${open.length === 1 ? "" : "s"} left to pick in Sunday Six. Picks lock at kickoff (first game: ${first}).\n\nMake your picks: ${link}\n\nJust for fun: no prizes, no betting.\nUnsubscribe: ${unsub}`;
    const html = `<!doctype html><html><body style="font-family:Roboto,Arial,sans-serif;font-size:18px;color:#0e1014;line-height:1.5"><p>Hi ${esc(u.displayName)},</p><p>You have <strong>${open.length}</strong> game${open.length === 1 ? "" : "s"} left to pick in Sunday Six. Picks lock at kickoff (first game: ${esc(first)}).</p><p><a href="${esc(link)}" style="display:inline-block;background:#0a6fde;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:10px">Make your picks</a></p><p style="font-size:15px;color:#565c67">Just for fun: no prizes, no betting. <a href="${esc(unsub)}">Unsubscribe</a>.</p></body></html>`;
    const ok = await sender.send({
      id: newId("m"), userId: u.id, kind: "pickem_reminder", dedupeKey: `reminder:${u.id}:${wk}`, toEmail: u.email,
      subject: `Sunday Six: ${open.length} pick${open.length === 1 ? "" : "s"} left this week`, html, text, createdAt: now.toISOString(), sentAt: null,
    });
    if (ok) queued++; else skipped++;
  }
  return { queued, skipped };
}

/** Editors see subjects and display names, never email addresses. */
export async function outboxForEditors(editorId: string, limit = 10) {
  await requireEditor(editorId);
  const items = await repo().listOutbox(limit);
  return Promise.all(items.map(async (o) => ({
    id: o.id, kind: o.kind, subject: o.subject, createdAt: o.createdAt, sentAt: o.sentAt,
    to: (await repo().userById(o.userId))?.displayName ?? "Former member",
  })));
}

export async function unsubscribe(token: string | null | undefined): Promise<boolean> {
  const userId = userFromUnsubscribeToken(token);
  if (!userId || !(await repo().userById(userId))) return false;
  await repo().setUserPrefs(userId, { digestOptIn: false });
  return true;
}
