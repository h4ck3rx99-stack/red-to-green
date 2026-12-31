// What the browser is allowed to see. Safe to import from client components.
import type { Check } from "./santa/types";

export type RunStatus = "queued" | "running" | "gift" | "coal";

export type RunView = {
  slug: string;
  /** "owner/name" */
  repo: string;
  commitSha: string | null;
  wish: string;
  status: RunStatus;
  isRecorded: boolean;
  isPublic: boolean;
  createdAt: string;
  finishedAt: string | null;
  events: { id: number; step: string; message: string; at: string }[];
  /** null until the run has finished. */
  result: null | {
    /** Terminal output of the new test before and after the fix. Plain text. */
    redOutput: string | null;
    greenOutput: string | null;
    /** Name of the test that went red then green, e.g. "test_split_keeps_every_paisa". */
    testName: string | null;
    testPath: string | null;
    testCode: string | null;
    /** The fix only, as a unified diff. */
    diff: string | null;
    /** The fix plus the new test, for `git apply`. */
    patch: string | null;
    explanation: string | null;
    checks: Check[];
    /** Behaviour the wish didn't mention, looked at with and without the fix. Older runs have none. */
    nearby?: { about: string; same: boolean }[];
    /** How many existing tests passed before the fix, and still pass after it. */
    baseline: { before: number; after: number } | null;
    coalReasons: string[];
    tried: string[];
    lastOutput: string | null;
    seconds: number | null;
  };
};

export type Wall = {
  counts: { runs: number; gifts: number; coal: number };
  shared: { slug: string; repo: string; wish: string }[];
};

/** Why a live run can't start right now, plus recorded gifts to open instead. */
export type StartResponse =
  | { ok: true; slug: string }
  | { ok: false; message: string; recorded: { slug: string; repo: string; wish: string; status: RunStatus }[] };
