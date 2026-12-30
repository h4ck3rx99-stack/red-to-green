// Step 6. Write the red test: one new file that shows the bug.

import type { Ask } from "./model";
import { Coal } from "./types";
import type { Workshop } from "./workshop";
import { REPO } from "./workshop";

export type RedTest = { can_prove: boolean; why: string; test_code: string };

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["can_prove", "why", "test_code"],
  properties: {
    can_prove: { type: "boolean", description: "False if the wish is too vague to test or the bug isn't in this code." },
    why: { type: "string", description: "One plain sentence for the repo owner." },
    test_code: { type: "string", description: "The whole test file, or an empty string if can_prove is false." },
  },
};

const TASK = (path: string) => `Write ONE new pytest file, saved as ${path}, that fails now because of the bug in the wish and will pass once it is fixed.
- One test function if possible, three at most, with clear names.
- Check the correct behaviour with plain asserts. Test through the project's public functions as its own tests do.
- Don't mock the code under test. No network, no sleeping, no timing checks, no current date, no randomness, no skips.
- Import only the project, pytest and the standard library.
- Some code may be left out. If the wish says exactly what goes wrong, write the test from the wish.
- If the wish names no concrete wrong behaviour, or the code shown clearly doesn't have it, set can_prove to false. Don't invent a different bug.`;

/** Put the test where the project keeps its tests, under a name that isn't taken. */
export function chooseTestPath(tree: string[]): string {
  const dir = ["tests", "test"].find((d) => tree.some((f) => f.startsWith(`${d}/`) && f.endsWith(".py")));
  const prefix = dir ? `${dir}/` : "";
  let path = `${prefix}test_red_to_green.py`;
  for (let n = 2; tree.includes(path); n++) path = `${prefix}test_red_to_green_${n}.py`;
  return path;
}

export async function writeRedTest(
  shop: Workshop,
  ask: Ask,
  context: string,
  path: string,
  timeoutMs: number,
  lastTry?: { code: string; output: string },
): Promise<RedTest> {
  const retry = lastTry
    ? `\n\nYour last test did not prove the bug. It must fail inside the test body, with an assert or an error raised by the project's code, and never from imports, names or fixtures. Fix the test, or set can_prove to false.\n<output>\n${lastTry.code}\n---\n${lastTry.output.slice(-3000)}\n</output>`
    : "";
  const answer = (await ask({
    step: lastTry ? "red-test-retry" : "red-test",
    context,
    task: TASK(path) + retry,
    schema: SCHEMA,
    maxOutputTokens: 4000,
    timeoutMs,
  })) as RedTest;
  if (answer.can_prove && (!answer.test_code.trim() || answer.test_code.length > 10_000)) {
    throw new Coal("I couldn't write a sensible test for that wish.");
  }
  if (answer.can_prove) await shop.write(`${REPO}/${path}`, answer.test_code);
  return answer;
}
