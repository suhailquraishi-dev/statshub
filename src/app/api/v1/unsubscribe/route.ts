import { body, handle, ok } from "@/lib/server/api";
import { FanPulseError } from "@/lib/store/store";
import { unsubscribe } from "@/lib/digest";

/** One-click unsubscribe from the weekly email (POST, so link scanners can't trigger it). */
export async function POST(req: Request) {
  return handle(async () => {
    const b = await body<{ t: string }>(req);
    if (!(await unsubscribe(String(b.t ?? "")))) throw new FanPulseError("invalid", "That unsubscribe link isn't valid. Change email settings on your account page instead.");
    return ok({ ok: true });
  });
}
