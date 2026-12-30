// Creates the tables. Run with: npm run db:setup
import { readFileSync } from "node:fs";
import { pool } from "../lib/db";

await pool().query(readFileSync(new URL("../lib/schema.sql", import.meta.url), "utf8"));
const { rows } = await pool().query(
  "select tablename, rowsecurity from pg_tables where schemaname = 'public' and tablename in ('runs', 'run_events', 'model_calls') order by 1",
);
console.table(rows);
await pool().end();
