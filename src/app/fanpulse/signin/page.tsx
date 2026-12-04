import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { authClientConfig } from "@/lib/server/identity";
import { SignedInNotifier } from "@/components/client/Embed";
import { PopupSignIn } from "@/components/client/PopupSignIn";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: false } };

/** Standalone sign-in, used as the popup from embedded polls. */
export default async function SignInPage() {
  await ensureStats();
  const user = await currentUser();
  const cfg = authClientConfig();
  return (
    <main id="main" className="fp-main fp-inner">
      <div className="fp-container" style={{ maxWidth: 480 }}>
        <div className="fp-card fp-stack-sm">
          <p className="fp-embed__brand"><img src="/brand/es-mark.svg" alt="" width={28} height={24} /> <span>FanPulse</span></p>
          <h1 className="fp-card-title fp-card-title--lg">{user ? `Welcome, ${user.displayName}` : "Sign in to vote"}</h1>
          {user ? (
            <SignedInNotifier />
          ) : cfg.mode === "jwt" && cfg.loginUrl ? (
            <p><a className="fp-btn fp-btn--primary" href={`${cfg.loginUrl}?redirect_to=${encodeURIComponent("/fanpulse/signin?popup=1")}`}>Sign in with your EssentiallySports account</a></p>
          ) : (
            <>
              <p className="fp-meta">Reading is free. An account keeps voting fair: one vote per person.</p>
              <PopupSignIn />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
