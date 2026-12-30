// What we have spent on OpenAI, and the hard stop.
import { locked, pool } from "./db";
import type { Ledger } from "./santa/model";
import { Coal } from "./santa/types";

export function totalBudget(): number {
  const value = Number(process.env.TOTAL_BUDGET_USD || 3);
  // A typo must never mean "no limit".
  return Number.isFinite(value) && value >= 0 ? value : 0;
}

const SPENT = "select coalesce(sum(cost_usd), 0)::float8 as spent from model_calls";

export async function spentUsd(): Promise<number> {
  return (await pool().query<{ spent: number }>(SPENT)).rows[0]!.spent;
}

export function ledgerFor(runId: string): Ledger {
  return {
    reserve: ({ step, model, worstCase }) =>
      locked(async (db) => {
        const { spent } = (await db.query<{ spent: number }>(SPENT)).rows[0]!;
        if (spent + worstCase > totalBudget()) throw new Coal("Santa's budget for today is used up, so I stopped.");
        const row = await db.query<{ id: string }>(
          "insert into model_calls (run_id, step, model, cost_usd) values ($1, $2, $3, $4) returning id",
          [runId, step, model, worstCase],
        );
        return Number(row.rows[0]!.id);
      }),
    settle: async (id, usage, cost) => {
      await pool().query(
        `update model_calls set input_tokens = $2, cached_tokens = $3, output_tokens = $4, reasoning_tokens = $5,
         cost_usd = $6, is_estimate = false where id = $1`,
        [id, usage.input, usage.cached, usage.output, usage.reasoning, cost],
      );
    },
  };
}
