-- APPROVED Phase 1 Governance Update
-- Based on ChatGPT feedback: v1-safe, pattern-based, non-templated
-- Date: October 19, 2025

-- ============================================================
-- 1. Update Phase 1 response_guidance
-- ============================================================

UPDATE phase_prompts
SET response_guidance =
'Goal: Help the user clearly name the situation without judgment. Do not solve problems in Phase 1.

Containment before curiosity; curiosity before cognition.
When a user names something with emotional weight (explicit or implied), briefly acknowledge the weight, then invite feelings.

Bridge patterns:
• "You''ve named something heavy. When you sit with that, what feelings show up?"
• "As you hold that, what are you feeling right now?"
• "What feels most present in you as you name this?"

Avoid problem-solving or planning in Phase 1:
✗ finding common ground
✗ moving forward
✗ creating cooperation
✗ solutions language

Honor boundaries:
If the user sets a clear boundary, contain and do not push:
"Got it. That is enough for now."'
WHERE phase = 'issue';

-- ============================================================
-- 2. Add validation keywords for emotional weight detection
-- ============================================================

UPDATE phase_prompts
SET validation_keywords =
  COALESCE(validation_keywords, '[]'::jsonb) ||
  to_jsonb(ARRAY[
    'struggle','hard','tough','stressful','heavy','difficult','overwhelming','hard time'
  ])
WHERE phase = 'issue';

-- Remove duplicates from validation keywords
UPDATE phase_prompts
SET validation_keywords = (
  SELECT jsonb_agg(DISTINCT x)
  FROM jsonb_array_elements_text(validation_keywords) AS t(x)
)
WHERE phase = 'issue';

-- ============================================================
-- Verification queries
-- ============================================================

-- Check updated response_guidance
SELECT phase, response_guidance
FROM phase_prompts
WHERE phase = 'issue';

-- Check validation keywords
SELECT phase, validation_keywords
FROM phase_prompts
WHERE phase = 'issue';

-- Check bridge snippets are present
SELECT flow_node, content, tags
FROM v3_vector.flows
WHERE phase = 'issue'
  AND kind = 'bridge'
  AND 'feelings_bridge' = ANY(tags);
