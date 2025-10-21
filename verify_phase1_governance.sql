-- Verify Phase 1 governance update was successful

SELECT
  phase_number,
  phase_name,
  response_guidance,
  validation_keywords
FROM phase_prompts
WHERE phase_number = 1;
