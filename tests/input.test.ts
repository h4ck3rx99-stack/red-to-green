import assert from "node:assert/strict";
import { test } from "node:test";
import { rejectEdits, replaceOnce } from "../lib/santa/fix";
import { isSafePath } from "../lib/santa/paths";
import { costUsd, worstCaseUsd } from "../lib/santa/prices";
import { chooseTestPath } from "../lib/santa/redtest";
import { clean } from "../lib/santa/text";
import { checkWish } from "../lib/santa/wish";

const WISH = "shares should add up";

test("good links are rebuilt from their parts", () => {
  for (const url of ["https://github.com/a-b/c.d_e", "https://github.com/a-b/c.d_e/", " https://github.com/a-b/c.d_e.git "]) {
    assert.deepEqual(checkWish(url, ` ${WISH} `), { owner: "a-b", repo: "c.d_e", url: "https://github.com/a-b/c.d_e", wish: WISH });
  }
});

test("bad links are refused", () => {
  const bad = [
    "", "github.com/a/b", "http://github.com/a/b", "https://github.com/a", "https://github.com/a/b/tree/main", "https://github.com/a/..",
    "https://github.com/a/b?x=1", "https://github.com/a/b#x", "https://user:pw@github.com/a/b", "https://github.com.evil.com/a/b",
    "https://github.com/-a/b", "https://github.com/a/b;rm -rf", "https://github.com/a/$(id)", "https://github.com/a/b\nc", "https://gitlab.com/a/b", null, 5, {},
  ];
  for (const url of bad) assert.ok("error" in checkWish(url, WISH), String(url));
});

test("wishes have limits", () => {
  const url = "https://github.com/a/b";
  assert.ok("error" in checkWish(url, "    "));
  assert.ok("error" in checkWish(url, "x".repeat(501)));
  assert.ok("wish" in checkWish(url, "x".repeat(500)));
  assert.deepEqual((checkWish(url, "one\u0000two three") as { wish: string }).wish, "one two three");
});

test("edits can't leave the source", () => {
  const edit = (path: string) => [{ path, find: "a", replace: "b" }];
  assert.equal(rejectEdits(edit("app/money.py")), null);
  for (const path of ["/etc/x.py", "../x.py", "a/../../x.py", "a//b.py", "./a.py", "a\\b.py", "C:/x.py", ".git/hooks/x.py", "a\u0000.py", "", "README.md", "tests/a.py", "conftest.py", "setup.py"]) {
    assert.notEqual(rejectEdits(edit(path)), null, path);
  }
  assert.notEqual(rejectEdits([]), null);
  assert.notEqual(rejectEdits([{ path: "a.py", find: "", replace: "b" }]), null);
  assert.notEqual(rejectEdits(["a", "b", "c", "d"].flatMap((f) => edit(`${f}.py`))), null);
  assert.equal(isSafePath("src/pkg/a.py"), true);
});

test("a replacement must match exactly once", () => {
  assert.equal(replaceOnce("a b c", "b", "$&x"), "a $&x c");
  assert.equal(replaceOnce("a b b", "b", "x"), null);
  assert.equal(replaceOnce("a", "z", "x"), null);
  assert.equal(replaceOnce("a\r\nb\r\nc", "a\nb", "x\ny"), "x\r\ny\r\nc");
});

test("the new test never overwrites a file", () => {
  assert.equal(chooseTestPath(["tests/test_a.py"]), "tests/test_red_to_green.py");
  assert.equal(chooseTestPath(["test_a.py"]), "test_red_to_green.py");
  assert.equal(chooseTestPath(["test_red_to_green.py"]), "test_red_to_green_2.py");
});

test("output is plain, short text", () => {
  assert.equal(clean("\u001b[31mred\u001b[0m \u001b]0;title\u0007ok\u0000\r\nnext"), "red ok\nnext");
  assert.ok(clean("x".repeat(50_000)).length < 6100);
  assert.equal(clean("\ud800 a").isWellFormed(), true);
});

test("costs follow the official prices, and unknown models are refused", () => {
  const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
  near(costUsd("gpt-5.5", { input: 1_000_000, cached: 0, cacheWrite: 0, output: 1_000_000 }), 35);
  near(costUsd("gpt-5.5-2026-04-23", { input: 1_000_000, cached: 500_000, cacheWrite: 0, output: 0 }), 2.75);
  near(costUsd("gpt-6-luna", { input: 1_000_000, cached: 0, cacheWrite: 1_000_000, output: 0 }), 0.125);
  assert.ok(worstCaseUsd("gpt-5.5", 4000, 1000) > costUsd("gpt-5.5", { input: 1000, cached: 0, cacheWrite: 0, output: 1000 }));
  assert.throws(() => costUsd("mystery-model", { input: 1, cached: 0, cacheWrite: 0, output: 1 }), /no known price/);
  assert.throws(() => costUsd("gpt-5.5-pro", { input: 1, cached: 0, cacheWrite: 0, output: 1 }), /no known price/);
});
