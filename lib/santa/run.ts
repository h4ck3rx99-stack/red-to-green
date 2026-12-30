// The whole loop, in order. Each step lives in its own file; this one only connects them.

import { createHash } from "node:crypto";
import { applyFix, fullPatch, proposeFix, resetSource, type Applied } from "./fix";
import { decide, newlyBroken, passedIds, provenGreen, provenRed } from "./gate";
import { install } from "./install";
import type { Ask } from "./model";
import { preparePytest, runPytest } from "./pytest";
import { chooseTestPath, writeRedTest, type RedTest } from "./redtest";
import { describeSpot, findSpot } from "./spot";
import { clean } from "./text";
import { Coal, OUT_OF_TIME, type Emit, type Evidence, type RunResult, type TestRun } from "./types";
import type { Wish } from "./wish";
import { Clock, cloneRepo, KIT, REPO, Workshop } from "./workshop";

const BUDGET_MS = 240_000;
const TEST_CAP_MS = 25_000;
const BASELINE_CAP_MS = 40_000;
const MODEL_CAP_MS = 75_000;

export async function runSanta(wish: Wish, deps: { ask: Ask; emit: Emit }): Promise<RunResult> {
  const { ask, emit } = deps;
  const clock = new Clock(BUDGET_MS);
  const evidence: Evidence = {
    testPath: null, red: [], green: [], testHashBefore: null, testHashAfter: null,
    changedFiles: [], changedLines: 0, baselineBefore: null, baselineAfter: null,
  };
  const result: RunResult = {
    result: "coal", reasons: [], checks: [], repo: `${wish.owner}/${wish.repo}`, wish: wish.wish, commitSha: null,
    evidence, testCode: null, diff: null, patch: null, explanation: null, tried: [], lastOutput: null, timings: {},
  };

  const started = Date.now();
  let shop: Workshop | null = null;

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

  // Steps 8 to 10. Two chances to turn it green without breaking anything.
  async function fixIt(box: Workshop, context: string, test: { path: string; code: string; output: string }, alreadyPassing: string[]) {
    let failed: { diff: string; output: string } | undefined;
    for (const message of ["Writing the smallest fix I can.", "That fix wasn't good enough. Trying once more, from scratch."]) {
      await resetSource(box);
      const fix = await step("fix", message, () => proposeFix(ask, context, test, clock.left(MODEL_CAP_MS), failed));
      const applied: Applied | { error: string } = await applyFix(box, fix.edits);
      if ("error" in applied) {
        failed = { diff: JSON.stringify(fix.edits).slice(0, 3000), output: applied.error };
        continue;
      }
      evidence.changedFiles = applied.changedFiles;
      evidence.changedLines = applied.changedLines;
      result.diff = applied.diff;
      result.explanation = clean(fix.explanation, 600);

      evidence.green = await step("green", "Running the same test twice more. Now it has to pass.", () => runTwice(box, test.path));
      evidence.baselineAfter = await step("after", "Checking that nothing else broke.", async () =>
        alreadyPassing.length ? runPytest(box, { capMs: BASELINE_CAP_MS, only: alreadyPassing }) : { tests: [], timedOut: false, output: "" },
      );
      evidence.testHashAfter = await hashTest(box, test.path);
      if (decide(evidence).result === "gift") {
        result.patch = await fullPatch(box, test.path);
        await emit("green", "PASS, twice. Wrapping your gift.");
        return;
      }
      const broken = newlyBroken(evidence.baselineBefore!, evidence.baselineAfter);
      const output = provenGreen(evidence.red, evidence.green) ? `These tests broke: ${broken.join(", ")}\n${evidence.baselineAfter.output}` : evidence.green[1]!.output;
      failed = { diff: applied.diff.slice(0, 6000), output };
    }
  }
}

/** Only show rules we got as far as testing. The first two are about the red test, the rest need a finished fix. */
function reachedChecks(e: Evidence) {
  const checks = decide(e).checks;
  if (e.red.length < 2) return [];
  return e.testHashAfter ? checks : checks.slice(0, 2);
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
  return e.red.at(-1)?.output ?? e.baselineBefore?.output ?? null;
}
