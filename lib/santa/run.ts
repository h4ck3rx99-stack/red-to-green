// The whole loop, in order. Each step lives in its own file; this one only connects them.

import { createHash } from "node:crypto";
import { applyFix, fullPatch, proposeFix, resetSource, type Applied, type Edit } from "./fix";
import { decide, isUsable, MIN_NEARBY, newlyBroken, passedIds, provenGreen, provenRed, sideEffects } from "./gate";
import { install } from "./install";
import type { Ask } from "./model";
import { observeTwice, writeNearbyChecks, type NewCheck } from "./nearby";
import { preparePytest, runPytest } from "./pytest";
import { chooseTestPath, writeRedTest, type RedTest } from "./redtest";
import { describeSpot, findSpot } from "./spot";
import { clean } from "./text";
import { Coal, OUT_OF_TIME, type Emit, type Evidence, type NearbyCheck, type RunResult, type TestRun } from "./types";
import type { Wish } from "./wish";
import { Clock, cloneRepo, KIT, REPO, Workshop } from "./workshop";

const BUDGET_MS = 240_000;
const TEST_CAP_MS = 25_000;
const BASELINE_CAP_MS = 40_000;
const MODEL_CAP_MS = 75_000;
const NEARBY_CAP_MS = 45_000;

export async function runSanta(wish: Wish, deps: { ask: Ask; emit: Emit }): Promise<RunResult> {
  const { ask, emit } = deps;
  const clock = new Clock(BUDGET_MS);
  const evidence: Evidence = {
    testPath: null, red: [], green: [], testHashBefore: null, testHashAfter: null,
    changedFiles: [], changedLines: 0, baselineBefore: null, baselineAfter: null, nearby: [],
  };
  const result: RunResult = {
    result: "coal", reasons: [], checks: [], repo: `${wish.owner}/${wish.repo}`, wish: wish.wish, commitSha: null,
    evidence, testCode: null, diff: null, patch: null, explanation: null, tried: [], lastOutput: null, timings: {},
  };

  const started = Date.now();
  let shop: Workshop | null = null;
  let earlierChecks: NewCheck[] = [];

  /** Announce a step, time it, and remember it as something Santa tried. */
  async function step<T>(name: string, message: string, work: () => Promise<T>): Promise<T> {
    const from = Date.now();
    result.tried.push(message);
    await emit(name, message);
    try {
      return await work();
    } finally {
      result.timings[name] = (result.timings[name] ?? 0) + Date.now() - from;
    }
  }

  try {
    shop = await step("workshop", "Opening a clean, throwaway workshop.", () => Workshop.open(clock));
    const box = shop;
    result.commitSha = await step("clone", `Fetching ${result.repo}.`, () => cloneRepo(box, wish));
    await step("install", "Installing the project, then cutting the network.", () => install(box));
    await preparePytest(box);

    evidence.baselineBefore = await step("baseline", "Running the project's own tests first.", () => runPytest(box, { capMs: BASELINE_CAP_MS }));
    if (evidence.baselineBefore.tests.length === 0 && /ImportError while loading conftest|^ERROR: usage/m.test(evidence.baselineBefore.output)) {
      throw new Coal("The project's own tests won't start in my workshop, so I can't prove anything.", evidence.baselineBefore.output);
    }
    const alreadyPassing = [...passedIds(evidence.baselineBefore)];
    await emit("baseline", alreadyPassing.length ? `${alreadyPassing.length} existing tests pass. They must still pass at the end.` : "No existing tests pass here, so there is nothing to compare later.");

    const spot = await step("spot", "Reading the files closest to your wish.", () => findSpot(box, wish.wish));
    const context = describeSpot(spot, wish.wish);

    const test = await proveRed(box, context, chooseTestPath(spot.tree));
    if (test) {
      // Run it once more, only to see which functions the bug passes through. This run is not evidence.
      const trace = `${KIT}/trace.json`;
      const closer = await step("trace", "Following the failing test to the code it runs.", async () => {
        await runPytest(box, { capMs: TEST_CAP_MS, file: test.path, traceTo: trace });
        return findSpot(box, wish.wish, (await box.read(trace)) ? trace : "");
      });
      await fixIt(box, describeSpot(closer, wish.wish), test, alreadyPassing);
    }

    Object.assign(result, decide(evidence));
    result.checks = reachedChecks(evidence);
  } catch (error) {
    const outOfTime = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    if (!(error instanceof Coal) && !outOfTime) console.error("Santa stopped:", error instanceof Error ? `${error.name}: ${error.message}` : "unknown error");
    result.result = "coal";
    result.reasons = [error instanceof Coal ? error.message : outOfTime ? OUT_OF_TIME : "Something broke in my workshop, so I can't prove anything."];
    result.checks = reachedChecks(evidence);
    if (error instanceof Coal && error.output) result.lastOutput = clean(error.output);
  } finally {
    // Always stop the machine, whatever happened above.
    if (shop) await shop.stop().catch(() => console.error("Could not stop the sandbox. Its own timeout will."));
    result.timings.total = Date.now() - started;
  }

  if (result.result === "coal") {
    result.patch = null;
    result.lastOutput ??= lastUseful(evidence);
  }
  return result;

  // Steps 6 and 7. Two chances to write a test that fails twice for an honest reason.
  async function proveRed(box: Workshop, context: string, path: string): Promise<{ path: string; code: string; output: string } | null> {
    let lastTry: { code: string; output: string } | undefined;
    for (const message of ["Writing a test that should fail because of the bug.", "That test proved nothing. Trying once more."]) {
      const answer: RedTest = await step("red-test", message, () => writeRedTest(box, ask, context, path, clock.left(MODEL_CAP_MS), lastTry));
      if (!answer.can_prove) {
        result.tried.push(`I looked for something to prove: ${clean(answer.why, 300)}`);
        return null;
      }
      evidence.testPath = path;
      result.testCode = answer.test_code;
      evidence.red = await step("red", "Running the new test twice. It has to fail both times.", () => runTwice(box, path));
      if (provenRed(evidence.red, path)) {
        evidence.testHashBefore = await hashTest(box, path);
        await emit("red", "FAIL, twice. The bug is real.");
        return { path, code: answer.test_code, output: evidence.red[1]!.output };
      }
      lastTry = { code: answer.test_code, output: evidence.red.at(-1)!.output };
    }
    return null;
  }

  // Steps 8 to 11. Two chances to turn it green, plus one more if a working fix had a side effect.
  async function fixIt(box: Workshop, context: string, test: { path: string; code: string; output: string }, alreadyPassing: string[]) {
    let failed: { diff: string; output: string; sideEffect?: boolean } | undefined;
    let message = "Writing the smallest fix I can.";
    const retries = { broken: 1, sideEffect: 1 };
    while (true) {
      await resetSource(box);
      evidence.nearby = [];
      const fix = await step("fix", message, () => proposeFix(ask, context, test, clock.left(MODEL_CAP_MS), failed));
      const applied = await applyFix(box, fix.edits);
      if ("error" in applied) {
        failed = { diff: JSON.stringify(fix.edits).slice(0, 3000), output: applied.error };
      } else {
        evidence.changedFiles = applied.changedFiles;
        evidence.changedLines = applied.changedLines;
        result.diff = applied.diff;
        result.explanation = clean(fix.explanation, 600);

        evidence.green = await step("green", "Running the same test twice more. Now it has to pass.", () => runTwice(box, test.path));
        evidence.baselineAfter = await step("after", "Checking that nothing else broke.", async () =>
          alreadyPassing.length ? runPytest(box, { capMs: BASELINE_CAP_MS, only: alreadyPassing }) : { tests: [], timedOut: false, output: "" },
        );
        evidence.testHashAfter = await hashTest(box, test.path);
        if (onlyNearbyLeft(evidence)) await compareNearby(box, context, fix.edits, applied);
        if (decide(evidence).result === "gift") {
          result.patch = await fullPatch(box, test.path);
          await emit("green", "PASS, twice. Wrapping your gift.");
          return;
        }
        const changed = sideEffects(evidence.nearby);
        const broken = newlyBroken(evidence.baselineBefore!, evidence.baselineAfter);
        failed = {
          diff: applied.diff.slice(0, 6000),
          sideEffect: changed.length > 0,
          output: changed.length ? describeChanges(changed)
            : !provenGreen(evidence.red, evidence.green) ? evidence.green[1]!.output
            : broken.length ? `These tests broke: ${broken.join(", ")}\n${evidence.baselineAfter.output}`
            : "",
        };
        if (!failed.output) return; // The fix is fine as far as we know, but it couldn't be checked. Another fix won't help.
      }
      const kind = failed.sideEffect ? "sideEffect" : "broken";
      if (retries[kind]-- === 0) return;
      message = failed.sideEffect ? "That fix changed something you didn't ask for. Trying once more." : "That fix wasn't good enough. Trying once more, from scratch.";
    }
  }

  // Step 10. The same small checks, on the fixed code and on the original.
  async function compareNearby(box: Workshop, context: string, edits: Edit[], applied: Applied) {
    for (const message of ["Checking nearby behaviour, with and without the fix.", "Some of those checks were unusable. Writing a few more."]) {
      const seen = await step("nearby", message, async () => {
        const unusable = evidence.nearby.filter((c) => !isUsable(c));
        const written = await writeNearbyChecks(ask, context, applied.diff, clock.left(NEARBY_CAP_MS), unusable);
        const checks = [...earlierChecks, ...written];
        const after = await observeTwice(box, checks);
        await resetSource(box);
        const before = await observeTwice(box, checks);
        // Put the fix back, and make sure it is exactly the one that was tested.
        const again = await applyFix(box, edits);
        if ("error" in again || again.diff !== applied.diff) throw new Coal("I couldn't put my own fix back the same way, so I stopped.");
        return checks.map((check, i) => ({ ...check, before: before[i]!, after: after[i]! }));
      });
      evidence.nearby = [...evidence.nearby.filter(isUsable), ...seen];
      earlierChecks = [];
      if (evidence.nearby.filter(isUsable).length >= MIN_NEARBY || sideEffects(evidence.nearby).length) break;
    }
    // A second fix has to face the first one's checks too.
    earlierChecks = evidence.nearby.filter(isUsable).map(({ about, code }) => ({ about, code }));
  }
}

/** Every other rule is met, so it's worth paying for the last one. */
const onlyNearbyLeft = (e: Evidence) => decide(e).checks.slice(0, -1).every((c) => c.passed);

const describeChanges = (changed: NearbyCheck[]) =>
  changed.map((c) => `${c.about}\n${c.code}\nbefore the fix: ${c.before[0]!.text}\nafter the fix:  ${c.after.map((o) => o.text).find((t) => t !== c.before[0]!.text) ?? "no answer"}`).join("\n\n");

/** Only show rules we got as far as testing. The first two are about the red test, the rest need a finished fix. */
function reachedChecks(e: Evidence) {
  const checks = decide(e).checks;
  if (e.red.length < 2) return [];
  if (!e.testHashAfter) return checks.slice(0, 2);
  return e.nearby.length ? checks : checks.slice(0, -1);
}

const runTwice = async (box: Workshop, file: string): Promise<TestRun[]> => [
  await runPytest(box, { capMs: TEST_CAP_MS, file }),
  await runPytest(box, { capMs: TEST_CAP_MS, file }),
];

async function hashTest(box: Workshop, path: string): Promise<string | null> {
  const code = await box.read(`${REPO}/${path}`);
  return code === null ? null : createHash("sha256").update(code).digest("hex");
}

function lastUseful(e: Evidence): string | null {
  const broke = e.baselineBefore && e.baselineAfter && newlyBroken(e.baselineBefore, e.baselineAfter).length > 0;
  if (e.green.length && !provenGreen(e.red, e.green)) return e.green.at(-1)!.output;
  if (broke) return e.baselineAfter!.output;
  const changed = sideEffects(e.nearby);
  if (changed.length) return describeChanges(changed);
  return e.red.at(-1)?.output ?? e.baselineBefore?.output ?? null;
}
