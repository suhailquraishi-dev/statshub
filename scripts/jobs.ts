// Run FanPulse background jobs. `npm run jobs` loops forever; `npm run jobs -- --once` runs each job once.
// Point it at the same DATABASE_URL / REDIS_URL as the web server.
import { JOBS, runJob } from "@/lib/jobs";

const once = process.argv.includes("--once");
const only = process.argv.find((a) => a.startsWith("--job="))?.slice(6);
const jobs = JOBS.filter((j) => !only || j.name === only);

async function tick(name: string) {
  const r = await runJob(name);
  console.log(`[${r.at}] ${r.ok ? "ok  " : "FAIL"} ${r.job}: ${r.summary}`);
  return r.ok;
}

if (once) {
  let ok = true;
  for (const j of jobs) ok = (await tick(j.name)) && ok;
  const { closePools } = await import("@/lib/store/postgres");
  await closePools();
  process.exit(ok ? 0 : 1);
}
for (const j of jobs) {
  await tick(j.name);
  setInterval(() => void tick(j.name), j.everyMs);
}
console.log(`Running ${jobs.length} job(s). Ctrl+C to stop.`);
