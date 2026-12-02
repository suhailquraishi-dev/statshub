import { body, handle, ok } from "@/lib/server/api";
import { currentUser } from "@/lib/server/session";
import { createVerdict, type VerdictInput } from "@/lib/store/store";

export async function POST(req: Request) {
  return handle(async () => {
    const me = await currentUser();
    const b = await body<VerdictInput>(req);
    return ok({
      discussion: await createVerdict(me?.id ?? "", {
        question: String(b.question ?? ""), context: String(b.context ?? ""), sourceUrl: String(b.sourceUrl ?? ""),
        facts: Array.isArray(b.facts) ? b.facts.map((f) => ({ text: String(f?.text ?? ""), sourceUrl: String(f?.sourceUrl ?? "") })) : [],
        options: Array.isArray(b.options) ? b.options.map(String) : [], teamIds: Array.isArray(b.teamIds) ? b.teamIds.map(String) : [],
        attest: b.attest === true,
      }),
    }, { status: 201 });
  });
}
