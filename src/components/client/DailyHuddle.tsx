"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import { api, ApiError } from "@/lib/client-api";
import { track } from "@/lib/analytics";
import { useAuth } from "./AuthProvider";

interface PublicRound { metricLabel: string; periodLabel: string; meaning: string; a: { teamId: string; label: string }; b: { teamId: string; label: string } }
interface Side { teamId: string; label: string; value: number; text: string }
interface Reveal { correct: boolean; answer: "a" | "b"; a: Side; b: Side; meaning: string }
interface Stats { played: number; average: number; currentStreak: number; bestStreak: number; today: { played: boolean; score: number | null } }

const LOCAL_KEY = (date: string) => `fp-daily-${date}`;

function share(number: number, score: number, total: number, streak: number) {
  return `FanPulse Daily Huddle #${number} · ${score} of ${total}${streak > 1 ? ` · ${streak}-day streak` : ""}`;
}

export function DailyHuddle({ date, number, rounds, initialStats, played }: {
  date: string; number: number; rounds: PublicRound[]; initialStats: Stats | null;
  played: { answers: ("a" | "b")[]; reveals: Reveal[]; score: number } | null;
}) {
  const { user, requireAuth } = useAuth();
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState<("a" | "b")[]>([]);
  const [reveals, setReveals] = useState<Reveal[]>([]);
  const [stats, setStats] = useState<Stats | null>(initialStats);
  const [final, setFinal] = useState<{ score: number; counted: boolean } | null>(played ? { score: played.score, counted: true } : null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const nextRef = useRef<HTMLButtonElement>(null);
  const total = rounds.length;

  // Signed-out readers: keep today's finished result in this browser.
  useEffect(() => {
    if (played || user) return;
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_KEY(date)) ?? "null");
      if (saved?.reveals?.length === total) { setAnswers(saved.answers); setReveals(saved.reveals); setI(total); setFinal({ score: saved.score, counted: false }); }
    } catch { /* storage blocked: start fresh */ }
  }, [date, total, played, user]);

  async function pick(side: "a" | "b") {
    if (busy || reveals[i]) return;
    setBusy(true);
    setError("");
    try {
      const r = await api<Reveal>(`/api/v1/puzzles/${date}/check`, { body: { round: i, pick: side } });
      setAnswers((a) => [...a, side]);
      setReveals((x) => [...x, r]);
      setTimeout(() => nextRef.current?.focus(), 0);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That didn't load. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function record(all: ("a" | "b")[]) {
    try {
      const r = await api<{ score: number; counted: boolean; stats: Stats }>(`/api/v1/puzzles/${date}/play`, { body: { answers: all } });
      setFinal({ score: r.score, counted: r.counted });
      setStats(r.stats);
      track("puzzle_completed", { score: r.score, counted: r.counted });
      if (r.stats.currentStreak > 1) track("streak_extended", { streak: r.stats.currentStreak });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Your result didn't save. Try again.");
    }
  }

  async function next() {
    if (i + 1 < total) { setI(i + 1); return; }
    setI(total);
    const score = reveals.filter((r) => r.correct).length;
    if (user) await record(answers);
    else {
      setFinal({ score, counted: false });
      try { localStorage.setItem(LOCAL_KEY(date), JSON.stringify({ answers, reveals, score })); } catch { /* ignore */ }
    }
  }

  async function copy(text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { window.prompt("Copy your result:", text); }
  }

  const done = final !== null && (i >= total || played);
  const allReveals = played ? played.reveals : reveals;

  if (done && final) {
    const streak = stats?.currentStreak ?? 0;
    const text = share(number, final.score, total, streak);
    return (
      <div className="fp-stack-sm">
        <div className="fp-card fp-stack-sm fp-daily__result" role="status">
          <p className="fp-daily__score">{final.score} of {total} <span>correct</span></p>
          <p className="fp-lede">{final.score === total ? "A perfect day." : final.score >= 3 ? "Nicely done." : "Tomorrow's another one."} {user ? (streak > 0 ? `You're on a ${streak}-day streak.` : "") : "Sign in to keep a streak."}</p>
          {!final.counted && user && played === null && <p className="fp-hint">You already played today; your first result is the one that counts.</p>}
          <div className="fp-btn-row">
            <button type="button" className="fp-btn" onClick={() => copy(text)}>{copied ? "Copied" : "Copy my result"}</button>
            {!user && <button type="button" className="fp-btn fp-btn--primary" onClick={() => requireAuth("Sign in to save today's result and start a streak.", () => record(answers))}>Sign in to save my streak</button>}
          </div>
          <p className="fp-meta">{text}</p>
          {stats && (
            <dl className="fp-daily__stats">
              <div><dt>Played</dt><dd>{stats.played}</dd></div>
              <div><dt>Average</dt><dd>{stats.average}</dd></div>
              <div><dt>Streak</dt><dd>{stats.currentStreak}</dd></div>
              <div><dt>Best streak</dt><dd>{stats.bestStreak}</dd></div>
            </dl>
          )}
          <p className="fp-hint">A new puzzle every day at midnight Eastern.</p>
        </div>
        <section className="fp-stack-sm" aria-labelledby="review-h">
          <h2 id="review-h" className="fp-section-title fp-ruled">Today&apos;s answers</h2>
          <ol className="fp-daily__review">
            {allReveals.map((r, k) => (
              <li key={k}>
                <p className="fp-meta">{rounds[k].metricLabel} · {rounds[k].periodLabel}</p>
                <p><strong>{r.a.label}</strong> {r.a.text} · <strong>{r.b.label}</strong> {r.b.text}</p>
                <p className={`fp-daily__got${(played ? played.answers : answers)[k] === r.answer ? " is-right" : ""}`}><Icon name={(played ? played.answers : answers)[k] === r.answer ? "correct" : "wrong"} size="sm" />{(played ? played.answers : answers)[k] === r.answer ? "You got it" : "Missed this one"}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    );
  }

  const round = rounds[Math.min(i, total - 1)];
  const reveal = reveals[i];
  return (
    <div className="fp-card fp-stack-sm fp-daily">
      <div className="fp-daily__progress" aria-hidden="true">
        {rounds.map((_, k) => <span key={k} className={k < reveals.length ? (reveals[k].correct ? "is-right" : "is-wrong") : k === i ? "is-now" : ""} />)}
      </div>
      <p className="fp-daily__round"><b>Round {i + 1} of {total}</b><span>{round.periodLabel}</span>{reveals.length > 0 && <span>{reveals.filter((r) => r.correct).length} of {reveals.length} correct</span>}</p>
      <h2 className="fp-daily__q">Which is higher: <span>{round.metricLabel.toLowerCase()}</span>?</h2>
      <p className="fp-meta">{round.meaning}</p>
      <div className="fp-daily__choices" role="group" aria-label="Pick the team with the higher number">
        {(["a", "b"] as const).map((side) => {
          const t = round[side];
          const v = reveal?.[side];
          const state = reveal ? (reveal.answer === side ? "is-higher" : "is-lower") : "";
          return (
            <button key={side} type="button" className={`fp-daily__choice ${state}${answers[i] === side ? " is-picked" : ""}`} onClick={() => pick(side)} disabled={busy || !!reveal} aria-pressed={answers[i] === side}>
              <span className="fp-daily__team">{t.label}</span>
              {v && <span className="fp-daily__value">{v.text}</span>}
              {reveal && (
                <span className="fp-daily__marks">
                  {reveal.answer === side && <span className="fp-daily__tag">Higher</span>}
                  {answers[i] === side && <span className="fp-daily__mine"><Icon name="check" size="sm" />Your pick</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {error && <p className="fp-error" role="alert">{error}</p>}
      {/* Always rendered at a fixed minimum height, so answering does not move the page. */}
      <div className="fp-daily__after" role="status">
        {reveal ? (
          <>
            <p className={`fp-daily__verdict ${reveal.correct ? "is-right" : "is-wrong"}`}>
              <Icon name={reveal.correct ? "correct" : "wrong"} size="lg" />
              <span><b>{reveal.correct ? "Correct." : "Not this time."}</b> {reveal[reveal.answer].label} is higher: {reveal[reveal.answer].text} to {reveal[reveal.answer === "a" ? "b" : "a"].text}.</span>
            </p>
            <div><button ref={nextRef} type="button" className="fp-btn fp-btn--primary" onClick={next}>{i + 1 < total ? "Next round" : "See my result"}</button></div>
          </>
        ) : (
          <p className="fp-hint">No timer. The numbers show after you answer.</p>
        )}
      </div>
    </div>
  );
}
