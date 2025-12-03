-- Adaptive Nudge System - Tiered Prompts
-- Date: October 20, 2025
-- Purpose: Add tier-tagged prompts to prevent repetitive loops in Phase 1 and Phase 2

-- ============================================================
-- PHASE 1 → PHASE 2 BRIDGES (Issue → Feelings)
-- ============================================================

-- Tier 0: Direct feelings invitation (warm, simple)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('issue_bridge_tier_0_a', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_0","emotional_weight","feelings_bridge","phase_1_name_it"]',
 'approved',
 'You''ve named something heavy. When you sit with that, what feelings show up?',
 'claude'),

('issue_bridge_tier_0_b', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_0","emotional_weight","feelings_bridge","phase_1_name_it"]',
 'approved',
 'As you hold that, what''s alive in you right now?',
 'claude');

-- Tier 1: Lens shift (what's hardest for YOU specifically)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('issue_bridge_tier_1_a', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_1","emotional_weight","phase_1_name_it"]',
 'approved',
 'What''s the hardest part of this for you, underneath the logistics?',
 'claude'),

('issue_bridge_tier_1_b', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_1","emotional_weight","phase_1_name_it"]',
 'approved',
 'When you step back from the situation itself, what''s most difficult for you personally?',
 'claude');

-- Tier 2: Part's voice / metaphor (IFS-inspired)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('issue_bridge_tier_2_a', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_2","emotional_weight","phase_1_name_it"]',
 'approved',
 'If the part of you that worries about your kids could speak, what would it say?',
 'claude'),

('issue_bridge_tier_2_b', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_2","emotional_weight","phase_1_name_it"]',
 'approved',
 'What does the protective part of you want to say right now?',
 'claude');

-- Tier 3: Micro-moment (specific, concrete)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('issue_bridge_tier_3_a', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_3","emotional_weight","phase_1_name_it"]',
 'approved',
 'Think of last night—what emotion flashed first when you thought about this?',
 'claude'),

('issue_bridge_tier_3_b', 'issue', 'bridge',
 '["issue","issue_bridge","issue_bridge_tier_3","emotional_weight","phase_1_name_it"]',
 'approved',
 'If you had to name one feeling in this moment, what comes up?',
 'claude');

-- ============================================================
-- PHASE 2 (FEELINGS) - Adaptive Depth Nudges
-- ============================================================

-- Tier 0: Name feeling (direct, simple)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('feelings_tier_0_a', 'feelings', 'prompt',
 '["feelings","feelings_tier_0","phase_2_feelings"]',
 'approved',
 'When you picture this, what feelings arise?',
 'claude'),

('feelings_tier_0_b', 'feelings', 'prompt',
 '["feelings","feelings_tier_0","phase_2_feelings"]',
 'approved',
 'What are you feeling as you name that?',
 'claude');

-- Tier 1: Locate in body (somatic awareness)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('feelings_tier_1_a', 'feelings', 'prompt',
 '["feelings","feelings_tier_1","phase_2_feelings","somatic"]',
 'approved',
 'Where do you feel this most in your body?',
 'claude'),

('feelings_tier_1_b', 'feelings', 'prompt',
 '["feelings","feelings_tier_1","phase_2_feelings","somatic"]',
 'approved',
 'Is there a place in your body where you notice this feeling?',
 'claude');

-- Tier 2: Differentiate (anger/fear/sadness)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('feelings_tier_2_a', 'feelings', 'prompt',
 '["feelings","feelings_tier_2","phase_2_feelings","differentiate"]',
 'approved',
 'If you had to choose, is it more anger, fear, or sadness?',
 'claude'),

('feelings_tier_2_b', 'feelings', 'prompt',
 '["feelings","feelings_tier_2","phase_2_feelings","differentiate"]',
 'approved',
 'Does it feel more like frustration, worry, or hurt?',
 'claude');

-- Tier 3: Scale + specific word (concrete anchoring)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward)
VALUES
('feelings_tier_3_a', 'feelings', 'prompt',
 '["feelings","feelings_tier_3","phase_2_feelings","intensity"]',
 'approved',
 'On a 0–10 scale, how strong is it right now—and what word fits it best?',
 'claude'),

('feelings_tier_3_b', 'feelings', 'prompt',
 '["feelings","feelings_tier_3","phase_2_feelings","intensity"]',
 'approved',
 'If you could give this feeling a name and a number from 0–10, what would they be?',
 'claude');

-- ============================================================
-- Verification Query
-- ============================================================

-- Sanity check: View all tier-tagged prompts
SELECT
  flow_node,
  phase,
  kind,
  tags,
  LEFT(content, 80) AS preview
FROM v3_vector.flows
WHERE status = 'approved'
  AND (
    tags ? 'issue_bridge_tier_0' OR
    tags ? 'issue_bridge_tier_1' OR
    tags ? 'issue_bridge_tier_2' OR
    tags ? 'issue_bridge_tier_3' OR
    tags ? 'feelings_tier_0' OR
    tags ? 'feelings_tier_1' OR
    tags ? 'feelings_tier_2' OR
    tags ? 'feelings_tier_3'
  )
ORDER BY phase, tags::text;
