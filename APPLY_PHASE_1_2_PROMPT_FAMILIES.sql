-- Phase 1→2 Realignment: Add prompt families for containment and emotional exploration
-- This migration adds distinct snippet families for:
-- - Phase 1: Containment, grounding, distillation (NO emotional probing)
-- - Phase 2: Embodied emotional exploration with tiers
-- - Bridges: Used ONLY on phase advancement, never as nudges

-- ============================================================================
-- PHASE 1: ISSUE (Name the Situation)
-- ============================================================================

-- Family: p1_contain (warm containment, no emotion probing)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'p1_contain_charged', ARRAY['issue','p1_contain','phase_1_name_it'], 'approved',
 'Thanks for being real about how charged this feels. I am here with you.'),
('issue', 'prompt', 'p1_contain_step', ARRAY['issue','p1_contain','phase_1_name_it'], 'approved',
 'I hear you. Let us take this one step at a time.'),
('issue', 'prompt', 'p1_contain_safe', ARRAY['issue','p1_contain','phase_1_name_it'], 'approved',
 'This is a safe space to name what is really going on.');

-- Family: p1_grounding_recap (headers to ground the conversation)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'p1_ground_us', ARRAY['issue','p1_grounding_recap','phase_1_name_it'], 'approved',
 'Just to ground us:'),
('issue', 'prompt', 'p1_ground_reflect', ARRAY['issue','p1_grounding_recap','phase_1_name_it'], 'approved',
 'Let me reflect back what I am hearing:'),
('issue', 'prompt', 'p1_ground_clear', ARRAY['issue','p1_grounding_recap','phase_1_name_it'], 'approved',
 'So we are clear on what we are naming here:');

-- Family: p1_distill_choices (2-3 choice frames to name core situation)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'p1_distill_responsibility', ARRAY['issue','p1_distill_choices','phase_1_name_it'], 'approved',
 'Let us distill this. Is the core situation about transportation responsibility, or about feeling dismissed or unsupported, or something else?'),
('issue', 'prompt', 'p1_distill_breakdown', ARRAY['issue','p1_distill_choices','phase_1_name_it'], 'approved',
 'What is the actual situation we need to name: a logistics breakdown, a pattern of behavior, or a specific moment that crossed a line?'),
('issue', 'prompt', 'p1_distill_pattern', ARRAY['issue','p1_distill_choices','phase_1_name_it'], 'approved',
 'Are we naming what happened in this one instance, or a recurring pattern you have been noticing?');

-- Family: p1_sentence_stem (finish-the-sentence stems)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'p1_stem_sticking', ARRAY['issue','p1_sentence_stem','phase_1_name_it'], 'approved',
 'You can finish the sentence: "The situation that is really sticking with me is…"'),
('issue', 'prompt', 'p1_stem_happened', ARRAY['issue','p1_sentence_stem','phase_1_name_it'], 'approved',
 'Try this: "What actually happened was…"'),
('issue', 'prompt', 'p1_stem_core', ARRAY['issue','p1_sentence_stem','phase_1_name_it'], 'approved',
 'If you had to name this in one sentence, you would say: "The core issue is…"');

-- Family: issue_deepen_tier_0 (stay descriptive, no emotion)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'deepen_t0_clear', ARRAY['issue','issue_deepen_tier_0','phase_1_name_it'], 'approved',
 'Help me see it clearly. What is the specific situation we should name in one sentence?'),
('issue', 'prompt', 'deepen_t0_facts', ARRAY['issue','issue_deepen_tier_0','phase_1_name_it'], 'approved',
 'What is the actual situation that happened? Just the facts for now.'),
('issue', 'prompt', 'deepen_t0_plain', ARRAY['issue','issue_deepen_tier_0','phase_1_name_it'], 'approved',
 'Can you name the situation plainly, without judging it yet?');

-- Family: issue_deepen_tier_1 (clarify details, stay factual)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'deepen_t1_part', ARRAY['issue','issue_deepen_tier_1','phase_1_name_it'], 'approved',
 'What is the part of this that actually happened that we can name plainly, without judging it yet?'),
('issue', 'prompt', 'deepen_t1_sequence', ARRAY['issue','issue_deepen_tier_1','phase_1_name_it'], 'approved',
 'Walk me through what occurred. What is the sequence of events?'),
('issue', 'prompt', 'deepen_t1_more', ARRAY['issue','issue_deepen_tier_1','phase_1_name_it'], 'approved',
 'Tell me more about the situation itself. What took place?');

-- Family: issue_deepen_tier_2 (narrow focus to core)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'deepen_t2_important', ARRAY['issue','issue_deepen_tier_2','phase_1_name_it'], 'approved',
 'Of everything you just described, what is the one thing that is most important to name right now?'),
('issue', 'prompt', 'deepen_t2_sticking', ARRAY['issue','issue_deepen_tier_2','phase_1_name_it'], 'approved',
 'Which part of this situation is sticking with you the most?'),
('issue', 'prompt', 'deepen_t2_one_aspect', ARRAY['issue','issue_deepen_tier_2','phase_1_name_it'], 'approved',
 'If we could only name one aspect of this, what would it be?');

-- Family: issue_deepen_tier_3 (final clarification, prepare for bridge)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'deepen_t3_recap_right', ARRAY['issue','issue_deepen_tier_3','phase_1_name_it'], 'approved',
 'So the situation we are naming is: [recap]. Is that right?'),
('issue', 'prompt', 'deepen_t3_recap_capture', ARRAY['issue','issue_deepen_tier_3','phase_1_name_it'], 'approved',
 'Let me make sure I have this: [recap]. Does that capture it?'),
('issue', 'prompt', 'deepen_t3_recap_clear', ARRAY['issue','issue_deepen_tier_3','phase_1_name_it'], 'approved',
 'Just to be clear, we are talking about: [recap]. Yes?');

-- Family: bridge_issue_to_feelings (ONLY used when advancing Phase 1→2)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('issue', 'prompt', 'bridge_i2f_notice', ARRAY['issue','bridge_issue_to_feelings','phase_1_name_it'], 'approved',
 'You have named the situation. Before we move on, let us notice how it lands inside you.'),
('issue', 'prompt', 'bridge_i2f_pause', ARRAY['issue','bridge_issue_to_feelings','phase_1_name_it'], 'approved',
 'Okay. You have named what happened. Now let us pause and feel into how that sits with you.'),
('issue', 'prompt', 'bridge_i2f_bring_up', ARRAY['issue','bridge_issue_to_feelings','phase_1_name_it'], 'approved',
 'That is the situation. Now, what does it bring up for you when you name it like that?');

-- ============================================================================
-- PHASE 2: FEELINGS (What''s Beneath That?)
-- ============================================================================

-- Family: p2_feel_tier_0 (name the feeling)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('feelings', 'prompt', 'p2_t0_present', ARRAY['feelings','p2_feel_tier_0','phase_2_feelings'], 'approved',
 'When you sit with that, what feeling is most present for you right now?'),
('feelings', 'prompt', 'p2_t0_shows_up', ARRAY['feelings','p2_feel_tier_0','phase_2_feelings'], 'approved',
 'What shows up when you think about this situation?'),
('feelings', 'prompt', 'p2_t0_forward', ARRAY['feelings','p2_feel_tier_0','phase_2_feelings'], 'approved',
 'If you pause for a moment, what feeling comes forward?');

-- Family: p2_feel_tier_1 (locate in body)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('feelings', 'prompt', 'p2_t1_notice', ARRAY['feelings','p2_feel_tier_1','phase_2_feelings'], 'approved',
 'Where do you notice it in your body, if anywhere?'),
('feelings', 'prompt', 'p2_t1_locate', ARRAY['feelings','p2_feel_tier_1','phase_2_feelings'], 'approved',
 'Can you locate where that lives in your body right now?'),
('feelings', 'prompt', 'p2_t1_scan', ARRAY['feelings','p2_feel_tier_1','phase_2_feelings'], 'approved',
 'If you scan your body, where does this feeling show up?');

-- Family: p2_feel_tier_2 (differentiate emotions)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('feelings', 'prompt', 'p2_t2_lean', ARRAY['feelings','p2_feel_tier_2','phase_2_feelings'], 'approved',
 'Does it lean more toward anger, fear, or sadness?'),
('feelings', 'prompt', 'p2_t2_closer', ARRAY['feelings','p2_feel_tier_2','phase_2_feelings'], 'approved',
 'Is there anger there, or is it closer to hurt, or maybe anxiety?'),
('feelings', 'prompt', 'p2_t2_primary', ARRAY['feelings','p2_feel_tier_2','phase_2_feelings'], 'approved',
 'When you look under the surface, what is the primary emotion: anger, fear, sadness, or something else?');

-- Family: p2_feel_tier_3 (scale and name precisely)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('feelings', 'prompt', 'p2_t3_scale_word', ARRAY['feelings','p2_feel_tier_3','phase_2_feelings'], 'approved',
 'On a 0 to 10 scale, how strong is it right now? What single word fits it best?'),
('feelings', 'prompt', 'p2_t3_number_word', ARRAY['feelings','p2_feel_tier_3','phase_2_feelings'], 'approved',
 'If you had to give it a number from 0 to 10, where would you put it? And what word captures it most accurately?'),
('feelings', 'prompt', 'p2_t3_intense_precise', ARRAY['feelings','p2_feel_tier_3','phase_2_feelings'], 'approved',
 'How intense is this feeling right now, on a scale of 0 to 10? And what is the most precise name for it?');

-- Family: bridge_feelings_to_why (ONLY used when advancing Phase 2→3)
INSERT INTO v3_vector.flows (phase, kind, flow_node, tags, status, content) VALUES
('feelings', 'prompt', 'bridge_f2w_matters', ARRAY['feelings','bridge_feelings_to_why','phase_2_feelings'], 'approved',
 'You have named the feeling. Often feelings point toward what matters. Let us look there next.'),
('feelings', 'prompt', 'bridge_f2w_protect', ARRAY['feelings','bridge_feelings_to_why','phase_2_feelings'], 'approved',
 'That is clear now. Feelings usually protect something important. Let us explore what that might be.'),
('feelings', 'prompt', 'bridge_f2w_care', ARRAY['feelings','bridge_feelings_to_why','phase_2_feelings'], 'approved',
 'Okay. You have located the emotion. Now let us see what it is telling you about what you care about.');

-- ============================================================================
-- VERIFICATION
-- ============================================================================

-- Verify Phase 1 families (should have no emotional language)
-- Run this after migration to audit:
-- SELECT phase, tags, content FROM v3_vector.flows
-- WHERE phase = 'issue'
-- AND (content ILIKE '%feel%' OR content ILIKE '%emotion%' OR content ILIKE '%body%')
-- Should return 0 rows

-- Verify Phase 2 families (should have emotional/embodied language)
-- SELECT phase, tags, COUNT(*) FROM v3_vector.flows
-- WHERE phase = 'feelings'
-- GROUP BY phase, tags;
-- Should show multiple variants per family

COMMENT ON TABLE v3_vector.flows IS 'Phase-based guidance snippets with family tagging for bridge vs nudge separation';
