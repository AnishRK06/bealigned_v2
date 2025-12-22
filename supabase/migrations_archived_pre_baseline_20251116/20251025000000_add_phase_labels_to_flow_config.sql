/**
 * Add Phase Labels and Emojis to flow_config
 *
 * Makes the phase label display database-driven instead of hardcoded.
 * This allows admins to update phase labels without code deploys.
 */

-- Add label and emoji columns to flow_config
ALTER TABLE flow_config
  ADD COLUMN IF NOT EXISTS phase_label TEXT,
  ADD COLUMN IF NOT EXISTS phase_emoji TEXT;

-- Update existing rows with current labels (matching phaseMeta.ts format)
UPDATE flow_config SET phase_label = '🌿 **PHASE 1:** *LET''S NAME IT*', phase_emoji = '🌿' WHERE phase = 'issue';
UPDATE flow_config SET phase_label = '🌊 **PHASE 2:** *WHAT''S BENEATH THAT?*', phase_emoji = '🌊' WHERE phase = 'feelings';
UPDATE flow_config SET phase_label = '💫 **PHASE 3:** *YOUR WHY*', phase_emoji = '💫' WHERE phase = 'why';

-- Update both 'shoes' (canonical) and 'perspective' (legacy alias)
UPDATE flow_config SET phase_label = '👥 **PHASE 4:** *STEP INTO YOUR CO-PARENT''S SHOES*', phase_emoji = '👥' WHERE phase IN ('shoes', 'perspective');

UPDATE flow_config SET phase_label = '👶 **PHASE 5:** *SEE THROUGH YOUR CHILD''S EYES*', phase_emoji = '👶' WHERE phase IN ('child', 'options');
UPDATE flow_config SET phase_label = '🧭 **PHASE 6:** *EXPLORE ALIGNED OPTIONS*', phase_emoji = '🧭' WHERE phase = 'choose';
UPDATE flow_config SET phase_label = '🕊️ **PHASE 7:** *CHOOSE + COMMUNICATE*', phase_emoji = '🕊️' WHERE phase = 'message';

-- Add comments for documentation
COMMENT ON COLUMN flow_config.phase_label IS 'Display label for this phase (supports markdown formatting)';
COMMENT ON COLUMN flow_config.phase_emoji IS 'Emoji icon for this phase';

-- Insert 'shoes' if it doesn't exist (canonical Phase 4)
INSERT INTO flow_config (phase, next_phase, min_readiness_to_advance, max_reprompts, allow_deepthink, phase_label, phase_emoji)
VALUES ('shoes', 'child', 0.7, 2, false, '👥 **PHASE 4:** *STEP INTO YOUR CO-PARENT''S SHOES*', '👥')
ON CONFLICT (phase) DO UPDATE
  SET phase_label = EXCLUDED.phase_label,
      phase_emoji = EXCLUDED.phase_emoji;

-- Verification
DO $$
BEGIN
  RAISE NOTICE 'Phase labels added to flow_config:';
  RAISE NOTICE '%', (
    SELECT json_agg(json_build_object('phase', phase, 'label', phase_label, 'emoji', phase_emoji))
    FROM flow_config
    WHERE phase_label IS NOT NULL
    ORDER BY phase
  );
END $$;
