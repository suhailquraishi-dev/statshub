import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import Link from "next/link";
import { currentUser } from "@/lib/server/session";
import { getPuzzle, publicRounds, puzzleStats } from "@/lib/puzzle";
import { repo } from "@/lib/store/store";
import { etDate } from "@/lib/time";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { DailyHuddle } from "@/components/client/DailyHuddle";
import { PageView } from "@/components/client/PageView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Daily Huddle",
  description: "A three-minute daily NFL numbers puzzle. Five rounds of higher or lower, a new one every day.",
  alternates: { canonical: "/fanpulse/daily" },
};

export default async function DailyPage() {
  await ensureStats();
  const user = await currentUser();
  const today = etDate();
  const p = await getPuzzle(today);
  const stats = user ? await puzzleStats(user.id) : null;
  const play = user ? (await repo().playsForUser(user.id)).find((x) => x.date === today) : undefined;
  // Already played: send the full answers so the result can be reviewed.
  const played = play ? {
    score: play.score, answers: play.answers,
    reveals: p.rounds.map((r) => ({ correct: false, answer: r.answer, a: r.a, b: r.b, meaning: r.meaning })),
  } : null;
  return (
    <>
      <SiteChrome user={user} current="daily" />
      <main id="main" className="fp-main">
        <PageView props={{ page: "daily" }} />
        <div className="fp-container fp-stack" style={{ maxWidth: 820 }}>
          <div className="fp-hero">
            <p className="fp-eyebrow">Daily Huddle #{p.number}</p>
            <h1 className="fp-page-title">Higher or lower?</h1>
            <p className="fp-lede">Five rounds. In each, pick the team with the higher number. A new puzzle every day.</p>
          </div>
          <DailyHuddle date={today} number={p.number} rounds={publicRounds(p)} initialStats={stats} played={played} />
          <p className="fp-meta">Curious what a stat means? See <Link href="/fanpulse/glossary">what the stats mean</Link>.</p>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
