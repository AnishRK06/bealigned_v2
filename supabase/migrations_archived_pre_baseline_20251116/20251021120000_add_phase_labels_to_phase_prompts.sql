-- Add phase_label and phase_emoji to phase_prompts table
-- This makes phase display labels database-driven instead of hardcoded

ALTER TABLE phase_prompts
  ADD COLUMN IF NOT EXISTS phase_label TEXT,
  ADD COLUMN IF NOT EXISTS phase_emoji TEXT;

-- Update with formatted labels (matching the desired display format)
UPDATE phase_prompts SET
  phase_label = '🌿 PHASE 1: LET''S NAME IT',
  phase_emoji = '🌿'
WHERE phase_number = 1;

UPDATE phase_prompts SET
  phase_label = '🌊 PHASE 2: WHAT''S BENEATH THAT?',
  phase_emoji = '🌊'
WHERE phase_number = 2;

UPDATE phase_prompts SET
  phase_label = '🌞 PHASE 3: YOUR WHY',
  phase_emoji = '🌞'
WHERE phase_number = 3;

UPDATE phase_prompts SET
  phase_label = '🌤️ PHASE 4: STEP INTO YOUR CO-PARENT''S SHOES',
  phase_emoji = '🌤️'
WHERE phase_number = 4;

UPDATE phase_prompts SET
  phase_label = '🍃 PHASE 5: SEE THROUGH YOUR CHILD''S EYES',
  phase_emoji = '🍃'
WHERE phase_number = 5;

UPDATE phase_prompts SET
  phase_label = '🌱 PHASE 6: EXPLORE ALIGNED OPTIONS',
  phase_emoji = '🌱'
WHERE phase_number = 6;

UPDATE phase_prompts SET
  phase_label = '🕊️ PHASE 7: CHOOSE + COMMUNICATE',
  phase_emoji = '🕊️'
WHERE phase_number = 7;

-- Add comments
COMMENT ON COLUMN phase_prompts.phase_label IS 'Full formatted phase label for display (e.g. "🌊 PHASE 2: WHAT''S BENEATH THAT?")';
COMMENT ON COLUMN phase_prompts.phase_emoji IS 'Phase emoji (e.g. "🌊")';

-- Verify
SELECT
  phase_number,
  phase_name,
  phase_label,
  phase_emoji
FROM phase_prompts
ORDER BY phase_number;
