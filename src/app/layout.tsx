import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "@/styles/tokens.css";
import "@/styles/app.css";
import { AuthProvider } from "@/components/client/AuthProvider";
import { THEME_BOOT } from "@/components/client/ThemeToggle";
import { PrefsKeeper } from "@/components/client/PrefsKeeper";
import { currentUser } from "@/lib/server/session";
import { authClientConfig } from "@/lib/server/identity";
import { getProvider } from "@/lib/data/provider";

// ES fonts, self-hosted from @fontsource (no build-time or reader requests to Google).
const roboto = localFont({
  src: [
    { path: "../../node_modules/@fontsource/roboto/files/roboto-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../../node_modules/@fontsource/roboto/files/roboto-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../../node_modules/@fontsource/roboto/files/roboto-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../../node_modules/@fontsource/roboto/files/roboto-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-roboto",
  display: "swap",
});
const condensed = localFont({
  src: [
    { path: "../../node_modules/@fontsource/roboto-condensed/files/roboto-condensed-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../../node_modules/@fontsource/roboto-condensed/files/roboto-condensed-latin-800-normal.woff2", weight: "800", style: "normal" },
  ],
  variable: "--font-roboto-condensed",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "ES FanPulse: NFL stats and fan debate", template: "%s · ES FanPulse" },
  description: "Compare verified NFL matchup stats, vote on data-backed questions and back up your take with evidence.",
  // While the site runs on demo data, nothing is indexed.
  robots: getProvider().isDemo ? { index: false, follow: false } : undefined,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#101114" }],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <html lang="en" className={`${roboto.variable} ${condensed.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body>
        <PrefsKeeper />
        <a href="#main" className="skip-link">Skip to main content</a>
        <AuthProvider config={authClientConfig()} initialUser={u ? { id: u.id, displayName: u.displayName, role: u.role } : null}>{children}</AuthProvider>
      </body>
    </html>
  );
}
