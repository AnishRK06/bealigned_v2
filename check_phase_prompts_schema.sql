-- Check actual phase_prompts table schema
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'phase_prompts'
  AND table_schema = 'public'
ORDER BY ordinal_position;
