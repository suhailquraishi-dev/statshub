import { body, handle, ok } from "@/lib/server/api";
import { SESSION_COOKIE, sealSession } from "@/lib/server/session";
import { FanPulseError, signIn } from "@/lib/store/store";
import { authClientConfig } from "@/lib/server/identity";

export async function POST(req: Request) {
  return handle(async () => {
    if (authClientConfig().mode !== "prototype") throw new FanPulseError("forbidden", "Sign in through your EssentiallySports account.");
    const b = await body<{ email: string; displayName: string }>(req);
    const u = await signIn(String(b.email ?? ""), String(b.displayName ?? ""));
    const res = ok({ user: { id: u.id, displayName: u.displayName, role: u.role } });
    res.cookies.set(SESSION_COOKIE, sealSession(u.id), { httpOnly: true, sameSite: "lax", path: "/", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30 });
    return res;
  });
}
