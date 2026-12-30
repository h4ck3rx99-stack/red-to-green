// Step 2. Open the workshop: a throwaway machine where strangers' code can run.
// Nothing secret ever goes in, and it is always stopped by the caller.

import { Sandbox } from "@vercel/sandbox";
import { clean } from "./text";
import { Coal, OUT_OF_TIME } from "./types";
import type { Wish } from "./wish";

export const REPO = "/vercel/repo";
export const KIT = "/vercel/santa";
export const PYTHON = "/vercel/venv/bin/python";
const MAX_REPO_MB = 50;

export type Ran = { code: number; output: string; timedOut: boolean };

/** One clock for the whole run. Every step gets its own cap or what is left, whichever is less. */
export class Clock {
  private readonly end: number;
  constructor(budgetMs: number) {
    this.end = Date.now() + budgetMs;
  }
  left(capMs: number): number {
    const left = Math.min(capMs, this.end - Date.now());
    if (left < 2000) throw new Coal(OUT_OF_TIME);
    return left;
  }
}

export class Workshop {
  private constructor(private readonly box: Sandbox, private readonly clock: Clock) {}

  static async open(clock: Clock): Promise<Workshop> {
    const box = await Sandbox.create({
      image: "vercel/sandbox/python:3.14",
      persistent: false,
      resources: { vcpus: 2 },
      // A second safety net: the machine dies by itself even if our own server crashes.
      timeout: clock.left(240_000) + 30_000,
      signal: AbortSignal.timeout(clock.left(45_000)),
    });
    return new Workshop(box, clock);
  }

  /**
   * Run a program with a time cap. Arguments are passed as a list, never joined into a shell string.
   * Output goes to a file first, so a noisy test can't flood our server.
   */
  async run(cmd: string, args: string[], opts: { capMs: number; cwd?: string; env?: Record<string, string> }): Promise<Ran> {
    const ms = this.clock.left(opts.capMs);
    const script =
      'limit=$1; shift; out=$(mktemp); timeout -k 2 "$limit" "$@" >"$out" 2>&1; code=$?; ' +
      'if [ "$(wc -c <"$out")" -gt 24000 ]; then head -c 8000 "$out"; printf "\\n[... shortened ...]\\n"; tail -c 16000 "$out"; else cat "$out"; fi; exit $code';
    const done = await this.box.runCommand({
      cmd: "bash",
      args: ["-c", script, "santa", String(Math.ceil(ms / 1000)), cmd, ...args],
      cwd: opts.cwd ?? REPO,
      env: opts.env,
      timeoutMs: ms + 8000,
      signal: AbortSignal.timeout(ms + 15_000),
    });
    const timedOut = done.exitCode === 124 || done.exitCode === 137;
    return { code: done.exitCode, output: clean(await done.output("both"), 24_000), timedOut };
  }

  async write(path: string, content: string): Promise<void> {
    await this.box.writeFiles([{ path, content }], { signal: AbortSignal.timeout(this.clock.left(15_000)) });
  }

  async read(path: string): Promise<string | null> {
    const data = await this.box.readFileToBuffer({ path }, { signal: AbortSignal.timeout(this.clock.left(15_000)) });
    return data ? data.toString("utf8") : null;
  }

  /** Cut the network. After installing, strangers' code has no reason to call anyone. */
  async goOffline(): Promise<void> {
    await this.box.update({ networkPolicy: "deny-all" }, { signal: AbortSignal.timeout(this.clock.left(15_000)) });
  }

  async stop(): Promise<void> {
    try {
      await this.box.stop({ signal: AbortSignal.timeout(20_000) });
    } catch {
      await this.box.stop({ signal: AbortSignal.timeout(20_000) });
    }
  }
}

/** Shallow clone, check the size, and return the exact commit we worked on. */
export async function cloneRepo(shop: Workshop, wish: Wish): Promise<string> {
  await shop.run("mkdir", ["-p", KIT], { capMs: 10_000, cwd: "/vercel" });
  const clone = await shop.run(
    "git",
    ["clone", "--quiet", "--depth", "1", "--single-branch", "--no-tags", "--", `${wish.url}.git`, REPO],
    { capMs: 40_000, cwd: "/vercel", env: { GIT_TERMINAL_PROMPT: "0" } },
  );
  if (clone.timedOut) throw new Coal("That repo is too big for my workshop.");
  if (clone.code !== 0) throw new Coal("I couldn't open that repo. It has to exist and be public.", clone.output);

  const size = await shop.run("du", ["-sm", REPO], { capMs: 10_000 });
  if (Number.parseInt(size.output, 10) > MAX_REPO_MB) throw new Coal(`That repo is over ${MAX_REPO_MB} MB, too big for my workshop.`);

  const python = await shop.run("git", ["ls-files", "--", "*.py"], { capMs: 10_000 });
  if (!python.output) throw new Coal("I only know Python, and I found none in that repo.");

  return (await shop.run("git", ["rev-parse", "HEAD"], { capMs: 10_000 })).output;
}
