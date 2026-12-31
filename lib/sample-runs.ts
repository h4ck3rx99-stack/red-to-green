// Made-up runs for app/dev only. Real pages must never import this file.
import type { RunView, Wall } from "./view";

const RULES = [
  "The new test failed twice before the fix",
  "It failed because of the bug, not because the test was broken",
  "The test file is identical before and after the fix",
  "The fix touched no tests, test settings or dependencies",
  "The new test passed twice after the fix",
  "Every test that passed before still passes",
  "The fix is small: at most 3 files and 80 lines",
  "Nearby behaviour gave the same answers before and after the fix",
];

const START = Date.parse("2026-12-31T10:00:00Z");
const at = (seconds: number) => new Date(START + seconds * 1000).toISOString();

const testPath = "tests/test_santa_shares_add_up.py";
const testName = "test_shares_add_up_to_the_total";

const testCode = `from bill_splitter import split_evenly


def test_shares_add_up_to_the_total():
    shares = split_evenly(10000, ["Asha", "Ben", "Chitra"])

    assert sum(shares.values()) == 10000
`;

const diff = `diff --git a/bill_splitter/splitting.py b/bill_splitter/splitting.py
index 5b1f0a2..c94e7d1 100644
--- a/bill_splitter/splitting.py
+++ b/bill_splitter/splitting.py
@@ -29,8 +29,11 @@ def split_evenly(total: int, people: Sequence[str]) -> dict[str, int]:
     _check_people(people)
     if total < 0:
         raise ValueError("total cannot be negative")
-    share = total // len(people)
-    return {person: share for person in people}
+    share, left_over = divmod(total, len(people))
+    return {
+        person: share + (1 if i < left_over else 0)
+        for i, person in enumerate(people)
+    }
 
 
 def split_items(items: Iterable[Item]) -> dict[str, int]:
`;

const head = `============================= test session starts ==============================
platform linux -- Python 3.14.0, pytest-9.2.0, pluggy-1.7.0
rootdir: /vercel/repo
configfile: pyproject.toml
collecting ... collected 1 item

`;

const redOutput = `${head}${testPath}::${testName} FAILED [100%]

=================================== FAILURES ===================================
_______________________ ${testName} ________________________
${testPath}:7: in ${testName}
    assert sum(shares.values()) == 10000
E   assert 9999 == 10000
E    +  where 9999 = sum(dict_values([3333, 3333, 3333]))
=========================== short test summary info ============================
FAILED ${testPath}::${testName} - assert 9999 == 10000
============================== 1 failed in 0.03s ===============================`;

const greenOutput = `${head}${testPath}::${testName} PASSED [100%]

============================== 1 passed in 0.01s ===============================`;

const steps = [
  "Opened a clean workshop and copied the repo in.",
  "Installed the project and pytest.",
  "Ran the repo's own tests. 6 passed.",
  "Read the files that look closest to your wish.",
  "Wrote a new test that should show the bug.",
];

const events = steps.map((message, i) => ({ id: i + 1, step: `step-${i + 1}`, message, at: at(3 + i * 9) }));

const gift: RunView = {
  slug: "sample-gift",
  repo: "h4ck3rx99-stack/demo-bill-splitter",
  commitSha: "0000000000000000000000000000000000000000",
  wish: "When I split a bill, everyone's shares should always add up to exactly the total.",
  status: "gift",
  isRecorded: false,
  isPublic: false,
  createdAt: at(0),
  finishedAt: at(74),
  events,
  result: {
    redOutput,
    greenOutput,
    testName,
    testPath,
    testCode,
    diff,
    patch: diff,
    explanation:
      "Each share was rounded down, so a bill that doesn't divide evenly lost a paisa or two. The leftover paise now go to the first people on the list, one each, until the shares match the total.",
    checks: RULES.map((rule) => ({ rule, passed: true })),
    baseline: { before: 6, after: 6 },
    coalReasons: [],
    tried: [],
    lastOutput: null,
    seconds: 74,
  },
};

const coal: RunView = {
  ...gift,
  slug: "sample-coal",
  repo: "h4ck3rx99-stack/demo-recipe-box",
  wish: "It feels slow sometimes.",
  status: "coal",
  isRecorded: true,
  finishedAt: at(96),
  result: {
    ...gift.result!,
    redOutput: null,
    greenOutput: null,
    testName: null,
    testPath: null,
    testCode: null,
    diff: null,
    patch: null,
    explanation: null,
    checks: RULES.map((rule) => ({ rule, passed: false })),
    baseline: null,
    coalReasons: ["I couldn't make the bug happen, so I can't claim I fixed it."],
    tried: [
      "Ran the repo's own tests. 6 passed.",
      "Wrote a test that searches 2,000 recipes and expects an answer within a second. It passed, so it showed no bug.",
      "Wrote a second test with a longer ingredient list. That passed too.",
    ],
    lastOutput: `${head}tests/test_santa_search_speed.py::test_search_is_quick PASSED [100%]

============================== 1 passed in 0.21s ===============================`,
    seconds: 96,
  },
};

const running: RunView = { ...gift, slug: "sample-running", status: "running", finishedAt: null, result: null };

export const sampleRuns = { gift, coal, running };

export const sampleWall: Wall = {
  counts: { runs: 3, gifts: 2, coal: 1 },
  shared: [{ slug: gift.slug, repo: gift.repo, wish: gift.wish }],
};
