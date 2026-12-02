import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { FanPulseError, importNewsletterResults } from "@/lib/store/store";
import { parseBeehiivPollCsv, parseBeehiivPollJson, ParseError } from "@/lib/newsletter/parse";

/** Editors import newsletter poll results (beehiiv JSON or CSV). Only counts are stored. */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const me = await currentUser();
    const b = await body<{ format: "json" | "csv"; text: string; channelLabel: string; externalPollId?: string; choiceMap?: Record<string, string> }>(req);
    const text = String(b.text ?? "");
    if (text.length > 2_000_000) throw new FanPulseError("invalid", "That file is too large.");
    let parsed;
    try {
      parsed = b.format === "csv" ? parseBeehiivPollCsv(text, b.externalPollId || "csv") : parseBeehiivPollJson(text);
    } catch (e) {
      if (e instanceof ParseError) throw new FanPulseError("invalid", e.message);
      throw e;
    }
    const poll = await importNewsletterResults(me?.id ?? "", id, {
      channelLabel: String(b.channelLabel ?? ""), externalPollId: b.externalPollId || parsed.externalPollId,
      choices: parsed.choices, choiceMap: b.choiceMap && typeof b.choiceMap === "object" ? b.choiceMap : undefined,
    });
    return ok({ poll, choices: parsed.choices.length });
  });
}
