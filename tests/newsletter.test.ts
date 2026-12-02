import { beforeEach, describe, expect, it } from "vitest";
import { mapChoices, parseBeehiivPollCsv, parseBeehiivPollJson, parseCsv, ParseError } from "@/lib/newsletter/parse";
import { importNewsletterResults, pollResults, resetDB, signIn, vote } from "@/lib/store/store";

beforeEach(async () => { await resetDB(); });

// Same shape as a real beehiiv poll (fields confirmed 2026-12-02); labels and counts are made up.
const beehiivPoll = {
  id: "poll_test-123",
  question: "Which offense would you trust in a close game?",
  poll_type: "voting",
  choices: [
    { id: "c1", label: "Mariners", votes: 40 },
    { id: "c2", label: "hawks", votes: 25 },
    { id: "c3", label: "Too close to call!", votes: 10 },
    { id: "c4", label: "Others (Tell us in the comments)", votes: 5 },
  ],
  completions: 80,
};

describe("parsing", () => {
  it("reads beehiiv poll JSON (bare or wrapped in data)", () => {
    const p = parseBeehiivPollJson(JSON.stringify(beehiivPoll));
    expect(p.externalPollId).toBe("poll_test-123");
    expect(p.choices).toHaveLength(4);
    expect(parseBeehiivPollJson(JSON.stringify({ data: beehiivPoll })).choices[0]).toEqual({ id: "c1", label: "Mariners", votes: 40 });
    expect(() => parseBeehiivPollJson("{nope")).toThrow(ParseError);
    expect(() => parseBeehiivPollJson(JSON.stringify({ choices: [] }))).toThrow(/No choices/);
  });

  it("reads CSV with counts, or one row per response, and ignores identities", () => {
    expect(parseCsv('a,"b, c","d ""q"""\n1,2,3')).toEqual([["a", "b, c", 'd "q"'], ["1", "2", "3"]]);
    const counts = parseBeehiivPollCsv("Choice,Votes\nMariners,40\nHawks,\"1,025\"\n");
    expect(counts.choices).toEqual([{ label: "Mariners", votes: 40 }, { label: "Hawks", votes: 1025 }]);
    const perResponse = parseBeehiivPollCsv("Email,Answer,Date\na@x.com,Mariners,2026-11-30\nb@x.com,Hawks,2026-11-30\nc@x.com,Mariners,2026-11-30\n");
    expect(perResponse.choices).toEqual([{ label: "Mariners", votes: 2 }, { label: "Hawks", votes: 1 }]);
    expect(JSON.stringify(perResponse)).not.toContain("@");
    expect(() => parseBeehiivPollCsv("Email,Date\na,b")).toThrow(/choice column/);
  });

  it("maps choices by label, explicit map wins, unknown becomes other", () => {
    const opts = [{ id: "o1", label: "Mariners" }, { id: "o2", label: "Hawks" }, { id: "o3", label: "Too close to call" }];
    const m = mapChoices(opts, beehiivPoll.choices, { c4: "o3" });
    expect(m).toEqual({ c1: "o1", c2: "o2", c3: "o3", c4: "o3" });
    expect(mapChoices(opts, [{ label: "Something else", votes: 1 }])).toEqual({ "Something else": "other" });
  });
});

describe("importing into a poll", () => {
  it("shows newsletter readers separately and re-sync replaces counts", async () => {
    const ed = await signIn("ed@essentiallysports.com", "Editor");
    const fan = await signIn("fan@example.com", "Pat");
    await vote(fan.id, "d101", "o1");
    const p = parseBeehiivPollJson(JSON.stringify(beehiivPoll));
    let r = await importNewsletterResults(ed.id, "d101", { channelLabel: "The Huddle", externalPollId: p.externalPollId, choices: p.choices });
    expect(r.total).toBe(1); // one-per-account FanPulse total is untouched
    expect(r.external).toHaveLength(1);
    const nl = r.external[0];
    expect(nl.label).toBe("Newsletter readers (The Huddle)");
    expect(nl.total).toBe(80);
    expect(nl.options.find((o) => o.id === "other")?.votes).toBe(5);
    expect(nl.options.reduce((a, o) => a + o.pct, 0)).toBe(100);
    // Re-sync with new numbers replaces, never adds.
    const updated = { ...beehiivPoll, choices: beehiivPoll.choices.map((c) => ({ ...c, votes: c.votes + 1 })) };
    const p2 = parseBeehiivPollJson(JSON.stringify(updated));
    r = await importNewsletterResults(ed.id, "d101", { channelLabel: "The Huddle", externalPollId: p2.externalPollId, choices: p2.choices });
    expect(r.external[0].total).toBe(84);
    expect((await pollResults("d101")).external[0].total).toBe(84);
  });

  it("is editor-only", async () => {
    const fan = await signIn("fan@example.com", "Pat");
    await expect(importNewsletterResults(fan.id, "d101", { channelLabel: "X", externalPollId: "p", choices: [{ label: "a", votes: 1 }] })).rejects.toThrow(/Editors only/);
  });
});
