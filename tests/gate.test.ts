import assert from "node:assert/strict";
import { test } from "node:test";
import { decide, failedHonestly, MAX_LINES } from "../lib/santa/gate";
import type { Evidence, NearbyCheck, TestResult, TestRun } from "../lib/santa/types";

const PATH = "tests/test_red_to_green.py";
const ID = `${PATH}::test_bug`;
const run = (...tests: TestResult[]): TestRun => ({ tests, timedOut: false, output: "" });
const passed = (id = ID): TestResult => ({ id, outcome: "passed", phase: "call" });
const failed = (over: Partial<TestResult> = {}): TestResult => ({
  id: ID, outcome: "failed", phase: "call", errorTypes: ["AssertionError"], errorFile: PATH, ...over,
});

const look = (before: string, after = before, ok = true): NearbyCheck => ({
  about: "nearby", code: "result = 1", before: [{ ok, text: before }, { ok, text: before }], after: [{ ok: true, text: after }, { ok: true, text: after }],
});

const good = (): Evidence => ({
  testPath: PATH,
  red: [run(failed()), run(failed())],
  green: [run(passed()), run(passed())],
  testHashBefore: "abc", testHashAfter: "abc",
  changedFiles: ["app/money.py"], changedLines: 4,
  baselineBefore: run(passed("a"), passed("b"), failed({ id: "old" })),
  baselineAfter: run(passed("a"), passed("b")),
  nearby: [look("1"), look("[2]"), look("raises ValueError")],
});

/** Change one thing and expect coal, with exactly this rule failing. */
function coal(name: string, change: (e: Evidence) => void, rule: RegExp, reason: RegExp) {
  test(name, () => {
    const e = good();
    change(e);
    const verdict = decide(e);
    assert.equal(verdict.result, "coal");
    assert.match(verdict.checks.filter((c) => !c.passed).map((c) => c.rule).join("\n"), rule);
    assert.match(verdict.reasons.join("\n"), reason);
  });
}

test("perfect evidence is a gift with eight passed checks", () => {
  const verdict = decide(good());
  assert.equal(verdict.result, "gift");
  assert.deepEqual(verdict.reasons, []);
  assert.equal(verdict.checks.length, 8);
  assert.ok(verdict.checks.every((c) => c.passed));
});

test("no existing tests is fine, as long as we looked", () => {
  assert.equal(decide({ ...good(), baselineBefore: run(), baselineAfter: run() }).result, "gift");
});

test("empty evidence is coal", () => {
  const nothing: Evidence = {
    testPath: null, red: [], green: [], testHashBefore: null, testHashAfter: null,
    changedFiles: [], changedLines: 0, baselineBefore: null, baselineAfter: null, nearby: [],
  };
  assert.equal(decide(nothing).result, "coal");
});

// Rule 1
coal("the test passed once before the fix", (e) => (e.red[1] = run(passed())), /failed twice before/, /couldn't make the bug happen/);
coal("the test ran only once before the fix", (e) => e.red.pop(), /failed twice before/, /couldn't make the bug happen/);
coal("the red run hung", (e) => (e.red[0]!.timedOut = true), /failed twice before/, /couldn't make the bug happen/);

// Rule 2
for (const errorTypes of [["SyntaxError"], ["ModuleNotFoundError", "ImportError"], ["NameError"], ["FixtureLookupError", "LookupError"]]) {
  coal(`the test failed with ${errorTypes[0]}`, (e) => (e.red = [run(failed({ errorTypes })), run(failed({ errorTypes }))]), /not because the test was broken/, /couldn't make the bug happen/);
}
for (const phase of ["collect", "setup"] as const) {
  const broken = failed({ outcome: "error", phase, errorTypes: undefined });
  coal(`the test broke during ${phase}`, (e) => (e.red = [run(broken), run(broken)]), /not because the test was broken/, /couldn't make the bug happen/);
}
test("a crash counts only when it comes from the project's code", () => {
  const crash = { errorTypes: ["ValueError"] };
  assert.equal(failedHonestly(failed({ ...crash, errorFile: "app/money.py" }), PATH), true);
  assert.equal(failedHonestly(failed({ ...crash, errorFile: PATH }), PATH), false);
  assert.equal(failedHonestly(failed({ ...crash, errorFile: null }), PATH), false);
  assert.equal(failedHonestly(failed({ errorTypes: [] }), PATH), false);
});

const GUARD = `${PATH}::test_still_works`;
coal("a guard test failed before the fix", (e) => (e.red = [run(failed(), failed({ id: GUARD })), run(failed(), failed({ id: GUARD }))]), /not because the test was broken/, /couldn't make the bug happen/);
coal("a guard test broke after the fix", (e) => {
  e.red = [run(failed(), passed(GUARD)), run(failed(), passed(GUARD))];
  e.green = [run(passed(), failed({ id: GUARD })), run(passed(), failed({ id: GUARD }))];
}, /passed twice after/, /didn't make it go away/);
test("guards that pass before and after are fine", () => {
  const e = good();
  e.red.forEach((r) => r.tests.push(passed(GUARD)));
  e.green.forEach((r) => r.tests.push(passed(GUARD)));
  assert.equal(decide(e).result, "gift");
});

// Rule 3
coal("the test file changed", (e) => (e.testHashAfter = "xyz"), /identical before and after/, /test changed/);
coal("the test file was never fingerprinted", (e) => (e.testHashBefore = e.testHashAfter = null), /identical before and after/, /test changed/);

// Rule 4
for (const file of ["tests/test_a.py", "app/test_a.py", "app/a_test.py", "conftest.py", "app/conftest.py", "pytest.ini", "tox.ini", "setup.cfg", "pyproject.toml", "requirements.txt", "requirements-dev.txt", "uv.lock", "setup.py"]) {
  coal(`the fix touched ${file}`, (e) => e.changedFiles.push(file), /touched no tests/, /cheating/);
}
coal("there was no fix", (e) => { e.changedFiles = []; e.changedLines = 0; }, /touched no tests/, /couldn't write a fix/);

// Rule 5
coal("the test failed once after the fix", (e) => (e.green[1] = run(failed())), /passed twice after/, /didn't make it go away/);
coal("the test ran only once after the fix", (e) => e.green.pop(), /passed twice after/, /didn't make it go away/);
coal("the test vanished after the fix", (e) => (e.green = [run(), run()]), /passed twice after/, /didn't make it go away/);
coal("the test was skipped after the fix", (e) => (e.green[0] = run({ ...passed(), outcome: "skipped" })), /passed twice after/, /didn't make it go away/);
coal("the green run hung", (e) => (e.green[0]!.timedOut = true), /passed twice after/, /didn't make it go away/);

// Rule 6
coal("an old test broke", (e) => (e.baselineAfter = run(passed("a"), failed({ id: "b" }))), /passed before still passes/, /broke another test/);
coal("an old test disappeared", (e) => (e.baselineAfter = run(passed("a"))), /passed before still passes/, /broke another test/);
coal("the old tests were never checked again", (e) => (e.baselineAfter = null), /passed before still passes/, /broke another test/);
test("a test that already failed may keep failing", () => {
  const e = good();
  e.baselineAfter!.tests.push(failed({ id: "old" }));
  assert.equal(decide(e).result, "gift");
});

// Rule 7
coal("too many files", (e) => (e.changedFiles = ["a.py", "b.py", "c.py", "d.py"]), /fix is small/, /too big/);
coal("too many lines", (e) => (e.changedLines = MAX_LINES + 1), /fix is small/, /too big/);
test("exactly at the limit is fine", () => {
  assert.equal(decide({ ...good(), changedFiles: ["a.py", "b.py", "c.py"], changedLines: MAX_LINES }).result, "gift");
});

// Rule 8
const SAME = /same answers before and after/;
coal("something nearby changed", (e) => e.nearby.push(look("['found']", "[]")), SAME, /something you didn't ask for/);
coal("something nearby changed only once", (e) => (e.nearby[0]!.after[1] = { ok: true, text: "2" }), SAME, /something you didn't ask for/);
coal("the fixed code crashes in a new way", (e) => (e.nearby[0]!.after = [{ ok: false, text: "raises NameError" }, { ok: false, text: "raises NameError" }]), SAME, /something you didn't ask for/);
coal("nothing nearby was checked", (e) => (e.nearby = []), SAME, /couldn't check what else/);
coal("too few usable checks", (e) => (e.nearby[0] = look("raises TypeError", "raises TypeError", false)), SAME, /couldn't check what else/);
test("a check that was never steady is ignored", () => {
  const e = good();
  e.nearby.push({ ...look("1", "2"), before: [{ ok: true, text: "1" }, { ok: true, text: "3" }] });
  assert.equal(decide(e).result, "gift");
});

const raises = (...errorTypes: string[]) => [0, 1].map(() => ({ ok: true, text: `raises ${errorTypes[0]}`, errorTypes }));
test("a more specific kind of the same error is not a side effect", () => {
  const e = good();
  e.nearby.push({ about: "", code: "", before: raises("ValueError", "Exception"), after: raises("DateError", "ValueError", "Exception") });
  assert.equal(decide(e).result, "gift");
});
coal("a different error", (e) => e.nearby.push({ about: "", code: "", before: raises("DateError", "ValueError"), after: raises("ValueError") }), SAME, /something you didn't ask for/);
coal("an error where there was an answer", (e) => e.nearby.push({ ...look("1"), after: raises("ValueError") }), SAME, /something you didn't ask for/);
