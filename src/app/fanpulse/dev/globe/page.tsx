import { notFound } from "next/navigation";
import { ensureStats } from "@/lib/data/provider";
import { rankedDiscussions } from "@/lib/server/view";
import { AroundLeague } from "@/components/AroundLeague";

export const dynamic = "force-dynamic";

/** Development-only view of the league globe on its own (needs FANPULSE_QA_ROUTES=1). */
export default async function GlobePreview() {
  if (process.env.FANPULSE_QA_ROUTES !== "1") notFound();
  await ensureStats();
  return (
    <main id="main" className="fp-main" style={{ paddingBottom: 0 }}>
      <div className="fp-container"><h1 className="fp-page-title">Globe preview</h1></div>
      <AroundLeague discussions={await rankedDiscussions(null)} week={13} />
    </main>
  );
}
