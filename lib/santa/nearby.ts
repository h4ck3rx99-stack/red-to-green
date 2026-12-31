// Step 10. Look for side effects. The model sees the fix and writes small checks of behaviour that should NOT change.
// It never says what the answers should be. We run each check on the original code and on the fixed code, and compare.

import { randomUUID } from "node:crypto";
import type { Ask } from "./model";
import type { NearbyCheck, Observation } from "./types";
import { KIT, PYTHON, REPO, type Workshop } from "./workshop";

export type NewCheck = Pick<NearbyCheck, "about" | "code">;
const MAX_CHECKS = 5;

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["checks"],
  properties: {
    checks: {
      type: "array",
      minItems: 3,
      maxItems: MAX_CHECKS,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["about", "code"],
        properties: {
          about: { type: "string", description: "What it looks at, in under 12 plain words." },
          code: { type: "string", description: "A short Python script that sets a variable named result." },
        },
      },
    },
  },
};

export async function writeNearbyChecks(ask: Ask, context: string, diff: string, timeoutMs: number, unusable: NearbyCheck[] = []): Promise<NewCheck[]> {
  const retry = unusable.length
    ? `\n\nThese earlier checks were unusable, because they crashed by themselves or gave a different answer each time. Write new ones.\n<output>\n${unusable.map((c) => `${c.code}\n--> ${c.before.map((o) => o.text).join(" / ")}`).join("\n\n").slice(0, 4000)}\n</output>`
    : "";
  const answer = (await ask({
    step: unusable.length ? "nearby-retry" : "nearby",
    context,
    task: `Someone else wrote this fix for the bug in the wish. The files above show the code before it.
<output>
${diff.slice(0, 9000)}
</output>
Try to catch it breaking something. Write ${MAX_CHECKS} small checks of behaviour the wish does NOT ask to change. Each will run on the code before and after the fix, and any difference counts as damage.
- First compare the removed lines with the added ones. For which inputs would they now act differently, apart from the bug itself? Aim there, one idea per check.
- Look at what the new code assumes: about types, order, length, position, characters in other languages, empty or missing values, options that are switched on or off, and other callers of the changed lines.
- Each check is a short script that uses the project's public functions with real inputs and sets "result" to a plain value (text, number, list, dict). Put several related inputs in one check by making result a list.
- Leave out any input where the wish itself asks for a new answer.
- Don't assert, print or state what you expect. If an error is the interesting part, let the project's code raise it.
- Import only the project and the standard library. No files, network, time or randomness.${retry}`,
    schema: SCHEMA,
    maxOutputTokens: 3000,
    timeoutMs,
  })) as { checks: NewCheck[] };
  return answer.checks.slice(0, MAX_CHECKS).map(({ about, code }) => ({ about, code }));
}

// Each check runs in its own process, so one can't disturb another.
const RUNNER = `
import hashlib, json, os, re, subprocess, sys


def observe(code):
    space = {"__name__": "santa_check"}
    ok = True
    try:
        exec(compile(code, "<check>", "exec"), space)
        text = repr(space["result"])
    except BaseException as error:
        where = "<check>"
        step = error.__traceback__
        while step:
            where = step.tb_frame.f_code.co_filename
            step = step.tb_next
        # An error counts as an answer only when the project raised it, not when the check itself is broken.
        ok = where not in ("<check>", __file__) and not isinstance(error, (SyntaxError, ImportError, NameError))
        text = "raises " + type(error).__name__
    text = re.sub(r"0x[0-9a-fA-F]{6,}", "0x...", text)
    if len(text) > 1500:
        text = text[:1500] + "... " + hashlib.sha256(text.encode("utf-8", "replace")).hexdigest()[:12]
    return {"ok": ok, "text": text}


if len(sys.argv) == 4:
    with open(sys.argv[1], encoding="utf-8") as f:
        code = json.load(f)[int(sys.argv[2])]
    seen = observe(code)
    with open(sys.argv[3], "w", encoding="utf-8", errors="replace") as f:
        json.dump(seen, f)
    os._exit(0)

checks, out = sys.argv[1], sys.argv[2]
with open(checks, encoding="utf-8") as f:
    count = len(json.load(f))
rounds = []
# Twice, so an answer that changes by itself can't be mistaken for a side effect.
for again in range(2):
    parts = [f"{out}.{again}.{i}" for i in range(count)]
    jobs = [subprocess.Popen([sys.executable, __file__, checks, str(i), parts[i]], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for i in range(count)]
    seen = []
    for job, part in zip(jobs, parts):
        try:
            job.wait(timeout=10)
            with open(part, encoding="utf-8") as f:
                seen.append(json.load(f))
        except (subprocess.TimeoutExpired, OSError, ValueError):
            job.kill()
            seen.append({"ok": False, "text": "never finished"})
    rounds.append(seen)
with open(out, "w", encoding="utf-8") as f:
    json.dump(rounds, f)
`;

/** Run every check twice on the code as it is now. */
export async function observeTwice(shop: Workshop, checks: NewCheck[]): Promise<Observation[][]> {
  const id = randomUUID();
  const [list, out, runner] = [`${KIT}/${id}.checks.json`, `${KIT}/${id}.seen.json`, `${KIT}/observe.py`];
  await Promise.all([shop.write(list, JSON.stringify(checks.map((c) => c.code))), shop.write(runner, RUNNER)]);
  const env = { PYTHONPATH: `${REPO}:${REPO}/src`, PYTHONDONTWRITEBYTECODE: "1", PYTHONHASHSEED: "0", PYTHONUTF8: "1" };
  await shop.run(PYTHON, [runner, list, out], { capMs: 30_000, env });
  const rounds = JSON.parse((await shop.read(out)) ?? "[]") as Observation[][];
  return checks.map((_, i) => [0, 1].map((n) => rounds[n]?.[i] ?? { ok: false, text: "never finished" }));
}
