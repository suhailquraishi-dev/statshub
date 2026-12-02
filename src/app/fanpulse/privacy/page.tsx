import type { Metadata } from "next";
import { ensureStats } from "@/lib/data/provider";
import Link from "next/link";
import { currentUser } from "@/lib/server/session";
import { SiteChrome, SiteFooter } from "@/components/Shell";

export const metadata: Metadata = { title: "Your data on FanPulse", alternates: { canonical: "/fanpulse/privacy" } };

export default async function PrivacyPage() {
  await ensureStats();
  const user = await currentUser();
  return (
    <>
      <SiteChrome user={user} />
      <main id="main" className="fp-main">
        <div className="fp-container fp-stack" style={{ maxWidth: 820 }}>
          <nav aria-label="Breadcrumb" className="fp-meta"><Link href="/fanpulse">NFL matchups</Link> / Your data</nav>
          <h1 className="fp-page-title">Your data on FanPulse</h1>
          <div className="fp-card fp-stack-sm">
            <p><strong>Reading is free and needs no account.</strong> You only sign in to vote, comment or follow a discussion.</p>
            <p><strong>What we keep:</strong> your email (to sign you in), the display name you choose, your votes, comments, reactions, reports and follows.</p>
            <p><strong>What others see:</strong> your display name and what you post. Never your email.</p>
            <p><strong>What we don&apos;t do:</strong> sell your data, or add you to a newsletter because you made an account. Newsletters are a separate opt-in.</p>
            <p><strong>Analytics:</strong> we count actions like &ldquo;voted&rdquo; or &ldquo;posted a comment&rdquo; to improve FanPulse. We never record what your comments say in analytics.</p>
            <p><strong>Your choices:</strong> ask us to delete your account and posts at any time.</p>
            <p className="fp-hint">This prototype summary will be replaced by the EssentiallySports privacy policy before launch.</p>
          </div>
        </div>
      </main>
      <SiteFooter user={user} />
    </>
  );
}
