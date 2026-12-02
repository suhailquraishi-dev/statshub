import type { Metadata } from "next";
import Link from "next/link";
import { ensureStats, getProvider } from "@/lib/data/provider";
import { currentUser } from "@/lib/server/session";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { AccountPrefs } from "@/components/client/Account";
import { SignInPrompt } from "@/components/client/SignInPrompt";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "My account", robots: { index: false, follow: false } };

export default async function AccountPage() {
  await ensureStats();
  const user = await currentUser();
  const teams = getProvider().teams().map((t) => ({ id: t.id, label: `${t.city} ${t.name}` }));
  return (
    <>
      <SiteChrome user={user} current="account" />
      <main id="main" className="fp-main">
        <div className="fp-container fp-stack" style={{ maxWidth: 820 }}>
          <div className="fp-hero">
            <h1 className="fp-page-title">My account</h1>
            {user && <p className="fp-lede">Signed in as {user.displayName}. Your email is never shown to other fans.</p>}
          </div>
          {user ? (
            <section className="fp-card" aria-label="Settings">
              <AccountPrefs teams={teams} initial={{ favoriteTeamId: user.favoriteTeamId ?? null, digestOptIn: !!user.digestOptIn }} />
            </section>
          ) : (
            <section className="fp-card"><SignInPrompt reason="Sign in to choose your team and email settings." /></section>
          )}
          <p className="fp-meta"><Link href="/fanpulse/privacy">How we use your data</Link></p>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
