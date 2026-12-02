import { beforeEach, describe, expect, it } from "vitest";
import {
  addComment, attachEvidence, createDiscussion, FanPulseError, idempotent, listComments, listDiscussions,
  moderateComment, moderateDiscussion, moderationQueue, pollResults, report, resetDB, signIn, toggleReaction, vote,
} from "@/lib/store/store";
import { clearLocalRateLimits } from "@/lib/store/ratelimit";
import { createEvidenceSnapshot } from "@/lib/stats/evidence";
import { demoProvider } from "@/lib/data/demo-provider";

// Runs against whichever backend tests/setup.ts selected (memory, or Postgres with STORE=postgres).
beforeEach(async () => {
  await resetDB();
  clearLocalRateLimits(0);
});

const code = async (fn: () => Promise<unknown>) => {
  try { await fn(); } catch (e) { return (e as FanPulseError).code; }
  return "ok";
};

describe("polls (F04)", () => {
  it("counts one vote per account, and a re-vote changes the choice not the total", async () => {
    const u = await signIn("fan@example.com", "Pat");
    await vote(u.id, "d101", "o1");
    await vote(u.id, "d101", "o1");
    let r = await vote(u.id, "d101", "o2");
    expect(r.total).toBe(1);
    expect(r.myVote).toBe("o2");
    const u2 = await signIn("fan2@example.com", "Sam");
    r = await vote(u2.id, "d101", "o2");
    expect(r.total).toBe(2);
    expect(r.options.find((o) => o.id === "o2")!.votes).toBe(2);
  });

  it("percentages always add up to 100", async () => {
    for (const [i, opt] of ["o1", "o2", "o3"].entries()) await vote((await signIn(`v${i}@x.com`, `Voter ${i}`)).id, "d101", opt);
    expect((await pollResults("d101")).options.reduce((a, o) => a + o.pct, 0)).toBe(100);
  });

  it("anonymous visitors can read results but not vote", async () => {
    expect((await pollResults("d101")).total).toBe(0);
    expect(await code(() => vote(null, "d101", "o1"))).toBe("unauthorized");
  });

  it("locked discussions refuse votes and comments", async () => {
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    const u = await signIn("fan@example.com", "Pat");
    await moderateDiscussion(ed.id, "d101", "lock");
    expect(await code(() => vote(u.id, "d101", "o1"))).toBe("locked");
    expect(await code(() => addComment(u.id, { discussionId: "d101", body: "Hello there" }))).toBe("locked");
  });

  it("concurrent votes from one account still count once", async () => {
    const u = await signIn("fan@example.com", "Pat");
    await Promise.all(["o1", "o2", "o3", "o1", "o2"].map((o) => vote(u.id, "d101", o)));
    expect((await pollResults("d101")).total).toBe(1);
  });
});

describe("comments (F05, F06)", () => {
  it("creates, replies, reacts, reports and moderates", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const other = await signIn("other@example.com", "Lee");
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    const c = await addComment(u.id, { discussionId: "d101", body: "Their defense is better lately." });
    const reply = await addComment(other.id, { discussionId: "d101", body: "Disagree, small sample.", parentId: c.id });
    expect(reply.parentId).toBe(c.id);
    expect((await toggleReaction(other.id, c.id, "good_point")).reactions.good_point).toBe(1);
    await report(other.id, c.id, "Off topic");
    expect(await moderationQueue(ed.id)).toHaveLength(1);
    await moderateComment(ed.id, c.id, "hide_comment");
    const seenByOther = (await listComments("d101", other.id)).find((x) => x.id === c.id)!;
    expect(seenByOther.body).toMatch(/hidden/);
    expect(await moderationQueue(ed.id)).toHaveLength(0);
  });

  it("never exposes author emails", async () => {
    const u = await signIn("private@example.com", "Pat");
    await addComment(u.id, { discussionId: "d101", body: "Testing privacy" });
    expect(JSON.stringify(await listComments("d101", null))).not.toContain("private@example.com");
  });

  it("only editors moderate; fans cannot", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const c = await addComment(u.id, { discussionId: "d101", body: "A fine comment" });
    expect(await code(() => moderateComment(u.id, c.id, "remove_comment"))).toBe("forbidden");
    expect(await code(() => moderateDiscussion(u.id, "d101", "lock"))).toBe("forbidden");
  });

  it("holds suspicious posts for review instead of publishing", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const c = await addComment(u.id, { discussionId: "d101", body: "buy now http://a.com http://b.com" });
    expect(c.status).toBe("held");
    expect((await listComments("d101", null)).some((x) => x.id === c.id)).toBe(false);
    expect((await listComments("d101", u.id)).some((x) => x.id === c.id)).toBe(true);
  });

  it("rate limits fast posting", async () => {
    const u = await signIn("fan@example.com", "Pat");
    for (let i = 0; i < 5; i++) await addComment(u.id, { discussionId: "d101", body: `Comment number ${i}` });
    expect(await code(() => addComment(u.id, { discussionId: "d101", body: "One too many" }))).toBe("rate_limited");
  });

  it("evidence can be attached once, by the author only", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const other = await signIn("other@example.com", "Lee");
    const c = await addComment(u.id, { discussionId: "d101", body: "Look at this" });
    const snap = createEvidenceSnapshot(demoProvider, { kind: "team", metricCode: "pts_pg", period: "season", season: 2026, entityIds: ["hcm", "rvh"] });
    expect(await code(() => attachEvidence(other.id, c.id, snap))).toBe("forbidden");
    await attachEvidence(u.id, c.id, snap);
    expect(await code(() => attachEvidence(u.id, c.id, snap))).toBe("invalid");
    const view = (await listComments("d101", u.id))[0];
    expect(view.evidence?.snapshotId).toBe(snap.snapshotId);
    expect(view.evidence?.entities.map((e) => e.value)).toEqual(snap.entities.map((e) => e.value));
  });

  it("idempotency keys stop double posts", async () => {
    const u = await signIn("fan@example.com", "Pat");
    const a = await idempotent("k1", () => addComment(u.id, { discussionId: "d101", body: "Only once please" }));
    const b = await idempotent("k1", () => addComment(u.id, { discussionId: "d101", body: "Only once please" }));
    expect(a.id).toBe(b.id);
    expect(await listComments("d101", u.id)).toHaveLength(1);
  });
});

describe("editorial workflow (F08)", () => {
  it("drafts stay hidden until approved; one featured per matchup", async () => {
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    const d = await createDiscussion(ed.id, { gameId: "2026-w12-hcm-rvh", question: "Who wins the turnover battle?", context: "", options: ["Mariners", "Hawks"] });
    expect((await listDiscussions()).some((x) => x.id === d.id)).toBe(false);
    await moderateDiscussion(ed.id, d.id, "approve_discussion");
    await moderateDiscussion(ed.id, d.id, "feature");
    const featured = (await listDiscussions({ gameId: "2026-w12-hcm-rvh" })).filter((x) => x.featured);
    expect(featured.map((x) => x.id)).toEqual([d.id]);
  });

  it("requires at least two viewpoints and blocks duplicates", async () => {
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    expect(await code(() => createDiscussion(ed.id, { gameId: "2026-w12-hcm-rvh", question: "Is this one-sided?", context: "", options: ["Yes"] }))).toBe("invalid");
    expect(await code(() => createDiscussion(ed.id, { gameId: "2026-w12-hcm-rvh", question: "Which offense would you trust in a close game?", context: "", options: ["A", "B"] }))).toBe("invalid");
  });

  it("data persists across lookups (same user returned on second sign-in)", async () => {
    const a = await signIn("Pat@Example.com", "Pat");
    const b = await signIn("pat@example.com", "Someone else");
    expect(b.id).toBe(a.id);
    expect(b.displayName).toBe("Pat");
  });
});
