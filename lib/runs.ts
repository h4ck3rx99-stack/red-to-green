// Starting, saving and reading runs. Server only: the browser gets RunView and nothing else.
import { createHash, randomBytes } from "node:crypto";
import recordedFile from "@/data/recorded.json";
import { spentUsd, ledgerFor, totalBudget } from "./budget";
import { locked, pool } from "./db";
import { failures, passedIds } from "./santa/gate";
import { openAiAsk, type Ask } from "./santa/model";
import { runSanta } from "./santa/run";
import type { RunResult } from "./santa/types";
import type { Wish } from "./santa/wish";
import type { RunView, StartResponse, Wall } from "./view";

const PER_IP_PER_DAY = 3;
const AT_ONCE = 2;

/** Real runs, exported from the database, so "Open a gift" works even if every service is down. */
const recorded = recordedFile as unknown as RunView[];

type Row = {
  id: string; slug: string; repo: string; commit_sha: string | null; wish: string; status: RunView["status"];
  evidence: Omit<RunResult, "reasons" | "diff" | "explanation"> | null; diff: string | null; explanation: string | null;
  coal_reasons: string[] | null; is_recorded: boolean; is_public: boolean; created_at: Date; finished_at: Date | null;
};

export const hashIp = (ip: string) => createHash("sha256").update(`${process.env.IP_HASH_SALT ?? ""}:${ip}`).digest("hex");
const newSlug = () => randomBytes(18).toString("base64url"); // 144 random bits

const pick = ({ slug, repo, wish, status }: RunView) => ({ slug, repo, wish, status });

function refuse(message: string): StartResponse {
  return { ok: false, message, recorded: recorded.map(pick) };
}

/** Check every limit and claim a place, all under one database lock. */
export async function claimRun(wish: Wish, ip: string): Promise<{ response: StartResponse; id?: string }> {
  try {
    if (!process.env.IP_HASH_SALT) throw new Error("IP_HASH_SALT is not set.");
    const ipHash = hashIp(ip);
    const daily = Number(process.env.DAILY_RUN_LIMIT || 60);
    return await locked(async (db) => {
      await closeAbandoned(db);
      const { rows } = await db.query<{ mine: number; today: number; active: number }>(
        `select count(*) filter (where ip_hash = $1)::int as mine, count(*)::int as today,
         count(*) filter (where status in ('queued', 'running'))::int as active
         from runs where not is_recorded and created_at > now() - interval '24 hours'`,
        [ipHash],
      );
      const { mine, today, active } = rows[0]!;
      if ((await spentUsd()) >= totalBudget() || !(today < daily)) {
        return { response: refuse("Santa has used up today's workshop time. These gifts were recorded earlier, and they're real.") };
      }
      if (mine >= PER_IP_PER_DAY) return { response: refuse(`That's ${PER_IP_PER_DAY} wishes from you today, which is the limit. Come back tomorrow, or open one of these.`) };
      if (active >= AT_ONCE) return { response: refuse("The workshop is full right now. Try again in a few minutes, or open one of these.") };
      const slug = newSlug();
      const row = await db.query<{ id: string }>(
        "insert into runs (slug, repo, wish, ip_hash) values ($1, $2, $3, $4) returning id",
        [slug, `${wish.owner}/${wish.repo}`, wish.wish, ipHash],
      );
      return { response: { ok: true, slug }, id: row.rows[0]!.id };
    });
  } catch (error) {
    console.error("Could not start a run:", error instanceof Error ? error.message : "unknown error");
    return { response: refuse("The workshop is closed for a moment. Here are some gifts from earlier.") };
  }
}

/** If a server died mid-run, say so honestly instead of leaving a page waiting forever. */
async function closeAbandoned(db: { query(sql: string): Promise<unknown> }) {
  await db.query(
    `update runs set status = 'coal', finished_at = now(), coal_reasons = '["I ran out of time."]'
     where status in ('queued', 'running') and created_at < now() - interval '6 minutes'`,
  );
}

/** For the command line: a run that isn't tied to a visitor. */
export async function createRecordedRun(wish: Wish): Promise<{ id: string; slug: string }> {
  const slug = newSlug();
  const row = await pool().query<{ id: string }>(
    "insert into runs (slug, repo, wish, is_recorded) values ($1, $2, $3, true) returning id",
    [slug, `${wish.owner}/${wish.repo}`, wish.wish],
  );
  return { id: row.rows[0]!.id, slug };
}

export async function executeRun(id: string, wish: Wish, onStep?: (step: string, message: string) => void, ask: Ask = openAiAsk(ledgerFor(id))): Promise<RunResult> {
  const db = pool();
  await db.query("update runs set status = 'running' where id = $1", [id]);
  const result = await runSanta(wish, {
    ask,
    emit: async (step, message) => {
      onStep?.(step, message);
      // Losing one progress line must not ruin a run.
      await db.query("insert into run_events (run_id, step, message) values ($1, $2, $3)", [id, step, message])
        .catch(() => console.error("Could not save a progress line."));
    },
  });
  const { reasons, diff, explanation, ...evidence } = result;
  const save = () => db.query(
    `update runs set status = $2, commit_sha = $3, evidence = $4, diff = $5, explanation = $6, coal_reasons = $7, finished_at = now()
     where id = $1 and status = 'running'`,
    [id, result.result, result.commitSha, JSON.stringify(evidence), diff, explanation, JSON.stringify(reasons)],
  );
  await save().catch(save);
  return result;
}

function toView(row: Row, events: RunView["events"]): RunView {
  const e = row.evidence;
  const red = e?.evidence.red.at(-1);
  const finished = row.status === "gift" || row.status === "coal";
  const before = e?.evidence.baselineBefore ? passedIds(e.evidence.baselineBefore) : null;
  const after = e?.evidence.baselineAfter ? passedIds(e.evidence.baselineAfter) : null;
  return {
    slug: row.slug, repo: row.repo, commitSha: row.commit_sha, wish: row.wish, status: row.status,
    isRecorded: row.is_recorded, isPublic: row.is_public,
    createdAt: row.created_at.toISOString(), finishedAt: row.finished_at?.toISOString() ?? null, events,
    result: !finished ? null : {
      redOutput: red?.output ?? null,
      greenOutput: e?.evidence.green.at(-1)?.output ?? null,
      testName: (red && failures(red)[0]?.id.split("::").at(-1)) ?? null,
      testPath: e?.evidence.testPath ?? null, testCode: e?.testCode ?? null,
      diff: row.diff, patch: e?.patch ?? null, explanation: row.explanation, checks: e?.checks ?? [],
      baseline: before && after ? { before: before.size, after: [...before].filter((t) => after.has(t)).length } : null,
      coalReasons: row.coal_reasons ?? [], tried: e?.tried ?? [], lastOutput: e?.lastOutput ?? null,
      seconds: e?.timings.total ? Math.round(e.timings.total / 1000) : null,
    },
  };
}

export async function getRun(slug: string): Promise<RunView | null> {
  const saved = recorded.find((r) => r.slug === slug);
  if (saved) return saved;
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(slug)) return null;
  const db = pool();
  const { rows } = await db.query<Row>("select * from runs where slug = $1", [slug]);
  let row = rows[0];
  if (!row) return null;
  if (!row.finished_at && Date.now() - row.created_at.getTime() > 6 * 60_000) {
    await closeAbandoned(db);
    row = (await db.query<Row>("select * from runs where slug = $1", [slug])).rows[0]!;
  }
  const events = await db.query<{ id: string; step: string; message: string; created_at: Date }>(
    "select id, step, message, created_at from run_events where run_id = $1 order by id", [row.id],
  );
  return toView(row, events.rows.map((e) => ({ id: Number(e.id), step: e.step, message: e.message, at: e.created_at.toISOString() })));
}

export async function getFeaturedGift(): Promise<RunView | null> {
  return recorded.find((r) => r.status === "gift") ?? null;
}

export async function getWall(): Promise<Wall> {
  try {
    const [counts, shared] = await Promise.all([
      pool().query<Wall["counts"]>(
        `select count(*)::int as runs, count(*) filter (where status = 'gift')::int as gifts,
         count(*) filter (where status = 'coal')::int as coal from runs where status in ('gift', 'coal')`,
      ),
      pool().query<Wall["shared"][number]>(
        "select slug, repo, wish from runs where is_public and status = 'gift' order by finished_at desc limit 24",
      ),
    ]);
    return { counts: counts.rows[0]!, shared: shared.rows };
  } catch {
    console.error("Could not read the wall.");
    return { counts: { runs: 0, gifts: 0, coal: 0 }, shared: [] };
  }
}

/** Whoever has the private link decides if a gift goes on the wall. Recorded demos stay as they are. */
export async function setShared(slug: string, isPublic: boolean): Promise<boolean | null> {
  const { rows } = await pool().query<{ is_public: boolean }>(
    "update runs set is_public = $2 where slug = $1 and status = 'gift' and not is_recorded returning is_public", [slug, isPublic],
  );
  return rows[0]?.is_public ?? null;
}
