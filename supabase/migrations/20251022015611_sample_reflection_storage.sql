-- sample_reflection_storage.sql
-- BeAligned Sample Reflection Infrastructure
-- Supports variable phase flow, adaptive randomization, and token/cost telemetry

-- 1ã Main session metadata
create table if not exists sample_reflections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  title text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  current_phase int check (current_phase between 1 and 7),
  active boolean not null default true,
  summary jsonb,
  phase_path text[],
  tags text[],
  engine_version text
);

create index if not exists idx_sample_reflections_user on sample_reflections(user_id);
create index if not exists idx_sample_reflections_active on sample_reflections(active);

-- 2ã Phase metadata
create table if not exists sample_reflection_phases (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references sample_reflections(id) on delete cascade,
  phase_number int not null check (phase_number between 1 and 7),
  phase_name text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  turn_count int default 0,
  entry_reason text,
  exit_reason text,
  phase_summary text,
  random_path_id text
);

create index if not exists idx_sample_reflection_phases_ref_phase
  on sample_reflection_phases(reflection_id, phase_number);

-- 3ã Conversation turns (core event log)
create type turn_role as enum ('user','assistant');
create type turn_source as enum ('openai','db_snippet','hybrid','system');

create table if not exists sample_reflection_turns (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references sample_reflections(id) on delete cascade,
  phase_number int not null check (phase_number between 1 and 7),
  turn_index int not null,
  role turn_role not null,
  content text not null,
  created_at timestamptz not null default now(),
  source turn_source,
  snippet_tags text[],
  guidance_bullets jsonb,
  nudge_level int default 0,
  readiness_score numeric(4,3),
  advance_decision boolean,
  advance_reason text,
  randomization_seed int,
  model text,
  temperature numeric(3,2),
  max_tokens int,
  prompt_tokens_est int,
  completion_tokens_est int,
  total_tokens_est int,
  latency_ms int,
  input_cost_est_usd numeric(10,6),
  output_cost_est_usd numeric(10,6),
  total_cost_est_usd numeric(10,6),
  creative_set_id uuid,
  message_build_id uuid
);

create index if not exists idx_sample_turns_ref_phase_index
  on sample_reflection_turns(reflection_id, phase_number, turn_index);
create index if not exists idx_sample_turns_role on sample_reflection_turns(role);
create index if not exists idx_sample_turns_created on sample_reflection_turns(created_at);

-- 4ã Optional branching (nonlinear revisits)
create table if not exists sample_reflection_branches (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references sample_reflections(id) on delete cascade,
  from_phase int not null check (from_phase between 1 and 7),
  to_phase int not null check (to_phase between 1 and 7),
  reason text,
  created_at timestamptz not null default now()
);

create index if not exists idx_sample_branches_ref on sample_reflection_branches(reflection_id);

-- 5ã Phase 6 creative ideation
create table if not exists sample_reflection_creative_sets (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references sample_reflections(id) on delete cascade,
  phase_number int not null default 6 check (phase_number = 6),
  created_at timestamptz not null default now(),
  user_idea_input text,
  system_options jsonb,
  selected_option text,
  creative_score numeric(5,2)
);

create index if not exists idx_sample_creatives_ref on sample_reflection_creative_sets(reflection_id);

-- 6ã Phase 7 message co-authoring
create table if not exists sample_reflection_message_builds (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references sample_reflections(id) on delete cascade,
  phase_number int not null default 7 check (phase_number = 7),
  created_at timestamptz not null default now(),
  draft_stage int not null default 0,
  user_fragment text,
  assistant_fragment text,
  combined_draft text,
  template_used text,
  final_sentiment text,
  is_final boolean default false
);

create index if not exists idx_sample_msgbuilds_ref on sample_reflection_message_builds(reflection_id);

-- 7ã Optional: Aggregate cost metrics view
create or replace view sample_reflection_costs as
select
  r.id as reflection_id,
  min(r.created_at) as started_at,
  max(r.completed_at) as completed_at,
  count(*) filter (where t.role='assistant') as assistant_turns,
  sum(t.total_tokens_est) as tokens_total_est,
  sum(t.input_cost_est_usd) as input_cost_est_usd,
  sum(t.output_cost_est_usd) as output_cost_est_usd,
  sum(t.total_cost_est_usd) as total_cost_est_usd,
  avg(t.temperature) as avg_temperature
from sample_reflections r
left join sample_reflection_turns t on t.reflection_id = r.id
group by r.id;
