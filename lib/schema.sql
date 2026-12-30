-- Safe to run again: it only creates what is missing.
create table if not exists runs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  repo text not null,
  commit_sha text,
  wish text not null,
  status text not null default 'queued' check (status in ('queued', 'running', 'gift', 'coal')),
  evidence jsonb,
  diff text,
  explanation text,
  coal_reasons jsonb,
  is_recorded boolean not null default false,
  is_public boolean not null default false,
  ip_hash text,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists runs_created_at on runs (created_at);

create table if not exists run_events (
  id bigint generated always as identity primary key,
  run_id uuid not null references runs (id) on delete cascade,
  step text not null,
  message text not null,
  created_at timestamptz not null default now()
);
create index if not exists run_events_run on run_events (run_id, id);

-- One row per OpenAI call. cost_usd holds the worst case until the real usage arrives.
create table if not exists model_calls (
  id bigint generated always as identity primary key,
  run_id uuid references runs (id) on delete set null,
  step text not null,
  model text not null,
  input_tokens integer,
  cached_tokens integer,
  output_tokens integer,
  reasoning_tokens integer,
  cost_usd numeric(12, 6) not null,
  is_estimate boolean not null default true,
  created_at timestamptz not null default now()
);

-- No policies on purpose: the public Supabase API can read nothing. Only our server connects.
alter table runs enable row level security;
alter table run_events enable row level security;
alter table model_calls enable row level security;
