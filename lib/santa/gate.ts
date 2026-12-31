// The decision. Plain code: no network, no model, no opinion.
// A gift is wrapped only if every check passes.

import { isProtected } from "./paths";
import type { Check, Evidence, NearbyCheck, Observation, TestResult, TestRun, Verdict } from "./types";

export const MAX_FILES = 3;
export const MAX_LINES = 80;
export const MIN_NEARBY = 3;

/** These mean the test itself is broken, not that it found a bug. */
const BROKEN_TEST = ["SyntaxError", "ImportError", "NameError", "FixtureLookupError"];
/** The only errors a test may raise by itself. Anything else must come from the project's code. */
const HONEST_FAILURE = ["AssertionError", "Failed"];

export function failedHonestly(test: TestResult, testPath: string): boolean {
  if (test.outcome !== "failed" || test.phase !== "call") return false;
  const types = test.errorTypes ?? [];
  if (types.length === 0 || types.some((t) => BROKEN_TEST.includes(t))) return false;
  if (types.some((t) => HONEST_FAILURE.includes(t))) return true;
  return !!test.errorFile && test.errorFile !== testPath;
}

export const failures = (run: TestRun) => run.tests.filter((t) => t.outcome === "failed" || t.outcome === "error");
export const passedIds = (run: TestRun) => new Set(run.tests.filter((t) => t.outcome === "passed").map((t) => t.id));

/** Tests named test_still_... guard nearby behaviour that works today. They must pass before the fix as well as after. */
export const isGuard = (test: TestResult) => /::test_still_[^:]*$/.test(test.id);

/** The bug showed itself: at least one test failed, and nothing hung. */
const isRed = (run: TestRun) => !run.timedOut && failures(run).length > 0;

/** Both runs failed, and every failure was an honest one. */
export function provenRed(runs: TestRun[], testPath: string | null): boolean {
  return (
    testPath !== null &&
    runs.length === 2 &&
    runs.every((run) => isRed(run) && failures(run).every((t) => failedHonestly(t, testPath) && !isGuard(t)))
  );
}

/** Every test that was red is now green, and nothing in the file failed or was skipped. */
export function provenGreen(red: TestRun[], green: TestRun[]): boolean {
  const redIds = red.flatMap((run) => failures(run).map((t) => t.id));
  return (
    redIds.length > 0 &&
    green.length === 2 &&
    green.every((run) => {
      const passed = passedIds(run);
      return !run.timedOut && redIds.every((id) => passed.has(id)) && run.tests.every((t) => t.outcome === "passed");
    })
  );
}

/** Tests that passed before the fix and do not pass now. A missing test counts as broken. */
export function newlyBroken(before: TestRun, after: TestRun): string[] {
  const now = passedIds(after);
  return [...passedIds(before)].filter((id) => !now.has(id));
}

/** A check is usable if it gave the same real answer twice on the original code. */
export const isUsable = ({ before }: NearbyCheck) => before.length === 2 && before.every((o) => o.ok && o.text === before[0]!.text);

/** The same answer, or a more specific kind of the same error, which code that caught the old one still catches. */
const sameAnswer = (before: Observation, after: Observation) =>
  after.text === before.text || (!!before.errorTypes?.[0] && !!after.errorTypes?.includes(before.errorTypes[0]));

/** Usable checks whose answer is different after the fix. */
export const sideEffects = (checks: NearbyCheck[]) =>
  checks.filter((c) => isUsable(c) && (c.after.length !== 2 || c.after.some((o) => !sameAnswer(c.before[0]!, o))));

export function decide(e: Evidence): Verdict {
  const redTwice = e.red.length === 2 && e.red.every(isRed);
  const honest = provenRed(e.red, e.testPath);
  const sameTest = e.testHashBefore !== null && e.testHashBefore === e.testHashAfter;
  const touched = e.changedFiles.length > 0;
  const sourceOnly = touched && !e.changedFiles.some(isProtected);
  const greenTwice = provenGreen(e.red, e.green);
  const nothingBroke =
    e.baselineBefore !== null && e.baselineAfter !== null && newlyBroken(e.baselineBefore, e.baselineAfter).length === 0;
  const small = touched && e.changedFiles.length <= MAX_FILES && e.changedLines > 0 && e.changedLines <= MAX_LINES;

  const changedNearby = sideEffects(e.nearby).length > 0;
  const nearbySame = !changedNearby && e.nearby.filter(isUsable).length >= MIN_NEARBY;

  const checks: Check[] = [
    { rule: "The new test failed twice before the fix", passed: redTwice },
    { rule: "It failed because of the bug, not because the test was broken", passed: honest },
    { rule: "The test file is identical before and after the fix", passed: sameTest },
    { rule: "The fix touched no tests, test settings or dependencies", passed: sourceOnly },
    { rule: "The new test passed twice after the fix", passed: greenTwice },
    { rule: "Every test that passed before still passes", passed: nothingBroke },
    { rule: `The fix is small: at most ${MAX_FILES} files and ${MAX_LINES} lines`, passed: small },
    { rule: "Nearby behaviour gave the same answers before and after the fix", passed: nearbySame },
  ];

  // Later checks mean nothing until the bug is proven and a fix exists, so stop at the first cause.
  const reasons: string[] = [];
  if (!honest) reasons.push("I couldn't make the bug happen, so I can't claim I fixed it.");
  else if (!touched) reasons.push("I made the bug happen, but I couldn't write a fix I was allowed to use.");
  else {
    if (!sameTest) reasons.push("The test changed along the way, so its result proves nothing.");
    if (!sourceOnly) reasons.push("My fix touched tests or settings, which would be cheating.");
    if (!small) reasons.push("My fix was too big to be a gift.");
    if (!greenTwice) reasons.push("I made the bug happen, but my fix didn't make it go away.");
    else if (!nothingBroke) reasons.push("My fix worked but broke another test, so I threw it away.");
    else if (changedNearby) reasons.push("My fix worked but also changed something you didn't ask for, so I threw it away.");
    else if (!nearbySame) reasons.push("My fix worked, but I couldn't check what else it might have changed.");
  }

  return { result: checks.every((c) => c.passed) ? "gift" : "coal", reasons, checks };
}
