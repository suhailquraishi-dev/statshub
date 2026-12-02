// Apply src/lib/store/schema.sql and seed starter questions. Idempotent.
// Usage: DATABASE_URL=postgres://... npm run db:migrate
import { Pool } from "pg";
import { migrate } from "@/lib/store/postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const pool = new Pool({ connectionString: url });
await migrate(pool);
const { rows } = await pool.query("SELECT count(*)::int AS n FROM discussions");
console.log(`Migrated. ${rows[0].n} discussions present.`);
await pool.end();
