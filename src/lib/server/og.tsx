import { readFile } from "node:fs/promises";
import path from "node:path";

/** Roboto for share images (Satori reads .woff, not .woff2). Loaded once. */
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 700 | 800; style: "normal" }[]> | null = null;
export function ogFonts() {
  if (!fonts) {
    const dir = path.join(process.cwd(), "node_modules/@fontsource");
    fonts = Promise.all([
      readFile(path.join(dir, "roboto/files/roboto-latin-400-normal.woff")).then((data) => ({ name: "Roboto", data, weight: 400 as const, style: "normal" as const })),
      readFile(path.join(dir, "roboto/files/roboto-latin-700-normal.woff")).then((data) => ({ name: "Roboto", data, weight: 700 as const, style: "normal" as const })),
      readFile(path.join(dir, "roboto-condensed/files/roboto-condensed-latin-800-normal.woff")).then((data) => ({ name: "Roboto Condensed", data, weight: 800 as const, style: "normal" as const })),
    ]);
  }
  return fonts;
}

/** Image size: 1200x630 for social, 600x315 (?w=600) for newsletters. */
export function ogSize(req: Request) {
  const w = new URL(req.url).searchParams.get("w") === "600" ? 600 : 1200;
  return { width: w, height: Math.round(w * 0.525), scale: w / 1200 };
}

export const OG = { ink: "#0e1014", ink3: "#565c67", blue: "#0a6fde", blueSoft: "#e8f2ff", slate: "#5c6373", track: "#f0f2f5", bg: "#ffffff", line: "#dfe2e7" };

export function OgBrand({ s, note }: { s: number; note?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14 * s }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 56 * s, height: 48 * s, background: "#0A7DFA", color: "#fff", fontFamily: "Roboto Condensed", fontWeight: 800, fontSize: 30 * s }}>ES</div>
        <div style={{ display: "flex", fontFamily: "Roboto Condensed", fontWeight: 800, fontSize: 34 * s, color: OG.blue, textTransform: "uppercase" }}>FanPulse</div>
      </div>
      {note && <div style={{ display: "flex", fontSize: 22 * s, color: OG.ink3 }}>{note}</div>}
    </div>
  );
}
