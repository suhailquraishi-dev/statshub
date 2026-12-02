import { handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { FanPulseError } from "@/lib/store/store";
import { runJob } from "@/lib/jobs";

/** Editors can run a background job on demand (e.g. "detect-signals"). */
export async function POST(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  return handle(async () => {
    const me = await currentUser();
    if (!me) throw new FanPulseError("unauthorized", "Sign in to take part.");
    if (me.role !== "editor") throw new FanPulseError("forbidden", "Editors only.");
    const { name } = await params;
    return ok({ result: await runJob(name) });
  });
}
