import { createHmac, createPublicKey, randomBytes, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from "jose";
import { getUser, upsertExternalUser } from "@/lib/store/store";
import type { User } from "@/lib/store/types";

/**
 * Who is signed in. IDENTITY_PROVIDER selects how:
 *  - "prototype" (default): FanPulse's own signed cookie, set by POST /api/v1/auth/signin.
 *  - "jwt": an ES-issued token (ES SSO, e.g. the /join/nfl flow) in a cookie,
 *    verified against ES's JWKS (or a PEM public key). FanPulse never sees a password.
 * Pages and routes only call currentUser() (session.ts), so swapping providers
 * needs no other change.
 */
export type CookieReader = { get(name: string): { value: string } | undefined };

export interface IdentityProvider {
  readonly name: "prototype" | "jwt";
  userFromCookies(jar: CookieReader): Promise<User | null>;
}

export interface AuthClientConfig {
  mode: "prototype" | "jwt";
  /** Where "Sign in" sends the visitor in jwt mode (ES registration). */
  loginUrl?: string;
  logoutUrl?: string;
}

/* ───── prototype ───── */

export const SESSION_COOKIE = "fp_session";
const g = globalThis as unknown as { __fpSecret?: string; __fpJwks?: Map<string, JWTVerifyGetKey> };

function secret(): string {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (!g.__fpSecret) {
    if (process.env.NODE_ENV === "production") console.warn("[identity] SESSION_SECRET is not set; sessions reset on restart.");
    g.__fpSecret = randomBytes(32).toString("hex");
  }
  return g.__fpSecret;
}

function sign(v: string) {
  return createHmac("sha256", secret()).update(v).digest("base64url");
}

/** Signed token for a purpose (e.g. "digest-unsubscribe"), so one token can't be reused for another. */
export function signFor(purpose: string, value: string): string {
  return `${value}.${sign(`${purpose}:${value}`)}`;
}

export function verifyFor(purpose: string, token: string | undefined | null): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const value = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(`${purpose}:${value}`));
  return a.length === b.length && timingSafeEqual(a, b) ? value : null;
}

export function sealSession(userId: string): string {
  return `${userId}.${sign(userId)}`;
}

export function openSession(token: string | undefined): string | null {
  if (!token) return null;
  const i = token.lastIndexOf(".");
  if (i < 1) return null;
  const id = token.slice(0, i);
  const a = Buffer.from(token.slice(i + 1));
  const b = Buffer.from(sign(id));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

const prototypeProvider: IdentityProvider = {
  name: "prototype",
  async userFromCookies(jar) {
    return getUser(openSession(jar.get(SESSION_COOKIE)?.value));
  },
};

/* ───── jwt (ES SSO) ───── */

export interface JwtConfig {
  cookie: string;
  issuer?: string;
  audience?: string;
  jwksUrl?: string;
  publicKeyPem?: string;
  emailClaim: string;
  nameClaim: string;
}

export function jwtConfigFromEnv(env = process.env): JwtConfig {
  return {
    cookie: env.ES_SSO_COOKIE || "es_session",
    issuer: env.ES_SSO_ISSUER || undefined,
    audience: env.ES_SSO_AUDIENCE || undefined,
    jwksUrl: env.ES_SSO_JWKS_URL || undefined,
    publicKeyPem: env.ES_SSO_PUBLIC_KEY?.replace(/\\n/g, "\n") || undefined,
    emailClaim: env.ES_SSO_EMAIL_CLAIM || "email",
    nameClaim: env.ES_SSO_NAME_CLAIM || "name",
  };
}

function keyFor(cfg: JwtConfig): JWTVerifyGetKey | ReturnType<typeof createPublicKey> {
  if (cfg.publicKeyPem) return createPublicKey(cfg.publicKeyPem);
  if (!cfg.jwksUrl) throw new Error("ES SSO needs ES_SSO_JWKS_URL or ES_SSO_PUBLIC_KEY.");
  const cache = (g.__fpJwks ??= new Map());
  if (!cache.has(cfg.jwksUrl)) cache.set(cfg.jwksUrl, createRemoteJWKSet(new URL(cfg.jwksUrl)));
  return cache.get(cfg.jwksUrl)!;
}

/** Verify a token and return the identity claims, or null if invalid/expired/wrong issuer. */
export async function verifyEsToken(token: string, cfg: JwtConfig): Promise<{ externalId: string; email: string; displayName: string } | null> {
  try {
    const key = keyFor(cfg);
    const { payload } = await jwtVerify(token, key as Parameters<typeof jwtVerify>[1], {
      issuer: cfg.issuer, audience: cfg.audience, clockTolerance: 30,
    });
    return claimsToIdentity(payload, cfg);
  } catch {
    return null;
  }
}

function claimsToIdentity(p: JWTPayload, cfg: JwtConfig) {
  const email = typeof p[cfg.emailClaim] === "string" ? (p[cfg.emailClaim] as string) : "";
  if (!p.sub || !email) return null;
  const name = typeof p[cfg.nameClaim] === "string" ? (p[cfg.nameClaim] as string) : "";
  return { externalId: String(p.sub), email, displayName: name };
}

function jwtProvider(cfg: JwtConfig): IdentityProvider {
  return {
    name: "jwt",
    async userFromCookies(jar) {
      const token = jar.get(cfg.cookie)?.value;
      if (!token) return null;
      const id = await verifyEsToken(token, cfg);
      return id ? upsertExternalUser(id) : null;
    },
  };
}

export function identityProvider(): IdentityProvider {
  return process.env.IDENTITY_PROVIDER === "jwt" ? jwtProvider(jwtConfigFromEnv()) : prototypeProvider;
}

export function authClientConfig(): AuthClientConfig {
  if (process.env.IDENTITY_PROVIDER === "jwt") {
    return { mode: "jwt", loginUrl: process.env.ES_SSO_LOGIN_URL || "https://www.essentiallysports.com/join/nfl/", logoutUrl: process.env.ES_SSO_LOGOUT_URL || undefined };
  }
  return { mode: "prototype" };
}
