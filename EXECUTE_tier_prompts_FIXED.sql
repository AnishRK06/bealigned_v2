-- Execute this in Supabase SQL Editor
-- Adaptive Nudge Tier Prompts (FIXED - proper JSONB casting)

-- Issue → Feelings Bridges (Tier 0-3)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content, steward) VALUES
('issue_bridge_tier_0_a', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_0","emotional_weight","feelings_bridge","phase_1_name_it"]'::jsonb, 'approved', 'You''ve named something heavy. When you sit with that, what feelings show up?', 'claude'),
('issue_bridge_tier_0_b', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_0","emotional_weight","feelings_bridge","phase_1_name_it"]'::jsonb, 'approved', 'As you hold that, what''s alive in you right now?', 'claude'),
('issue_bridge_tier_1_a', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_1","emotional_weight","phase_1_name_it"]'::jsonb, 'approved', 'What''s the hardest part of this for you, underneath the logistics?', 'claude'),
('issue_bridge_tier_1_b', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_1","emotional_weight","phase_1_name_it"]'::jsonb, 'approved', 'When you step back from the situation itself, what''s most difficult for you personally?', 'claude'),
('issue_bridge_tier_2_a', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_2","emotional_weight","phase_1_name_it"]'::jsonb, 'approved', 'If the part of you that worries about your kids could speak, what would it say?', 'claude'),
('issue_bridge_tier_2_b', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_2","emotional_weight","phase_1_name_it"]'::jsonb, 'approved', 'What does the protective part of you want to say right now?', 'claude'),
('issue_bridge_tier_3_a', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_3","emotional_weight","phase_1_name_it"]'::jsonb, 'approved', 'Think of last night—what emotion flashed first when you thought about this?', 'claude'),
('issue_bridge_tier_3_b', 'issue', 'bridge', '["issue","issue_bridge","issue_bridge_tier_3","emotional_weight","phase_1_name_it"]'::jsonb, 'approved', 'If you had to name one feeling in this moment, what comes up?', 'claude'),

-- Phase 2 Feelings Nudges (Tier 0-3)
('feelings_tier_0_a', 'feelings', 'prompt', '["feelings","feelings_tier_0","phase_2_feelings"]'::jsonb, 'approved', 'When you picture this, what feelings arise?', 'claude'),
('feelings_tier_0_b', 'feelings', 'prompt', '["feelings","feelings_tier_0","phase_2_feelings"]'::jsonb, 'approved', 'What are you feeling as you name that?', 'claude'),
('feelings_tier_1_a', 'feelings', 'prompt', '["feelings","feelings_tier_1","phase_2_feelings","somatic"]'::jsonb, 'approved', 'Where do you feel this most in your body?', 'claude'),
('feelings_tier_1_b', 'feelings', 'prompt', '["feelings","feelings_tier_1","phase_2_feelings","somatic"]'::jsonb, 'approved', 'Is there a place in your body where you notice this feeling?', 'claude'),
('feelings_tier_2_a', 'feelings', 'prompt', '["feelings","feelings_tier_2","phase_2_feelings","differentiate"]'::jsonb, 'approved', 'If you had to choose, is it more anger, fear, or sadness?', 'claude'),
('feelings_tier_2_b', 'feelings', 'prompt', '["feelings","feelings_tier_2","phase_2_feelings","differentiate"]'::jsonb, 'approved', 'Does it feel more like frustration, worry, or hurt?', 'claude'),
('feelings_tier_3_a', 'feelings', 'prompt', '["feelings","feelings_tier_3","phase_2_feelings","intensity"]'::jsonb, 'approved', 'On a 0–10 scale, how strong is it right now—and what word fits it best?', 'claude'),
('feelings_tier_3_b', 'feelings', 'prompt', '["feelings","feelings_tier_3","phase_2_feelings","intensity"]'::jsonb, 'approved', 'If you could give this feeling a name and a number from 0–10, what would they be?', 'claude');

-- Verify insertion
SELECT flow_node, phase, tags, LEFT(content, 60) as preview
FROM v3_vector.flows
WHERE flow_node LIKE '%tier_%'
ORDER BY phase, flow_node;
