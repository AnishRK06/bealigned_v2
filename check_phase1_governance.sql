-- Check current Phase 1 governance in phase_prompts table
SELECT
  phase,
  reflection_goal,
  expected_intent,
  response_guidance,
  validation_keywords,
  primary_prompt,
  followup_prompts
FROM phase_prompts
WHERE phase = 'issue';
