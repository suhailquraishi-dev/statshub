import { describe, expect, it } from "vitest";
import { normName, parseEspnRoster, espnRoster } from "@/lib/data/es/espn";
import { espnCode } from "@/lib/data/es/map";

const shot = (id: number) => ({ href: `https://a.espncdn.com/i/headshots/nfl/players/full/${id}.png` });

describe("ESPN headshots", () => {
  it("normalises names across punctuation, accents and suffixes", () => {
    expect(normName("D.J. Moore Jr.")).toBe("dj moore");
    expect(normName("DJ Moore")).toBe("dj moore");
    expect(normName("Amon-Ra St. Brown")).toBe("amonra st brown");
    expect(normName("José  Ramírez III")).toBe("jose ramirez");
    expect(normName("Ja'Marr Chase")).toBe("jamarr chase");
  });

  it("keeps only ESPN-hosted headshots and drops names that occur twice", () => {
    const m = parseEspnRoster({
      athletes: [
        { items: [{ fullName: "Brock Purdy", headshot: shot(4361741) }, { fullName: "Chris Smith", headshot: shot(1) }] },
        { items: [{ fullName: "Chris Smith", headshot: shot(2) }, { fullName: "Evil Host", headshot: { href: "https://evil.example/x.png" } }, { fullName: "No Photo" }] },
      ],
    });
    expect(m.get("brock purdy")).toBe("https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/4361741.png&w=200&h=146");
    expect(m.has("chris smith")).toBe(false);
    expect(m.has("evil host")).toBe(false);
    expect(m.has("no photo")).toBe(false);
  });

  it("maps feed abbreviations to ESPN codes and does nothing in tests", async () => {
    expect(espnCode("LA")).toBe("lar");
    expect(espnCode("WAS")).toBe("wsh");
    expect(espnCode("XYZ")).toBeUndefined();
    expect((await espnRoster("SF")).size).toBe(0);
  });
});
