import { cookies } from "next/headers";
import type { User } from "@/lib/store/types";
import { identityProvider } from "./identity";

export { SESSION_COOKIE, sealSession, openSession } from "./identity";

/** The signed-in user for this request, whichever identity provider is configured. */
export async function currentUser(): Promise<User | null> {
  const jar = await cookies();
  return identityProvider().userFromCookies(jar);
}
