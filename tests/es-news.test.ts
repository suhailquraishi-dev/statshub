import { describe, expect, it } from "vitest";
import { decodeEntities, parseEsFeed } from "@/lib/news/es";

const item = (o: { title: string; link: string; cats: string[]; image?: string; guid?: string }) => `<item>
  <title>${o.title}</title>
  <link>${o.link}</link>
  <pubDate>Sat, 05 Dec 2026 04:15:07 +0000</pubDate>
  ${o.cats.map((c) => `<category><![CDATA[${c}]]></category>`).join("")}
  <guid isPermaLink="false">https://www.essentiallysports.com/?p=${o.guid ?? "1"}</guid>
  ${o.image ? `<media:content url="${o.image}" medium="image" />` : ""}
</item>`;

describe("EssentiallySports NFL feed", () => {
  it("keeps NFL stories with a club, tags the link and keeps only ES-hosted photos", () => {
    const xml = `<rss><channel>${[
      item({ title: "Peyton Manning Calls Out Cowboys&#8217; Front Office", link: "https://www.essentiallysports.com/nfl-a/", cats: ["Dallas Cowboys", "NFL", "Dak Prescott"], image: "https://image-cdn.essentiallysports.com/a.jpg", guid: "42" }),
      item({ title: "College story", link: "https://www.essentiallysports.com/cfb/", cats: ["College Football", "LSU Tigers"] }),
      item({ title: "No club", link: "https://www.essentiallysports.com/nfl-b/", cats: ["NFL"] }),
      item({ title: "Off site", link: "https://evil.example/nfl/", cats: ["NFL", "Buffalo Bills"] }),
      item({ title: "Foreign photo", link: "https://www.essentiallysports.com/nfl-c/", cats: ["NFL", "Kansas City Chiefs"], image: "https://elsewhere.example/x.jpg" }),
    ].join("")}</channel></rss>`;
    const s = parseEsFeed(xml);
    expect(s.map((x) => x.team.abbr)).toEqual(["DAL", "KC"]);
    expect(s[0]).toMatchObject({
      id: "es-42",
      title: "Peyton Manning Calls Out Cowboys’ Front Office",
      href: "https://www.essentiallysports.com/nfl-a/?utm_source=fanpulse&utm_medium=referral&utm_campaign=around_the_league",
      imageUrl: "https://image-cdn.essentiallysports.com/a.jpg",
      team: { abbr: "DAL", city: "Dallas", name: "Cowboys" },
      published: "2026-12-05T04:15:07.000Z",
    });
    expect(s[1].imageUrl).toBeUndefined();
  });

  it("picks the club named in the headline over the first tag", () => {
    const xml = item({ title: "Eli Manning on the Giants documentary", link: "https://www.essentiallysports.com/x/", cats: ["New England Patriots", "New York Giants", "NFL"] });
    expect(parseEsFeed(xml)[0].team.abbr).toBe("NYG");
  });

  it("decodes numeric and named entities", () => {
    expect(decodeEntities("A &amp; B &#8220;x&#8221; &#x2019;")).toBe("A & B “x” ’");
  });
});
