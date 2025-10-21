-- Check current chat_version column definition
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'reflection_sessions'
  AND column_name = 'chat_version';

-- Ensure chat_version has a proper default
ALTER TABLE reflection_sessions
  ALTER COLUMN chat_version SET DEFAULT 2;

-- If chat_version has NULL values, update them
UPDATE reflection_sessions
SET chat_version = 2
WHERE chat_version IS NULL;

-- Verify the fix
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_name = 'reflection_sessions'
  AND column_name = 'chat_version';
