// Shapes shared by every step of the loop.

export type TestResult = {
  id: string;
  outcome: "passed" | "failed" | "skipped" | "error";
  /** Where it ended: collecting the file, a fixture, or the test body ("call"). */
  phase: "collect" | "setup" | "call" | "teardown";
  /** The exception class and its parents, e.g. ["KeyError", "LookupError"]. */
  errorTypes?: string[];
  /** The last file of the repo the error passed through. */
  errorFile?: string | null;
};

export type TestRun = {
  tests: TestResult[];
  timedOut: boolean;
  /** Cleaned and shortened terminal output. */
  output: string;
};

/** What a check answered. "ok" is false when the check itself was broken. */
export type Observation = {
  ok: boolean;
  /** The answer, or "raises SomeError". */
  text: string;
  /** The error's class and its parents, if it raised one. */
  errorTypes?: string[];
};

/** One look at behaviour the wish doesn't mention, on the original code and on the fixed code. */
export type NearbyCheck = { about: string; code: string; before: Observation[]; after: Observation[] };

/** Everything the gate looks at. Collected by our code, never by the model. */
export type Evidence = {
  testPath: string | null;
  red: TestRun[];
  green: TestRun[];
  testHashBefore: string | null;
  testHashAfter: string | null;
  changedFiles: string[];
  changedLines: number;
  baselineBefore: TestRun | null;
  baselineAfter: TestRun | null;
  nearby: NearbyCheck[];
};

export type Check = { rule: string; passed: boolean };
export type Verdict = { result: "gift" | "coal"; reasons: string[]; checks: Check[] };

export type RunResult = Verdict & {
  repo: string;
  wish: string;
  commitSha: string | null;
  evidence: Evidence;
  testCode: string | null;
  /** The fix only. */
  diff: string | null;
  /** The fix plus the new test, ready for `git apply`. */
  patch: string | null;
  explanation: string | null;
  /** What Santa tried, in plain English. */
  tried: string[];
  lastOutput: string | null;
  timings: Record<string, number>;
};

export type Emit = (step: string, message: string) => void | Promise<void>;

/** An expected, honest ending. The message is shown to the visitor. */
export class Coal extends Error {
  constructor(message: string, readonly output: string | null = null) {
    super(message);
  }
}

export const OUT_OF_TIME = "I ran out of time.";
