-- =====================================================
-- Chat Versioning System - MANUAL MIGRATION (FIXED)
-- Run this in Supabase SQL Editor Console
-- Created: 2025-10-14 (Fixed admin detection)
-- =====================================================

BEGIN;

-- =====================================================
-- 1. CORE VERSION REGISTRY
-- =====================================================

CREATE TABLE IF NOT EXISTS chat_versions (
  version INT PRIMARY KEY,
  display_name TEXT NOT NULL,
  edge_function_name TEXT NOT NULL,
  default_model TEXT NOT NULL,
  default_temperature NUMERIC NOT NULL CHECK (default_temperature BETWEEN 0 AND 2),
  default_max_tokens INT NOT NULL CHECK (default_max_tokens > 0),
  temperature_min NUMERIC NOT NULL DEFAULT 0 CHECK (temperature_min BETWEEN 0 AND 2),
  temperature_max NUMERIC NOT NULL DEFAULT 1.2 CHECK (temperature_max BETWEEN 0 AND 2),
  max_tokens_cap INT NOT NULL DEFAULT 2000,
  phase_token_overrides JSONB,
  scoring_module TEXT,
  retrieval_module TEXT,
  prompts_module TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_admin_only BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_chat_versions_default ON chat_versions(is_default) WHERE is_default = true;

-- =====================================================
-- 2. ALTER REFLECTION_SESSIONS
-- =====================================================

ALTER TABLE reflection_sessions
  ADD COLUMN IF NOT EXISTS chat_version INT,
  ADD COLUMN IF NOT EXISTS ai_model TEXT,
  ADD COLUMN IF NOT EXISTS temperature NUMERIC,
  ADD COLUMN IF NOT EXISTS max_tokens INT,
  ADD COLUMN IF NOT EXISTS version_config JSONB;

-- =====================================================
-- 3. V3 VECTOR SCHEMA (ISOLATED)
-- =====================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE SCHEMA IF NOT EXISTS v3_vector;

CREATE TABLE IF NOT EXISTS v3_vector.principles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_v3_principles_embedding ON v3_vector.principles USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_v3_principles_tags ON v3_vector.principles USING gin(tags);

CREATE TABLE IF NOT EXISTS v3_vector.exemplars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phase TEXT NOT NULL,
  why TEXT NOT NULL,
  input_snippet TEXT NOT NULL,
  response_snippet TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_v3_exemplars_embedding ON v3_vector.exemplars USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_v3_exemplars_phase ON v3_vector.exemplars(phase);
CREATE INDEX IF NOT EXISTS idx_v3_exemplars_tags ON v3_vector.exemplars USING gin(tags);

CREATE TABLE IF NOT EXISTS v3_vector.flows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flow_node TEXT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(1536) NOT NULL,
  tags TEXT[] DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_v3_flows_embedding ON v3_vector.flows USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
CREATE INDEX IF NOT EXISTS idx_v3_flows_node ON v3_vector.flows(flow_node);
CREATE INDEX IF NOT EXISTS idx_v3_flows_tags ON v3_vector.flows USING gin(tags);

-- =====================================================
-- 4. ROW LEVEL SECURITY
-- =====================================================

ALTER TABLE chat_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view chat versions" ON chat_versions;
CREATE POLICY "Anyone can view chat versions"
  ON chat_versions FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Only admins can manage chat versions" ON chat_versions;
CREATE POLICY "Only admins can manage chat versions"
  ON chat_versions FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.user_type IN ('admin', 'super_admin')
    )
  );

ALTER TABLE v3_vector.principles ENABLE ROW LEVEL SECURITY;
ALTER TABLE v3_vector.exemplars ENABLE ROW LEVEL SECURITY;
ALTER TABLE v3_vector.flows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view v3 principles" ON v3_vector.principles;
CREATE POLICY "Anyone can view v3 principles"
  ON v3_vector.principles FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Anyone can view v3 exemplars" ON v3_vector.exemplars;
CREATE POLICY "Anyone can view v3 exemplars"
  ON v3_vector.exemplars FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Anyone can view v3 flows" ON v3_vector.flows;
CREATE POLICY "Anyone can view v3 flows"
  ON v3_vector.flows FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Only admins can manage v3 principles" ON v3_vector.principles;
CREATE POLICY "Only admins can manage v3 principles"
  ON v3_vector.principles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.user_type IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Only admins can manage v3 exemplars" ON v3_vector.exemplars;
CREATE POLICY "Only admins can manage v3 exemplars"
  ON v3_vector.exemplars FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.user_type IN ('admin', 'super_admin')
    )
  );

DROP POLICY IF EXISTS "Only admins can manage v3 flows" ON v3_vector.flows;
CREATE POLICY "Only admins can manage v3 flows"
  ON v3_vector.flows FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.user_type IN ('admin', 'super_admin')
    )
  );

-- =====================================================
-- 5. SEED DATA
-- =====================================================

INSERT INTO chat_versions
(version, display_name, edge_function_name, default_model, default_temperature, default_max_tokens, temperature_min, temperature_max, max_tokens_cap, is_default, is_admin_only, scoring_module, retrieval_module, prompts_module)
VALUES
(1, 'v1 – Governance Only', 'chat', 'gpt-4o-mini', 0.4, 900, 0, 1.2, 1500, false, true, 'scoring/v1', 'retrieval/disabled', 'prompts/v1'),
(2, 'v2 – Current Production', 'chat-v2', 'gpt-4o', 0.7, 1500, 0, 1.2, 2000, true, false, 'scoring/v2', 'retrieval/disabled', 'prompts/v2'),
(3, 'v3 – Vector Hybrid (Beta)', 'chat-v3', 'gpt-4o', 0.7, 1500, 0, 1.2, 2500, false, true, 'scoring/v3', 'retrieval/v3', 'prompts/v3')
ON CONFLICT (version) DO NOTHING;

-- =====================================================
-- 6. BACKFILL EXISTING SESSIONS TO V2
-- =====================================================

UPDATE reflection_sessions
SET chat_version = 2
WHERE chat_version IS NULL;

-- Add FK constraint after backfill
ALTER TABLE reflection_sessions
  DROP CONSTRAINT IF EXISTS reflection_sessions_chat_version_fkey,
  ADD CONSTRAINT reflection_sessions_chat_version_fkey
    FOREIGN KEY (chat_version)
    REFERENCES chat_versions(version)
    ON UPDATE CASCADE
    ON DELETE RESTRICT;

-- Make chat_version NOT NULL with default
ALTER TABLE reflection_sessions
  ALTER COLUMN chat_version SET NOT NULL,
  ALTER COLUMN chat_version SET DEFAULT 2;

CREATE INDEX IF NOT EXISTS idx_reflection_sessions_chat_version ON reflection_sessions(chat_version);

-- =====================================================
-- 7. HELPER FUNCTIONS
-- =====================================================

CREATE OR REPLACE FUNCTION get_default_chat_version()
RETURNS INT AS $$
  SELECT version FROM chat_versions WHERE is_default = true LIMIT 1;
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION validate_temperature_for_version(
  p_version INT,
  p_temperature NUMERIC
)
RETURNS BOOLEAN AS $$
  SELECT p_temperature BETWEEN cv.temperature_min AND cv.temperature_max
  FROM chat_versions cv
  WHERE cv.version = p_version;
$$ LANGUAGE SQL STABLE;

CREATE OR REPLACE FUNCTION validate_tokens_for_version(
  p_version INT,
  p_max_tokens INT
)
RETURNS BOOLEAN AS $$
  SELECT p_max_tokens <= cv.max_tokens_cap
  FROM chat_versions cv
  WHERE cv.version = p_version;
$$ LANGUAGE SQL STABLE;

COMMIT;

-- =====================================================
-- VERIFICATION
-- =====================================================

SELECT 'Chat versions seeded:' as status, COUNT(*) as count FROM chat_versions;
SELECT 'Reflection sessions backfilled:' as status, COUNT(*) as count FROM reflection_sessions WHERE chat_version IS NOT NULL;
SELECT 'Default version:' as status, version, display_name FROM chat_versions WHERE is_default = true;
