import { ensureStats, getProvider } from "@/lib/data/provider";
import { findSignals } from "@/lib/stats/signals";
import { createDiscussion, FanPulseError, importNewsletterResults, newsletterLinks, repo } from "@/lib/store/store";
import { parseBeehiivPollJson } from "@/lib/newsletter/parse";
import { sendDigests, sendPickemReminders } from "@/lib/digest";
import { STAFF_USER } from "@/lib/store/seed";
import { clearLocalRateLimits } from "@/lib/store/ratelimit";

/**
 * Background jobs. Deliberately simple: each job is an idempotent async
 * function. scripts/jobs.ts runs them on intervals; editors can trigger one
 * from POST /api/v1/editor/jobs/:name. A real queue can replace the runner
 * later without changing the jobs.
 */
export interface JobResult { job: string; ok: boolean; summary: string; at: string }

export interface Job {
  name: string;
  /** How often scripts/jobs.ts runs it. */
  everyMs: number;
  run(): Promise<string>;
}

export const JOBS: Job[] = [
  {
    name: "refresh-provider",
    everyMs: 10 * 60_000,
    async run() {
      const p = getProvider();
      const f = p.freshness();
      const ageMin = Math.round((Date.now() - Date.parse(f.ingestedAt)) / 60000);
      const stale = ageMin > f.staleAfterMinutes;
      if (stale) console.warn(`[jobs] stats are stale: ${ageMin} min old (limit ${f.staleAfterMinutes}). Source: ${f.source}`);
      // A licensed provider adapter fetches and validates here; the demo provider has nothing to fetch.
      return `${f.source}: ${ageMin} min old${stale ? " (STALE)" : ""}, ${p.games().length} games`;
    },
  },
  {
    name: "detect-signals",
    everyMs: 60 * 60_000,
    async run() {
      const signals = findSignals(getProvider()).slice(0, 10);
      let created = 0, skipped = 0;
      for (const s of signals) {
        if (await repo().discussionBySignal(s.id)) { skipped++; continue; }
        try {
          // Drafts only: an editor must approve before anyone sees them (PRD §8).
          await createDiscussion(STAFF_USER.id, {
            gameId: s.gameId, question: s.draftQuestion, context: s.summary, options: s.draftOptions,
            statCodes: [s.metricCode], period: "last5", source: "signal", signalId: s.id,
          });
          created++;
        } catch (e) {
          if (e instanceof FanPulseError && e.code === "invalid") { skipped++; continue; }
          throw e;
        }
      }
      return `${created} new draft${created === 1 ? "" : "s"}, ${skipped} already handled`;
    },
  },
  {
    // UNVERIFIED endpoint: beehiiv's developer docs were not reachable when this was built. The response
    // shape (choices[].label/votes) is confirmed; confirm the path with a real key before relying on it.
    name: "sync-newsletter-polls",
    everyMs: 30 * 60_000,
    async run() {
      const key = process.env.BEEHIIV_API_KEY;
      if (!key) return "skipped: BEEHIIV_API_KEY not set (import results from the editor page instead)";
      const base = (process.env.BEEHIIV_API_BASE || "https://api.beehiiv.com/v2").replace(/\/$/, "");
      const links = (await newsletterLinks()).filter((l) => l.externalPollId.startsWith("poll_"));
      let ok = 0, failed = 0;
      for (const l of links) {
        try {
          const res = await fetch(`${base}/polls/${encodeURIComponent(l.externalPollId)}`, { headers: { Authorization: `Bearer ${key}` } });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const parsed = parseBeehiivPollJson(await res.text());
          await importNewsletterResults(STAFF_USER.id, l.discussionId, { channelLabel: l.channelLabel, externalPollId: l.externalPollId, choices: parsed.choices });
          ok++;
        } catch (e) {
          failed++;
          console.warn(`[jobs] newsletter sync failed for ${l.externalPollId}: ${(e as Error).message}`);
        }
      }
      return `${ok} poll${ok === 1 ? "" : "s"} synced, ${failed} failed`;
    },
  },
  {
    // Weekly digest (run Tuesdays ~9am ET in production; idempotent per reader per week).
    name: "send-digests",
    everyMs: 6 * 3600_000,
    async run() {
      const r = await sendDigests();
      return `${r.queued} digest${r.queued === 1 ? "" : "s"} queued, ${r.skipped} already sent this week`;
    },
  },
  {
    // Saturday reminder for readers with open, unpicked games (idempotent per reader per week).
    name: "pickem-reminders",
    everyMs: 6 * 3600_000,
    async run() {
      const r = await sendPickemReminders();
      return `${r.queued} reminder${r.queued === 1 ? "" : "s"} queued, ${r.skipped} skipped`;
    },
  },
  {
    name: "cleanup",
    everyMs: 60 * 60_000,
    async run() {
      const keys = await repo().idemCleanup(24 * 3600_000);
      const limits = clearLocalRateLimits();
      return `removed ${keys} idempotency keys, ${limits} rate-limit buckets`;
    },
  },
];

export async function runJob(name: string): Promise<JobResult> {
  const job = JOBS.find((j) => j.name === name);
  if (!job) throw new FanPulseError("not_found", `Unknown job: ${name}`);
  const at = new Date().toISOString();
  try {
    // Real stats providers load (and every 10 minutes re-check) their snapshot here.
    await ensureStats();
    return { job: name, ok: true, summary: await job.run(), at };
  } catch (e) {
    console.error(`[jobs] ${name} failed`, e);
    return { job: name, ok: false, summary: (e as Error).message, at };
  }
}
