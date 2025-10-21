-- Add missing governance metadata columns to v3_vector tables
-- Safe to run multiple times (idempotent)

-- Add governance metadata to principles
ALTER TABLE v3_vector.principles
  ADD COLUMN IF NOT EXISTS source_ref TEXT,
  ADD COLUMN IF NOT EXISTS steward TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS risk_level TEXT DEFAULT 'low',
  ADD COLUMN IF NOT EXISTS version_tag TEXT,
  ADD COLUMN IF NOT EXISTS governance_hash TEXT;

-- Add governance metadata to exemplars
ALTER TABLE v3_vector.exemplars
  ADD COLUMN IF NOT EXISTS source_ref TEXT,
  ADD COLUMN IF NOT EXISTS steward TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS risk_level TEXT DEFAULT 'low',
  ADD COLUMN IF NOT EXISTS version_tag TEXT,
  ADD COLUMN IF NOT EXISTS governance_hash TEXT;

-- Add governance metadata to flows
ALTER TABLE v3_vector.flows
  ADD COLUMN IF NOT EXISTS source_ref TEXT,
  ADD COLUMN IF NOT EXISTS steward TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'draft',
  ADD COLUMN IF NOT EXISTS risk_level TEXT DEFAULT 'low',
  ADD COLUMN IF NOT EXISTS version_tag TEXT,
  ADD COLUMN IF NOT EXISTS governance_hash TEXT,
  ADD COLUMN IF NOT EXISTS phase TEXT;

-- Verify columns were added
SELECT
  table_name,
  column_name,
  data_type,
  column_default
FROM information_schema.columns
WHERE table_schema = 'v3_vector'
  AND table_name IN ('principles', 'exemplars', 'flows')
  AND column_name IN ('steward', 'status', 'risk_level', 'version_tag', 'governance_hash', 'phase', 'source_ref')
ORDER BY table_name, column_name;
