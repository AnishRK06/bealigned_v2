-- ===========================================
-- BeAligned Governance: Phase Flow + Deep Think
-- ===========================================

-- ENUMS
do $$
begin
  if not exists (select 1 from pg_type where typname = 'guide_phase_key') then
    create type guide_phase_key as enum (
      'phase_1_issue',
      'phase_2_feelings',
      'phase_3_why',
      'phase_4_coparent',
      'phase_5_child',
      'phase_6_options',
      'phase_7_message',
      'phase_deep_think'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'guide_snippet_kind') then
    create type guide_snippet_kind as enum (
      'opening',
      'followup',
      'bridge',
      'containment',
      'example',
      'guardrail'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'guide_source') then
    create type guide_source as enum ('author','llm','hybrid');
  end if;

  if not exists (select 1 from pg_type where typname = 'guide_status') then
    create type guide_status as enum ('draft','review','approved','archived');
  end if;
end$$;

-- 1) Global governance (Don'ts and Principles)
create table if not exists guide_global_principles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,                -- 'dont' | 'do' | 'tone' | 'safety'
  description text,
  examples jsonb,                        -- [{bad:"...", good:"..."}]
  weight smallint default 1,
  status guide_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_guide_global_principles_cat
  on guide_global_principles(category);

-- 2) Versioned phase sets
create table if not exists guide_phase_sets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  is_active boolean not null default false,
  created_by text,
  created_at timestamptz not null default now(),
  activated_at timestamptz
);

-- 3) Phase definitions within a set
create table if not exists guide_phase_defs (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key not null,
  phase_label text not null,
  purpose text not null,
  welcome_prompt text,
  min_turns smallint default 1,
  hard_max_turns smallint,
  status guide_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (set_id, phase)
);

create index if not exists idx_guide_phase_defs_set_phase
  on guide_phase_defs(set_id, phase);

-- 4) Tiered phase snippets
create table if not exists guide_phase_snippets (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key not null,
  kind guide_snippet_kind not null,
  tier smallint default 0,
  content text not null,
  tags text[],
  diversity_group text,
  status guide_status not null default 'approved',
  source guide_source not null default 'author',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_guide_phase_snippets_lookup
  on guide_phase_snippets(set_id, phase, kind, tier);

create index if not exists idx_guide_phase_snippets_tags
  on guide_phase_snippets using gin(tags);

-- 5) Readiness and progression signals
create table if not exists guide_phase_signals (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key not null,
  keywords text[],
  regexes text[],
  semantic_hints jsonb,       -- optional embeddings or notes
  examples jsonb,             -- sample utterances with labels
  readiness_boost numeric(4,3) default 0.0,
  block_tags text[],
  advance_if_any boolean default false,
  status guide_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_guide_phase_signals_set_phase
  on guide_phase_signals(set_id, phase);

-- 6) Thresholds and rules
create table if not exists guide_phase_thresholds (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key not null,
  readiness_min numeric(4,3) not null default 0.70,
  require_signal boolean default true,
  soft_advance jsonb,                     -- {"turns>=":2,"signals":["named_issue"],"reason":"sufficient_signal"}
  force_contain_first_turn boolean default true,
  hard_block_tags text[],
  deepthink_trigger jsonb default '{"enabled":false}'::jsonb,  -- {"enabled":true,"criteria":{"similarity":0.85,"flat_tone":true,"user_stuck_keywords":["i dont know"]},"reason":"low_creativity"}
  status guide_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (set_id, phase)
);

create index if not exists idx_guide_phase_thresholds_set_phase
  on guide_phase_thresholds(set_id, phase);

-- 7) Phase overlays for Don'ts and examples
create table if not exists guide_phase_overlays (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key not null,
  donts text[],
  dos text[],
  example_pairs jsonb,        -- [{bad:"...", good:"..."}]
  status guide_status not null default 'approved',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (set_id, phase)
);

-- 8) Refinement log
create table if not exists guide_refinement_log (
  id uuid primary key default gen_random_uuid(),
  set_id uuid references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key,
  change_summary text not null,
  diff jsonb,
  author text,
  created_at timestamptz not null default now()
);

create index if not exists idx_guide_refinement_log_set_phase
  on guide_refinement_log(set_id, phase);

-- 9) Runtime evaluation events (telemetry)
-- Note: links to sample_reflections if you deployed that earlier
create table if not exists guide_eval_events (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid,
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  phase guide_phase_key not null,
  turn_index int not null,
  signals_matched text[],
  readiness_before numeric(4,3),
  readiness_after numeric(4,3),
  decision text,                -- 'stay' | 'advance'
  reason text,                  -- e.g., 'threshold_met' | 'guardrail_block'
  used_snippet_ids uuid[],
  deepthink_invoked boolean default false,
  deepthink_invocation_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists idx_guide_eval_events_set_phase
  on guide_eval_events(set_id, phase, turn_index);

-- 10) Deep Think guidance
create table if not exists guide_deepthink_defs (
  id uuid primary key default gen_random_uuid(),
  set_id uuid not null references guide_phase_sets(id) on delete cascade,
  trigger_phase guide_phase_key not null,   -- typically phase_5_child, phase_6_options, phase_7_message
  trigger_type text not null,               -- 'user_initiated' | 'system_auto'
  title text not null default 'Deep Think - Aligned Insight',
  description text,
  invite_prompt text not null,
  acceptance_message text,
  decline_message text,
  backend_notes text,
  review_guidance jsonb,                    -- fields for expert review guidance
  turnaround_hours int default 48,
  is_active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 11) Deep Think invocations (runtime queue)
create table if not exists reflection_deepthink_invocations (
  id uuid primary key default gen_random_uuid(),
  reflection_id uuid not null references sample_reflections(id) on delete cascade,
  phase_number int not null,                -- 5,6,7
  trigger_type text not null,               -- 'user_initiated' | 'system_auto'
  trigger_reason text,                      -- 'low_creativity' | 'user_request' | 'flat_tone'
  similarity_score numeric(4,3),
  sentiment_score numeric(4,3),
  user_text_excerpt text,
  last_ai_text_excerpt text,
  deepthink_def_id uuid references guide_deepthink_defs(id),
  status text not null default 'pending',   -- 'pending','in_review','completed','declined'
  queued_at timestamptz not null default now(),
  assigned_to text,
  completed_at timestamptz,
  aligned_insight text,
  reviewer_notes text,
  user_feedback jsonb
);

create index if not exists idx_reflection_deepthink_ref on reflection_deepthink_invocations(reflection_id);
create index if not exists idx_reflection_deepthink_status on reflection_deepthink_invocations(status);

-- 12) Runtime bundle view for quick phase loads
create or replace view guide_phase_runtime as
select
  d.set_id,
  d.phase,
  d.phase_label,
  d.purpose,
  d.welcome_prompt,
  t.readiness_min,
  t.require_signal,
  t.soft_advance,
  t.force_contain_first_turn,
  t.hard_block_tags,
  t.deepthink_trigger
from guide_phase_defs d
join guide_phase_thresholds t
  on t.set_id = d.set_id and t.phase = d.phase;

-- 13) Deep Think queue view
create or replace view reflection_deepthink_queue as
select
  d.id,
  d.reflection_id,
  r.title,
  r.user_id,
  d.phase_number,
  d.trigger_type,
  d.trigger_reason,
  d.similarity_score,
  d.sentiment_score,
  d.user_text_excerpt,
  d.status,
  d.queued_at
from reflection_deepthink_invocations d
join sample_reflections r on r.id = d.reflection_id
where d.status = 'pending'
order by d.queued_at asc;
