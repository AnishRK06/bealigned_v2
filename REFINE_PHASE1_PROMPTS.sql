-- =====================================================
-- Refine Phase 1 Prompt Snippets
-- =====================================================
-- Purpose: Eliminate "stacked acknowledgment" feeling by ensuring
--          prompts contain only clean invitations (no validation language)
--
-- Principle: One warm ack + one open invitation = balanced opening
--
-- Issue: Current p1_opener_brought contains two sentences:
--        "You made it here—that''s something. What do you want to work through first?"
--        First sentence = validation (overlaps with ack snippets)
--        Second sentence = actual prompt
--
-- Solution: Split into single-sentence variants and add pure invitation prompts
-- =====================================================

-- =====================================================
-- Step 1: Update existing prompt to single-sentence version
-- =====================================================
UPDATE v3_vector.flows
SET content = 'What do you want to work through first?'
WHERE flow_node = 'p1_opener_brought';

-- =====================================================
-- Step 2: Add new single-sentence prompt variants (pure invitations)
-- =====================================================
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES

-- Clean opening invitations (no validation language)
('p1_prompt_notice_asking', 'What''s asking for your attention today?', 'issue', 'prompt', 10, ARRAY['present','invitation','opening'], 'Trina', 'approved'),
('p1_prompt_start_where', 'Where should we start?', 'issue', 'prompt', 9, ARRAY['simple','invitation','opening'], 'Trina', 'approved'),
('p1_prompt_bring_first', 'What''s the first thing you want to bring here?', 'issue', 'prompt', 9, ARRAY['invitation','concrete'], 'Trina', 'approved'),

-- Follow-up prompts (for deeper engagement)
('p1_prompt_most_alive', 'What feels most alive or urgent right now?', 'issue', 'prompt', 8, ARRAY['depth','present','energy'], 'Trina', 'approved'),
('p1_prompt_underneath', 'What''s underneath all of this?', 'issue', 'prompt', 7, ARRAY['depth','simple'], 'Trina', 'approved'),

-- Alternative existing prompts (already single-sentence)
-- These are already good - no update needed:
-- ✅ 'Sometimes the hardest part is just slowing down enough to notice what''s asking for your attention. What''s showing up for you today?'
-- ✅ 'What part feels most alive or urgent for you right now?'
-- ✅ 'What''s sticking with you about this?'

-- =====================================================
-- Step 3: Optional - Add warmth to specific acks if needed
-- =====================================================
-- Current acks are already clean single-sentence validations
-- No changes needed to ack snippets

-- =====================================================
-- Verification Query
-- =====================================================
-- Check updated and new prompts
SELECT
  flow_node,
  content,
  weight,
  tags
FROM v3_vector.flows
WHERE phase = 'issue'
  AND kind = 'prompt'
  AND status = 'approved'
ORDER BY weight DESC, created_at DESC;

-- =====================================================
-- Expected Result After Running This Script
-- =====================================================
-- Phase 1 responses will now pair like this:
--
-- Example 1:
--   ack: "You showed up—that matters."
--   prompt: "What do you want to work through first?"
--   → Clean pairing: validation + invitation
--
-- Example 2:
--   ack: "You are already doing something important by pausing with it."
--   prompt: "What's asking for your attention today?"
--   → Clean pairing: validation + invitation
--
-- Example 3:
--   ack: "You've taken the first step by naming this."
--   prompt: "Where should we start?"
--   → Clean pairing: validation + invitation
--
-- NO MORE: "You are already... You made it here—that's something. What do you want..."
--          (3 validation-style sentences)
--
-- =====================================================
