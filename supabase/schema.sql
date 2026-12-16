-- Run this once in Supabase: SQL Editor > New query > paste > Run

create table if not exists rules (
  id int primary key default 1,
  config jsonb not null,
  updated_at timestamptz default now()
);

create table if not exists news_items (
  id text primary key,
  source text,
  symbols text[],
  headline text,
  summary text,
  url text,
  published_at timestamptz,
  first_seen_at timestamptz default now(),
  decision jsonb
);

create table if not exists trades (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  status text not null,              -- pending | open | closing | closed | cancelled
  qty numeric,
  est_price numeric,
  entry_order_id text,
  entry_price numeric,
  entry_at timestamptz,
  entry_trade_day date,
  exit_order_id text,
  exit_price numeric,
  exit_at timestamptz,
  exit_reason text,
  reason text,
  news_id text,
  news_url text,
  news_headline text,
  news_source text,
  source_key text,
  event_type text,
  conviction numeric,
  trust_at_entry numeric,
  pnl numeric,
  return_pct numeric,
  created_at timestamptz default now()
);

create table if not exists source_trust (
  source_key text primary key,
  weight numeric not null default 1,
  trades int not null default 0,
  wins int not null default 0,
  total_return_pct numeric not null default 0,
  updated_at timestamptz default now()
);

create table if not exists runs (
  id bigserial primary key,
  phase text,
  started_at timestamptz default now(),
  finished_at timestamptz,
  llm_input_tokens int default 0,
  llm_output_tokens int default 0,
  llm_cost_usd numeric default 0,
  summary jsonb,
  error text
);

create table if not exists emails (
  id text primary key,
  from_addr text,
  subject text,
  body text,
  received_at timestamptz,
  authorized boolean,
  kind text,
  action text,
  applied_patch jsonb,
  processed_at timestamptz default now()
);

create table if not exists reports (
  id bigserial primary key,
  report_day date unique,
  sent_at timestamptz default now(),
  subject text,
  body text
);
