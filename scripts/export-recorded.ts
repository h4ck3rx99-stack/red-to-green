// Copies real recorded runs from the database into data/recorded.json, so they show even if the database is down.
// Usage: npm run export -- <slug> <slug> ...   The first gift is the one on the landing page.
import { writeFileSync } from "node:fs";
import { pool } from "../lib/db";
import { getRun } from "../lib/runs";

const runs = [];
for (const slug of process.argv.slice(2)) {
  const run = await getRun(slug);
  if (!run?.isRecorded || !run.result) throw new Error(`${slug} is not a finished recorded run.`);
  runs.push(run);
}
writeFileSync("data/recorded.json", `${JSON.stringify(runs, null, 2)}\n`);
console.log(runs.map((r) => `${r.status}  ${r.repo}`).join("\n"));
await pool().end();
