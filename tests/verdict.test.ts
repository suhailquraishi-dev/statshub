import { beforeEach, describe, expect, it } from "vitest";
import {
  addComment, createVerdict, FanPulseError, getDiscussion, listComments, listDiscussions, moderateComment,
  moderateDiscussion, pollResults, report, resetDB, signIn, vote, voteChannels, type VerdictInput,
} from "@/lib/store/store";
import { clearLocalRateLimits } from "@/lib/store/ratelimit";

beforeEach(async () => { await resetDB(); clearLocalRateLimits(0); });

const code = async (fn: () => Promise<unknown>) => {
  try { await fn(); } catch (e) { return (e as FanPulseError).code + ":" + (e as Error).message; }
  return "ok";
};

const base = (): VerdictInput => ({
  question: "Was the league right to fine the Hawks' linebacker for that hit?",
  sourceUrl: "https://www.essentiallysports.com/nfl-sample-article/",
  facts: [{ text: "The league reviewed the play after the game.", sourceUrl: "https://www.essentiallysports.com/nfl-sample-article/" }],
  options: ["Fair fine", "Too harsh", "Too soft"],
  teamIds: ["rvh"],
  attest: true,
});

async function editor() { return signIn("ed@essentiallysports.com", "Editor"); }

describe("verdicts (C1)", () => {
  it("creates a pending verdict that stays hidden until approved", async () => {
    const ed = await editor();
    const v = await createVerdict(ed.id, base());
    expect(v.kind).toBe("verdict");
    expect(v.gameId).toBeNull();
    expect((await listDiscussions({ kind: "verdict" })).length).toBe(0);
    await moderateDiscussion(ed.id, v.id, "approve_discussion");
    const live = await listDiscussions({ kind: "verdict" });
    expect(live.map((x) => x.id)).toEqual([v.id]);
    expect(live[0].facts).toEqual(base().facts);
    // Matchup listings never include verdicts.
    expect((await listDiscussions()).some((x) => x.id === v.id)).toBe(false);
  });

  it("requires an ES source article, sourced facts and the attestation", async () => {
    const ed = await editor();
    expect(await code(() => createVerdict(ed.id, { ...base(), sourceUrl: "https://example.com/story" }))).toMatch(/^invalid:.*EssentiallySports article/);
    expect(await code(() => createVerdict(ed.id, { ...base(), sourceUrl: "http://www.essentiallysports.com/x" }))).toMatch(/^invalid/);
    expect(await code(() => createVerdict(ed.id, { ...base(), facts: [] }))).toMatch(/^invalid:.*1 to 4 facts/);
    expect(await code(() => createVerdict(ed.id, { ...base(), facts: [{ text: "Unsourced claim here", sourceUrl: "" }] }))).toMatch(/^invalid:.*source link/);
    expect(await code(() => createVerdict(ed.id, { ...base(), attest: false }))).toMatch(/^invalid:.*Confirm/);
    expect(await code(() => createVerdict(ed.id, { ...base(), options: ["Yes"] }))).toMatch(/^invalid/);
  });

  it("refuses questions about family members or private people", async () => {
    const ed = await editor();
    expect(await code(() => createVerdict(ed.id, { ...base(), question: "Did the star cross the line with comments about his wife?" }))).toMatch(/^invalid:.*"wife"/);
    expect(await code(() => createVerdict(ed.id, { ...base(), question: "Should the coach's family have been at the game?" }))).toMatch(/^invalid:.*"family"/);
  });

  it("only editors create verdicts; duplicates are refused", async () => {
    const fan = await signIn("fan@example.com", "Pat");
    expect(await code(() => createVerdict(fan.id, base()))).toMatch(/^forbidden/);
    const ed = await editor();
    await createVerdict(ed.id, base());
    expect(await code(() => createVerdict(ed.id, base()))).toMatch(/^invalid:.*already exists/);
  });

  it("locks itself after 5 reports in 30 minutes, and an editor can reopen", async () => {
    const ed = await editor();
    const v = await createVerdict(ed.id, base());
    await moderateDiscussion(ed.id, v.id, "approve_discussion");
    const author = await signIn("author@example.com", "Author");
    const c = await addComment(author.id, { discussionId: v.id, body: "A heated but fine take." });
    for (let i = 0; i < 4; i++) await report((await signIn(`r${i}@example.com`, `Reporter ${i}`)).id, c.id, "Abuse or harassment");
    expect((await getDiscussion(v.id))!.status).toBe("published");
    await report((await signIn("r5@example.com", "Reporter 5")).id, c.id, "Abuse or harassment");
    const locked = (await getDiscussion(v.id))!;
    expect(locked.status).toBe("locked");
    expect(locked.autoLocked).toBe(true);
    await moderateDiscussion(ed.id, v.id, "unlock");
    expect((await getDiscussion(v.id))!.autoLocked).toBeFalsy();
  });
});

describe("ES clarified and vote channels", () => {
  it("pins one clarified reply per discussion, first in the list", async () => {
    const ed = await editor();
    const fan = await signIn("fan@example.com", "Pat");
    const a = await addComment(fan.id, { discussionId: "d101", body: "First comment" });
    const b = await addComment(ed.id, { discussionId: "d101", body: "Staff: the stat counts regular season only." });
    await moderateComment(ed.id, b.id, "clarify_comment");
    let list = await listComments("d101", null, "newest");
    expect(list[0].id).toBe(b.id);
    expect(list[0].clarified).toBe(true);
    expect(list[0].authorIsStaff).toBe(true);
    await moderateComment(ed.id, a.id, "clarify_comment");
    list = await listComments("d101", null);
    expect(list.filter((x) => x.clarified).map((x) => x.id)).toEqual([a.id]);
    await moderateComment(ed.id, a.id, "unclarify_comment");
    expect((await listComments("d101", null)).some((x) => x.clarified)).toBe(false);
    expect(await code(() => moderateComment(fan.id, a.id, "clarify_comment"))).toMatch(/^forbidden/);
  });

  it("records whether a vote came from the site or an embed", async () => {
    const u1 = await signIn("a@example.com", "Ann");
    const u2 = await signIn("b@example.com", "Bob");
    await vote(u1.id, "d101", "o1", "embed");
    await vote(u2.id, "d101", "o2");
    expect(await voteChannels("d101")).toEqual({ embed: 1, site: 1 });
    expect((await pollResults("d101")).total).toBe(2);
  });
});

describe("ids and URLs", () => {
  it("created ids never contain '-' so /{id}-{slug} URLs resolve", async () => {
    const { newId } = await import("@/lib/store/store");
    const { parseDiscussionParam } = await import("@/lib/server/view");
    for (let i = 0; i < 500; i++) {
      const id = newId("v");
      expect(id).toMatch(/^v[a-z0-9]+$/);
      expect(parseDiscussionParam(`${id}-some-slug`)).toBe(id);
    }
  });
});
