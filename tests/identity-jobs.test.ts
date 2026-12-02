import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { exportSPKI, generateKeyPair, SignJWT } from "jose";
import { verifyEsToken, sealSession, openSession, type JwtConfig } from "@/lib/server/identity";
import { listDiscussions, resetDB, upsertExternalUser } from "@/lib/store/store";
import { runJob } from "@/lib/jobs";
import { parseResp } from "@/lib/server/redis";

let cfg: JwtConfig;
let priv: CryptoKey;

beforeAll(async () => {
  const kp = await generateKeyPair("RS256");
  priv = kp.privateKey as CryptoKey;
  cfg = { cookie: "es_session", issuer: "https://sso.essentiallysports.test", publicKeyPem: await exportSPKI(kp.publicKey), emailClaim: "email", nameClaim: "name" };
});
beforeEach(async () => { await resetDB(); });

const token = (claims: Record<string, unknown>, opts: { iss?: string; exp?: string | number } = {}) =>
  new SignJWT(claims).setProtectedHeader({ alg: "RS256" }).setSubject(String(claims.sub ?? "es-123"))
    .setIssuer(opts.iss ?? cfg.issuer!).setIssuedAt().setExpirationTime(opts.exp ?? "1h").sign(priv);

describe("ES SSO token verification", () => {
  it("accepts a valid token and maps claims", async () => {
    const id = await verifyEsToken(await token({ sub: "es-123", email: "pat@example.com", name: "Pat" }), cfg);
    expect(id).toEqual({ externalId: "es-123", email: "pat@example.com", displayName: "Pat" });
  });
  it("rejects expired, wrong-issuer, tampered and email-less tokens", async () => {
    expect(await verifyEsToken(await token({ email: "a@b.com" }, { exp: Math.floor(Date.now() / 1000) - 3600 }), cfg)).toBeNull();
    expect(await verifyEsToken(await token({ email: "a@b.com" }, { iss: "https://evil.test" }), cfg)).toBeNull();
    const t = await token({ email: "a@b.com" });
    expect(await verifyEsToken(t.slice(0, -4) + "AAAA", cfg)).toBeNull();
    expect(await verifyEsToken(await token({ sub: "x" }), cfg)).toBeNull();
  });
  it("links an SSO identity to one local account", async () => {
    const a = await upsertExternalUser({ externalId: "es-9", email: "Fan@Example.com", displayName: "Fan Nine" });
    const b = await upsertExternalUser({ externalId: "es-9", email: "fan@example.com", displayName: "Renamed" });
    expect(b.id).toBe(a.id);
    expect(a.role).toBe("fan");
  });
});

describe("prototype session cookie", () => {
  it("round-trips and rejects tampering", () => {
    const s = sealSession("u_abc");
    expect(openSession(s)).toBe("u_abc");
    expect(openSession(s.replace("u_abc", "u_xyz"))).toBeNull();
    expect(openSession("garbage")).toBeNull();
  });
});

describe("jobs", () => {
  it("detect-signals drafts each signal once and drafts stay unpublished", async () => {
    const first = await runJob("detect-signals");
    expect(first.ok).toBe(true);
    const pending = await listDiscussions({ statuses: ["pending"] });
    expect(pending.length).toBeGreaterThan(0);
    expect(pending.every((d) => d.source === "signal" && d.signalId)).toBe(true);
    const second = await runJob("detect-signals");
    expect(second.summary).toMatch(/^0 new drafts/);
    expect((await listDiscussions({ statuses: ["pending"] })).length).toBe(pending.length);
    expect((await listDiscussions()).some((d) => d.source === "signal")).toBe(false);
  });
  it("other jobs run", async () => {
    expect((await runJob("refresh-provider")).ok).toBe(true);
    expect((await runJob("cleanup")).ok).toBe(true);
    await expect(runJob("nope")).rejects.toThrow(/Unknown job/);
  });
});

describe("redis RESP parser", () => {
  it("parses replies and waits for incomplete ones", () => {
    expect(parseResp(Buffer.from(":5\r\n"))?.[0]).toBe(5);
    expect(parseResp(Buffer.from("$3\r\nabc\r\n"))?.[0]).toBe("abc");
    expect(parseResp(Buffer.from("$-1\r\n"))?.[0]).toBeNull();
    expect(parseResp(Buffer.from("*2\r\n+OK\r\n:1\r\n"))?.[0]).toEqual(["OK", 1]);
    expect(parseResp(Buffer.from("$5\r\nab"))).toBeNull();
    expect(parseResp(Buffer.from("-ERR bad\r\n"))?.[0]).toBeInstanceOf(Error);
  });
});

describe.runIf(!!process.env.REDIS_URL)("redis rate limit (REDIS_URL set)", () => {
  it("allows max hits per window, then refuses", async () => {
    const { rateLimit } = await import("@/lib/store/ratelimit");
    const key = `test:${Math.random()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await rateLimit(key, 3, 60_000));
    expect(results).toEqual([true, true, true, false]);
  });
});
