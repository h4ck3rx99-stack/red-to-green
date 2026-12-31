// Step 8. Write the fix. The model suggests small text replacements; our code checks and applies them.

import type { Ask } from "./model";
import { MAX_FILES, MAX_LINES } from "./gate";
import { isProtected, isSafePath } from "./paths";
import { KIT, REPO, type Workshop } from "./workshop";

export type Edit = { path: string; find: string; replace: string };
export type Fix = { edits: Edit[]; explanation: string };
export type Applied = { changedFiles: string[]; changedLines: number; diff: string };

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["edits", "explanation"],
  properties: {
    edits: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["path", "find", "replace"],
        properties: {
          path: { type: "string" },
          find: { type: "string", description: "Exact text that appears once in the file, with its indentation." },
          replace: { type: "string" },
        },
      },
    },
    explanation: { type: "string", description: "Two short, plain sentences: what was wrong, and what changed." },
  },
};

export async function proposeFix(
  ask: Ask,
  context: string,
  test: { path: string; code: string; output: string },
  timeoutMs: number,
  failed?: { diff: string; output: string; sideEffect?: boolean },
): Promise<Fix> {
  const why = failed?.sideEffect
    ? "An earlier fix made the test pass, but it also changed answers the wish didn't ask to change. It was removed, and the files are back to how they are shown above. Fix the bug again and keep those answers exactly as they were before."
    : "An earlier fix failed and was removed. The files are back to how they are shown above. Find the real cause.";
  const retry = failed
    ? `\n\n${why}\n<output>\n${failed.diff}\n---\n${failed.output.slice(-4000)}\n</output>`
    : "";
  return (await ask({
    step: failed ? "fix-retry" : "fix",
    strong: !!failed,
    context,
    task: `This new test, ${test.path}, fails because of the bug in the wish:
<output>
${test.code}
---
${test.output.slice(-3000)}
</output>
Fix the cause in the project's source with the smallest sensible change.
- The files show the code this test really runs. Copy "find" text exactly from them, and never guess at code that was left out.
- Edit existing .py source files only. Never edit tests, conftest.py, settings or dependency files.
- At most ${MAX_FILES} files and ${MAX_LINES} changed lines. Match the project's style.
- Before answering, think of other inputs that reach the lines you change. Whatever is right today must stay right.
- Fix the behaviour for every input, not only the test's values. Never detect or special-case the test.${retry}`,
    schema: SCHEMA,
    maxOutputTokens: 5000,
    timeoutMs,
  })) as Fix;
}

/** Why an edit list can't be used, or null if it is fine. Pure, so it is easy to test. */
export function rejectEdits(edits: Edit[]): string | null {
  if (edits.length === 0) return "No edits were suggested.";
  if (new Set(edits.map((e) => e.path)).size > MAX_FILES) return `More than ${MAX_FILES} files.`;
  for (const { path, find } of edits) {
    if (!isSafePath(path)) return "An edit used an unsafe path.";
    if (!path.endsWith(".py") || isProtected(path)) return `${path} is not a source file the fix may touch.`;
    if (!find) return "An edit had nothing to find.";
  }
  return null;
}

/** Replace text that must appear exactly once. Keeps Windows line endings if the file has them. */
export function replaceOnce(content: string, find: string, replace: string): string | null {
  const windows = content.includes("\r\n");
  const text = (s: string) => (windows ? s.replace(/\r?\n/g, "\r\n") : s);
  const parts = content.split(text(find));
  return parts.length === 2 ? parts.join(text(replace)) : null;
}

/** Undo everything except new files, so each attempt starts from the original commit. */
export async function resetSource(shop: Workshop): Promise<void> {
  await shop.run("git", ["checkout", "--quiet", "HEAD", "--", "."], { capMs: 10_000 });
}

export async function applyFix(shop: Workshop, edits: Edit[]): Promise<Applied | { error: string }> {
  const problem = rejectEdits(edits);
  if (problem) return { error: problem };

  for (const { path, find, replace } of edits) {
    // Only ordinary files that git tracks. Mode 120000 would be a symlink.
    const tracked = await shop.run("git", ["--literal-pathspecs", "ls-files", "-s", "--", path], { capMs: 10_000 });
    if (!/^100(644|755) /.test(tracked.output)) return { error: `${path} isn't an ordinary file in the repo.` };
    const before = await shop.read(`${REPO}/${path}`);
    const after = before === null ? null : replaceOnce(before, find, replace);
    if (after === null) return { error: `The text to replace must appear exactly once in ${path}.` };
    await shop.write(`${REPO}/${path}`, after);
  }

  // Ask git what really changed instead of trusting the suggestion.
  const stat = await shop.run("git", ["-c", "core.quotepath=off", "diff", "--numstat", "--no-renames", "HEAD"], { capMs: 10_000 });
  const rows = stat.output.split("\n").filter(Boolean).map((line) => line.split("\t"));
  return {
    changedFiles: rows.map((r) => r[2]!),
    changedLines: rows.reduce((sum, r) => sum + (Number(r[0]) || 0) + (Number(r[1]) || 0), 0),
    diff: await readDiff(shop),
  };
}

async function readDiff(shop: Workshop): Promise<string> {
  const file = `${KIT}/fix.patch`;
  await shop.run("git", ["diff", "--no-ext-diff", "--no-textconv", "--no-color", "--no-renames", `--output=${file}`, "HEAD"], { capMs: 10_000 });
  return (await shop.read(file)) ?? "";
}

/** The fix plus the new test, as one patch. */
export async function fullPatch(shop: Workshop, testPath: string): Promise<string> {
  await shop.run("git", ["add", "--intent-to-add", "--force", "--", testPath], { capMs: 10_000 });
  return readDiff(shop);
}
