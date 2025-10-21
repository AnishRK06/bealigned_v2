-- Add governance fields to flow_config table
-- Date: 2025-10-19
-- Purpose: Enable database-driven governance with code fallback (v3.1 hybrid approach)

-- Add governance columns
ALTER TABLE flow_config
  ADD COLUMN IF NOT EXISTS response_guidance TEXT,
  ADD COLUMN IF NOT EXISTS validation_keywords JSONB;

-- Seed Phase 1 (issue) governance
UPDATE flow_config
SET response_guidance =
'Goal: Help the user clearly name the situation without judgment. Do not solve problems in Phase 1.

Containment before curiosity; curiosity before cognition.
When a user names something with emotional weight (explicit or implied), briefly acknowledge the weight, then invite feelings.

Bridge patterns (examples, not templates):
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
"Got it. That is enough for now."',
validation_keywords = to_jsonb(ARRAY[
  'struggle','hard','tough','stressful','heavy','difficult','overwhelming','hard time'
])
WHERE phase = 'issue';

-- De-duplicate validation keywords (for any future edits)
UPDATE flow_config
SET validation_keywords = (
  SELECT to_jsonb(array(
    SELECT DISTINCT x FROM jsonb_array_elements_text(COALESCE(validation_keywords, '[]'::jsonb)) AS t(x)
  ))
)
WHERE validation_keywords IS NOT NULL;

-- Verification query
SELECT
  phase,
  response_guidance,
  validation_keywords
FROM flow_config
WHERE phase = 'issue';
