-- Check validation keywords for Phase 1 and Phase 2
SELECT
  phase_number,
  phase_name,
  validation_keywords,
  min_readiness_to_advance
FROM phase_prompts
WHERE phase_number IN (1, 2)
ORDER BY phase_number;
