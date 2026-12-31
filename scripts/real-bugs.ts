// Runs Santa on every bug in data/real-bugs.json and writes down what happened, gift or coal.
// Usage: npm run real-bugs -- <round name> [repo ...]   "fresh" uses data/fresh-bugs.json, "unseen" uses data/unseen-bugs.json.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ledgerFor } from "../lib/budget";
import { pool } from "../lib/db";
import { createRecordedRun, executeRun } from "../lib/runs";
import { openAiAsk } from "../lib/santa/model";
import { checkWish } from "../lib/santa/wish";

const [round, ...only] = process.argv.slice(2);
if (!round) throw new Error("Name this round, for example: first");
const list = round === "unseen" ? "data/unseen-bugs.json" : round.startsWith("fresh") ? "data/fresh-bugs.json" : "data/real-bugs.json";
const folder = `data/real-bugs/${round}`;
mkdirSync(folder, { recursive: true });
const bugs = (JSON.parse(readFileSync(list, "utf8")) as { repo: string; issue: number; wish: string }[])
  .filter((b) => only.length === 0 || only.includes(b.repo));

async function tryOne(bug: (typeof bugs)[number]) {
  const wish = checkWish(`https://github.com/${bug.repo}`, bug.wish);
  if ("error" in wish) throw new Error(`${bug.repo}: ${wish.error}`);
  const { id, slug } = await createRecordedRun(wish);
  const answers: { step: string; answer: unknown }[] = [];
  const real = openAiAsk(ledgerFor(id));
  const r = await executeRun(id, wish, undefined, async (q) => {
    const answer = await real(q);
    answers.push({ step: q.step, answer });
    return answer;
  });
  const { rows } = await pool().query<{ cost: number; calls: number }>(
    "select coalesce(sum(cost_usd), 0)::float8 as cost, count(*)::int as calls from model_calls where run_id = $1", [id],
  );
  const { cost, calls } = rows[0]!;
  const seconds = Math.round(r.timings.total! / 1000);
  writeFileSync(`${folder}/${bug.repo.replace("/", "__")}.json`, `${JSON.stringify({
    ...bug, slug, commitSha: r.commitSha, result: r.result, reasons: r.reasons, explanation: r.explanation, seconds, costUsd: cost, calls,
    checks: r.checks, nearby: r.evidence.nearby, testCode: r.testCode, diff: r.diff, tried: r.tried, lastOutput: r.lastOutput, timings: r.timings, answers,
  }, null, 2)}\n`);
  console.log(`${r.result.toUpperCase()}  ${bug.repo}#${bug.issue}  ${seconds}s  $${cost.toFixed(3)}  ${r.reasons.join(" ")}`);
}

// Two at a time.
const queue = [...bugs];
await Promise.all([1, 2].map(async () => {
  for (let bug = queue.shift(); bug; bug = queue.shift()) await tryOne(bug).catch((e) => console.error(e instanceof Error ? e.message : e));
}));
await pool().end();
