import { afterAll } from "vitest";
import { useRepo } from "@/lib/store/store";
import { memoryRepo } from "@/lib/store/memory";

// STORE=postgres runs every store test against a real Postgres (DATABASE_URL);
// the default is the in-memory backend. `npm test` runs both.
(process.env as Record<string, string | undefined>).NODE_ENV ??= "test";
if (process.env.STORE === "postgres") {
  if (!process.env.DATABASE_URL) throw new Error("STORE=postgres needs DATABASE_URL (see scripts/test-pg.sh)");
  const { postgresRepo, closePools } = await import("@/lib/store/postgres");
  useRepo(postgresRepo(process.env.DATABASE_URL));
  afterAll(async () => { await closePools(); });
} else {
  useRepo(memoryRepo);
}
