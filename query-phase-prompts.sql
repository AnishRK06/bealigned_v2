-- Query phase_prompts table structure and content
SELECT
  phase_key,
  phase_label,
  phase_emoji,
  phase_order,
  min_readiness_to_advance,
  max_reprompts,
  ai_guidance,
  enabled
FROM phase_prompts
ORDER BY phase_order;
