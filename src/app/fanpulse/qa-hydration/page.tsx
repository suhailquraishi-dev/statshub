import { notFound } from "next/navigation";
import { QaMismatch } from "@/components/client/QaMismatch";

export const dynamic = "force-dynamic";

/** QA only: proves reader preferences survive React re-rendering the document after a hydration error. */
export default function QaHydration() {
  if (process.env.NODE_ENV === "production" && process.env.FANPULSE_QA_ROUTES !== "1") notFound();
  return (
    <main id="main" className="fp-main fp-inner">
      <div className="fp-container"><QaMismatch /></div>
    </main>
  );
}
