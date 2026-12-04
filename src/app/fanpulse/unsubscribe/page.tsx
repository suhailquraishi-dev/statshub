import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import { SiteChrome, SiteFooter } from "@/components/Shell";
import { currentUser } from "@/lib/server/session";
import { UnsubscribeButton } from "@/components/client/Account";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false, follow: false } };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  await ensureStats();
  const { t } = await searchParams;
  const user = await currentUser();
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main fp-inner">
        <div className="fp-container" style={{ maxWidth: 640 }}>
          <div className="fp-card fp-stack-sm">
            <h1 className="fp-page-title fp-page-title--sm">Weekly FanPulse email</h1>
            {t ? <UnsubscribeButton token={t} /> : <p>This link is missing its code. You can change email settings on <a href="/fanpulse/account">your account page</a>.</p>}
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
