-- ================================================================
-- Update BeFlow1 Survey Campaign Cadence
-- Change from occurrences [1, 3, 5, 10] to [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
-- This ensures survey appears after EACH of the first 10 reflections
-- ================================================================

UPDATE survey_campaigns
SET
  cadence_rules = '{"type": "occurrence_based", "occurrences": [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]}'::jsonb,
  updated_at = NOW()
WHERE name = 'BeFlow1 Post-Reflection Q4 2025';

-- Verify the update
SELECT
  name,
  cadence_rules,
  updated_at
FROM survey_campaigns
WHERE name = 'BeFlow1 Post-Reflection Q4 2025';
