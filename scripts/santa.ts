// Run the loop from the terminal.
//   npm run santa -- <github url> "<wish>"                      real model, saved as a recorded run
//   npm run santa -- <github url> "<wish>" --sample <file.json> saved answers, no OpenAI, nothing saved
import { readFileSync, writeFileSync } from "node:fs";
import { ledgerFor, spentUsd } from "../lib/budget";
import { pool } from "../lib/db";
import { createRecordedRun, executeRun } from "../lib/runs";
import { openAiAsk, type Ask } from "../lib/santa/model";
import { runSanta } from "../lib/santa/run";
import type { RunResult } from "../lib/santa/types";
import { checkWish } from "../lib/santa/wish";

const args = process.argv.slice(2);
const at = args.indexOf("--sample");
const sample = at >= 0 ? args.splice(at, 2)[1] : null;
const wish = checkWish(args[0], args[1]);
if ("error" in wish) throw new Error(wish.error);

const log = (step: string, message: string) => console.log(`[${step}] ${message}`);
let result: RunResult;

if (sample) {
  console.log("SAMPLE MODE: the model's answers come from a file. This is not a real result.\n");
  const answers = JSON.parse(readFileSync(sample, "utf8")) as Record<string, unknown>;
  const ask: Ask = async (q) => {
    if (!(q.step in answers)) throw new Error(`The sample has no answer for "${q.step}".`);
    return answers[q.step];
  };
  result = await runSanta(wish, { ask, emit: log });
} else {
  const run = await createRecordedRun(wish);
  const answers: Record<string, unknown> = {};
  const real = openAiAsk(ledgerFor(run.id));
  result = await executeRun(run.id, wish, log, async (q) => (answers[q.step] = await real(q)));
  writeFileSync(`tests/samples/${wish.repo}.json`, `${JSON.stringify(answers, null, 2)}\n`);
  const total = await spentUsd();
  const { rows } = await pool().query(
    "select step, model, input_tokens, cached_tokens, output_tokens, cost_usd::float8 as cost, is_estimate from model_calls where run_id = $1 order by id", [run.id],
  );
  console.table(rows);
  console.log(`saved as /g/${run.slug}\ntotal spent so far, all runs: $${total.toFixed(4)}`);
  await pool().end();
}

const e = result.evidence;
console.log(`\n===== BEFORE THE FIX =====\n${e.red.at(-1)?.output ?? "(no test was run)"}`);
console.log(`\n===== THE FIX =====\n${result.diff ?? "(none)"}`);
console.log(`\n===== AFTER THE FIX =====\n${e.green.at(-1)?.output ?? "(not reached)"}`);
console.log(`\n===== THE GATE =====`);
for (const c of result.checks) console.log(`${c.passed ? "PASS" : "FAIL"}  ${c.rule}`);
console.log(`\nRESULT: ${result.result.toUpperCase()}\n${result.reasons.join("\n") || result.explanation}`);
if (result.result === "coal") console.log(`\nLast output:\n${result.lastOutput}`);
console.log("timings (ms):", JSON.stringify(result.timings));
