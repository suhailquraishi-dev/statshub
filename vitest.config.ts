import { defineConfig } from "vitest/config";
import path from "node:path";

const pg = process.env.STORE === "postgres";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // One shared database: run files one at a time against Postgres.
    fileParallelism: !pg,
  },
});
