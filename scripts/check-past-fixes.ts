// Shows the side-effect check a fix we have already judged, to see if it catches the bad ones and leaves the good ones alone.
// Usage: npm run check-past-fixes -- <name> <round>/<owner__repo> ...     Writes data/side-effect-trials/<name>.json
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { ledgerFor } from "../lib/budget";
import { pool } from "../lib/db";
import { createRecordedRun } from "../lib/runs";
import { isUsable, sideEffects } from "../lib/santa/gate";
import { install } from "../lib/santa/install";
import { openAiAsk } from "../lib/santa/model";
import { observeTwice, writeNearbyChecks } from "../lib/santa/nearby";
import { preparePytest, runPytest } from "../lib/santa/pytest";
import { describeSpot, findSpot } from "../lib/santa/spot";
import type { NearbyCheck } from "../lib/santa/types";
import { checkWish } from "../lib/santa/wish";
import { Clock, cloneRepo, KIT, REPO, Workshop } from "../lib/santa/workshop";

const [name, ...fixes] = process.argv.slice(2);
const results: unknown[] = [];

async function tryOne(fix: string) {
  const past = JSON.parse(readFileSync(`data/real-bugs/${fix}.json`, "utf8"));
  const wish = checkWish(`https://github.com/${past.repo}`, past.wish);
  if ("error" in wish) throw new Error(wish.error);
  const { id } = await createRecordedRun(wish);
  const shop = await Workshop.open(new Clock(170_000));
  try {
    await cloneRepo(shop, wish);
    await install(shop);
    await preparePytest(shop);
    await shop.write(`${REPO}/test_santa_trial.py`, past.testCode);
    await runPytest(shop, { capMs: 25_000, file: "test_santa_trial.py", traceTo: `${KIT}/trace.json` });
    const context = describeSpot(await findSpot(shop, wish.wish, `${KIT}/trace.json`), wish.wish);
    const checks = await writeNearbyChecks(openAiAsk(ledgerFor(id)), context, past.diff, 60_000);
    const before = await observeTwice(shop, checks);
    await shop.write(`${KIT}/past.patch`, past.diff);
    const applied = await shop.run("git", ["apply", `${KIT}/past.patch`], { capMs: 10_000 });
    if (applied.code !== 0) throw new Error(`${fix}: the old patch no longer applies`);
    const after = await observeTwice(shop, checks);
    const seen: NearbyCheck[] = checks.map((c, i) => ({ ...c, before: before[i]!, after: after[i]! }));
    const changed = sideEffects(seen);
    results.push({ fix, usable: seen.filter(isUsable).length, sideEffects: changed.length, checks: seen });
    console.log(`\n${changed.length ? "CAUGHT" : "clean "}  ${fix}  usable ${seen.filter(isUsable).length}/${seen.length}`);
    for (const c of changed) console.log(`   ${c.about}\n     before ${c.before[0]!.text.slice(0, 300)}\n     after  ${c.after[0]!.text.slice(0, 300)}`);
    for (const c of seen.filter((c) => !isUsable(c))) console.log(`   unusable: ${c.about}: ${c.before.map((o) => o.text).join(" / ").slice(0, 200)}`);
  } finally {
    await shop.stop();
    // A trial isn't a run, so it mustn't count on the wall. Its spending stays in model_calls.
    await pool().query("delete from runs where id = $1", [id]);
  }
}

const queue = [...fixes];
await Promise.all([1, 2, 3, 4].map(async () => {
  for (let fix = queue.shift(); fix; fix = queue.shift()) await tryOne(fix).catch((e) => console.error(fix, e instanceof Error ? e.message : e));
}));
mkdirSync("data/side-effect-trials", { recursive: true });
writeFileSync(`data/side-effect-trials/${name}.json`, `${JSON.stringify(results, null, 2)}\n`);
const { rows } = await pool().query("select sum(cost_usd)::float8 as spent from model_calls");
console.log("\ntotal spent so far:", rows[0].spent);
await pool().end();
