import { describe, expect, it } from "vitest";
import { demoProvider as p } from "@/lib/data/demo-provider";
import { contrast, DEMO_EMBLEMS, logoColors } from "@/components/TeamLogo";

describe("team logos", () => {
  it("every drawn emblem belongs to a demo team (the six teams added in Phase 2c use the monogram fallback)", () => {
    const ids = p.teams().map((t) => t.id);
    for (const id of DEMO_EMBLEMS) expect(ids).toContain(id);
    expect(DEMO_EMBLEMS.length).toBeGreaterThanOrEqual(6);
  });

  it("emblem reads against the shield (at least 3:1)", () => {
    for (const t of p.teams()) {
      const { ink } = logoColors(t.colors);
      expect(contrast(t.colors[0], ink)).toBeGreaterThanOrEqual(3);
    }
  });

  it("falls back to white when the secondary colour is too close", () => {
    expect(logoColors(["#A3201E", "#1E1E1E"]).ink).toBe("#ffffff");
    expect(logoColors(["#0B3D5C", "#E8B23A"]).ink).toBe("#E8B23A");
  });
});
