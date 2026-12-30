// Runs pytest in the sandbox and reads back facts, not terminal text.
// A tiny pytest plugin writes one JSON line per test, so we know exactly how each one ended.

import { randomUUID } from "node:crypto";
import { clean } from "./text";
import type { TestResult, TestRun } from "./types";
import { KIT, PYTHON, REPO, type Workshop } from "./workshop";

const PLUGIN = `
import json, os, sys
import pytest

REPO = os.path.realpath(${JSON.stringify(REPO)})
LOG = os.environ["SANTA_LOG"]
ONLY = os.environ.get("SANTA_ONLY")
TRACE = os.environ.get("SANTA_TRACE")
ran = set()


def write(**row):
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps(row) + "\\n")


def last_repo_file(excinfo):
    found = None
    for entry in excinfo.traceback:
        path = os.path.realpath(str(entry.path))
        if path.startswith(REPO + os.sep):
            found = os.path.relpath(path, REPO)
    return found


def pytest_collectreport(report):
    if report.failed:
        write(id=report.nodeid or "collection", outcome="error", phase="collect")


@pytest.hookimpl(trylast=True)
def pytest_collection_modifyitems(config, items):
    if ONLY:
        with open(ONLY, encoding="utf-8") as f:
            wanted = set(json.load(f))
        items[:] = [i for i in items if i.nodeid in wanted]


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_makereport(item, call):
    report = (yield).get_result()
    if report.passed and report.when != "call":
        return
    if report.skipped or hasattr(report, "wasxfail"):
        write(id=item.nodeid, outcome="skipped", phase=report.when)
        return
    row = {"id": item.nodeid, "phase": report.when, "outcome": report.outcome}
    if report.failed:
        row["outcome"] = "failed" if report.when == "call" else "error"
        if call.excinfo is not None:
            row["errorTypes"] = [c.__name__ for c in call.excinfo.type.__mro__ if c not in (object, BaseException, Exception)]
            row["errorFile"] = last_repo_file(call.excinfo)
    write(**row)


def note(code, offset):
    path = os.path.realpath(code.co_filename)
    if path.startswith(REPO + os.sep):
        ran.add((os.path.relpath(path, REPO), code.co_firstlineno))
    return sys.monitoring.DISABLE


@pytest.hookimpl(hookwrapper=True)
def pytest_runtest_call(item):
    """Note which of the repo's functions the test runs."""
    if not TRACE:
        yield
        return
    m = sys.monitoring
    m.use_tool_id(4, "santa")
    m.register_callback(4, m.events.PY_START, note)
    m.set_events(4, m.events.PY_START)
    try:
        yield
    finally:
        m.set_events(4, 0)
        m.free_tool_id(4)


def pytest_sessionfinish(session, exitstatus):
    if TRACE:
        with open(TRACE, "w", encoding="utf-8") as f:
            json.dump(sorted(ran), f)
    write(finished=True)
`;

export async function preparePytest(shop: Workshop): Promise<void> {
  await shop.write(`${KIT}/santa_report.py`, PLUGIN);
}

/** Later rows win only if they are worse, so a teardown error can't hide behind a pass. */
function readLog(log: string): { tests: TestResult[]; finished: boolean } {
  const byId = new Map<string, TestResult>();
  let finished = false;
  for (const line of log.split("\n").filter(Boolean)) {
    const row = JSON.parse(line) as TestResult & { finished?: boolean };
    if (row.finished) finished = true;
    else if (!byId.has(row.id) || row.outcome !== "passed") byId.set(row.id, row);
  }
  return { tests: [...byId.values()], finished };
}

export async function runPytest(
  shop: Workshop,
  opts: { capMs: number; file?: string; only?: string[]; traceTo?: string },
): Promise<TestRun> {
  const id = randomUUID();
  const log = `${KIT}/${id}.jsonl`;
  const env: Record<string, string> = {
    SANTA_LOG: log,
    PYTHONPATH: KIT,
    PYTHONDONTWRITEBYTECODE: "1",
    PYTHONHASHSEED: "0",
    CI: "1",
  };
  if (opts.traceTo) env.SANTA_TRACE = opts.traceTo;
  if (opts.only) {
    env.SANTA_ONLY = `${KIT}/${id}.only.json`;
    await shop.write(env.SANTA_ONLY, JSON.stringify(opts.only));
  }
  // "addopts=" drops the project's extra flags, which often need plugins or hide output.
  const args = ["-m", "pytest", "-p", "santa_report", "-p", "no:cacheprovider", "-o", "addopts=", "-v", "--tb=short", "--color=no"];
  if (opts.file) args.push("--", opts.file);
  const ran = await shop.run(PYTHON, args, { capMs: opts.capMs, env });
  const { tests, finished } = readLog((await shop.read(log)) ?? "");
  return { tests, timedOut: ran.timedOut || (!finished && tests.length > 0), output: clean(ran.output) };
}
