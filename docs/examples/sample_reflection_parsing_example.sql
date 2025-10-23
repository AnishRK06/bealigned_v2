-- ============================================================================
-- SAMPLE REFLECTION PARSING EXAMPLE
-- ============================================================================
-- This file demonstrates the complete process of parsing a BeAligned GPT
-- reflection into the sample_reflections database infrastructure.
--
-- Reflection Summary:
-- - Topic: Co-parent communication about weekend schedule
-- - Phases: 1-7 (complete session)
-- - Turns: 14 total (7 user, 7 assistant)
-- - Duration: ~20 minutes
--
-- INSTRUCTIONS:
-- 1. Replace 'REFLECTION_ID' placeholders with the UUID returned from Step 1
-- 2. Execute this file using psql:
--    psql -h HOST -p 5432 -d postgres -U postgres -f this_file.sql
-- ============================================================================

-- ============================================================================
-- STEP 1: CREATE MAIN REFLECTION RECORD
-- ============================================================================

INSERT INTO sample_reflections (
  title,                    -- Concise, descriptive title
  created_at,              -- Session start timestamp
  completed_at,            -- Session end timestamp (NULL if incomplete)
  current_phase,           -- Final phase reached (1-7)
  active,                  -- false if completed, true if ongoing
  phase_path,              -- Array of phases traversed
  tags,                    -- Searchable tags
  engine_version           -- Which AI system generated this
) VALUES (
  'Weekend Schedule Conflict - Communication & Flexibility',
  '2025-10-22 10:00:00+00',
  '2025-10-22 10:20:00+00',
  7,                       -- Reached Phase 7
  false,                   -- Session completed
  ARRAY['1', '2', '3', '4', '5', '6', '7'],  -- Linear progression through all phases
  ARRAY['schedule', 'communication', 'flexibility', 'weekend', 'full_session'],
  'BeAligned Beta Lite GPT'
)
RETURNING id;

-- ⚠️  IMPORTANT: Copy the UUID returned above and replace all instances of
-- 'REFLECTION_ID' below with that actual UUID value.
--
-- Example: If you got '123e4567-e89b-12d3-a456-426614174000', replace:
-- 'REFLECTION_ID' → '123e4567-e89b-12d3-a456-426614174000'

-- ============================================================================
-- STEP 2: INSERT ALL CONVERSATION TURNS
-- ============================================================================

-- ----------------------------------------------------------------------------
-- PHASE 1: LET'S NAME IT
-- ----------------------------------------------------------------------------

-- Turn 1: User shares the situation
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,     -- Phase 1
  turn_index,       -- Sequential turn number
  role,             -- 'user' or 'assistant'
  content,          -- Full message content (apostrophes escaped!)
  created_at,       -- Timestamp for this turn
  source            -- 'system', 'openai', 'hybrid', 'db_snippet'
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  1,
  1,
  'user',
  'My ex keeps changing our weekend schedule last minute and it''s making it impossible to plan anything.',
  '2025-10-22 10:00:00+00',
  'system'
);

-- Turn 2: Assistant validates and transitions to Phase 2
-- Note: advance_decision = true because this turn moves to next phase
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,            -- AI model used (if known)
  advance_decision, -- true if this turn advances to next phase
  advance_reason    -- WHY the phase advanced
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  1,
  2,
  'assistant',
  'Thank you for sharing that. Last-minute changes can feel really disruptive — especially when you''re trying to build structure and plan your own life around your time with the kids.

🌊 Phase 2: WHAT''S BENEATH THAT?

When you think about these last-minute changes, what feelings come up for you?
It''s okay if there''s more than one. Sometimes frustration is on the surface, and underneath there might be something else.',
  '2025-10-22 10:01:00+00',
  'openai',
  'gpt-4o',
  true,              -- This turn advances to Phase 2
  'User named situation clearly - recurring pattern identified'
);

-- ----------------------------------------------------------------------------
-- PHASE 2: WHAT'S BENEATH THAT?
-- ----------------------------------------------------------------------------

-- Turn 3: User identifies feelings
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  2,
  3,
  'user',
  'Frustrated but also disrespected. Like my time doesn''t matter.',
  '2025-10-22 10:02:30+00',
  'system'
);

-- Turn 4: Assistant distills emotions and transitions to Phase 3
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,
  advance_decision,
  advance_reason
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  2,
  4,
  'assistant',
  'That makes a lot of sense. You''re naming frustration — which is visible — but you''re also naming something deeper: feeling disrespected, like your time doesn''t carry the same weight.

That''s powerful awareness.

🌊 Phase 3: YOUR WHY

What is it about this that matters most to you?
What are you hoping for — for yourself, for your kids, or even for how you and your co-parent work together?',
  '2025-10-22 10:03:00+00',
  'openai',
  'gpt-4o',
  true,
  'User identified core feeling: disrespect, with underlying devaluation'
);

-- ----------------------------------------------------------------------------
-- PHASE 3: YOUR WHY
-- ----------------------------------------------------------------------------

-- Turn 5: User connects to core value
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  3,
  5,
  'user',
  'I want us to have mutual respect and be able to communicate like adults so the kids don''t feel the tension.',
  '2025-10-22 10:04:30+00',
  'system'
);

-- Turn 6: Assistant anchors the why and transitions to Phase 4
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,
  advance_decision,
  advance_reason
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  3,
  6,
  'assistant',
  'Beautiful. You''re saying:
"I want mutual respect and adult communication — not for control, but so the kids don''t absorb tension."

That''s not about being right. That''s about creating a healthier environment for everyone, especially your children.

🌊 Phase 4: STEP INTO YOUR CO-PARENT''S SHOES

Even if you don''t agree with the changes they make, try to imagine:
If they described this situation, what might they say? What might they be feeling or needing?',
  '2025-10-22 10:05:00+00',
  'openai',
  'gpt-4o',
  true,
  'User connected to core why: mutual respect, healthy communication, protect children'
);

-- ----------------------------------------------------------------------------
-- PHASE 4: STEP INTO YOUR CO-PARENT'S SHOES
-- ----------------------------------------------------------------------------

-- Turn 7: User attempts perspective-taking
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  4,
  7,
  'user',
  'Maybe they feel like things come up and they need flexibility. Or they don''t think I''ll care.',
  '2025-10-22 10:06:30+00',
  'system'
);

-- Turn 8: Assistant validates and deepens perspective, transitions to Phase 5
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,
  advance_decision,
  advance_reason
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  4,
  8,
  'assistant',
  'That''s a generous read. They might genuinely need flexibility — life does throw curveballs. And they might not realize how much the uncertainty affects you, or they might assume you''ll adapt.

Either way, their actions likely aren''t about disrespecting you on purpose — but the impact is still real.

🌊 Phase 5: SEE THROUGH YOUR CHILD''S EYES

What might your kids be noticing about all of this?
How might they be feeling? And what might they need from both of you right now?',
  '2025-10-22 10:07:30+00',
  'openai',
  'gpt-4o',
  true,
  'User made authentic attempt at perspective-taking: co-parent needs flexibility'
);

-- ----------------------------------------------------------------------------
-- PHASE 5: SEE THROUGH YOUR CHILD'S EYES
-- ----------------------------------------------------------------------------

-- Turn 9: User considers child perspective
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  5,
  9,
  'user',
  'They probably feel confused about where they''re going to be. They need consistency.',
  '2025-10-22 10:09:00+00',
  'system'
);

-- Turn 10: Assistant validates child perspective and transitions to Phase 6
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,
  advance_decision,
  advance_reason
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  5,
  10,
  'assistant',
  'Exactly. They might feel uncertain, maybe anxious about not knowing what to expect. Even if they don''t say it out loud, that unpredictability can create stress.

What they need is consistency — not rigid perfection, but reliable communication so they feel secure in both homes.

🌊 Phase 6: EXPLORE ALIGNED OPTIONS

Based on everything you''ve shared — your why (mutual respect, healthy communication), your co-parent''s possible why (need for flexibility), and your kids'' needs (consistency) — here are a few options:

💡 Option 1: Propose a "Notice Window"
Suggest a simple agreement: "If something comes up, can we give each other 48 hours notice when possible?"

💡 Option 2: Acknowledge Flexibility + Set Boundaries
Recognize that life happens, but request communication: "I understand things change — I just need a heads-up so I can adjust too."

💡 Option 3: Create a Shared Calendar
Use a co-parenting app or shared calendar so changes are visible and discussed in one place.

Would you like help crafting a message using one of these approaches?',
  '2025-10-22 10:10:00+00',
  'openai',
  'gpt-4o',
  true,
  'User showed compassionate understanding of child: needs consistency and security'
);

-- ----------------------------------------------------------------------------
-- PHASE 6: EXPLORE ALIGNED OPTIONS
-- ----------------------------------------------------------------------------

-- Turn 11: User chooses message creation
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  6,
  11,
  'user',
  'Yes, Option 2 feels right.',
  '2025-10-22 10:11:00+00',
  'system'
);

-- Turn 12: Assistant provides CLEAR message and transitions to Phase 7
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model,
  advance_decision,
  advance_reason
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  6,
  12,
  'assistant',
  'Perfect. Here''s a message using the CLEAR framework:

Hi [Co-parent''s name],

I wanted to check in about our weekend schedule. I know life gets unpredictable and things come up — I totally get that flexibility is important.

That said, when the schedule changes last minute, it makes it hard for me to plan and I think it might create some confusion for the kids too.

Would you be open to giving me a heads-up when changes are needed? Even a day or two notice would make a big difference and help us both stay coordinated.

Thanks for hearing me.

— [Your name]

Let me know if you''d like to adjust the tone or add anything!',
  '2025-10-22 10:12:00+00',
  'openai',
  'gpt-4o',
  true,
  'User engaged with solution options and selected Option 2 - message creation'
);

-- ----------------------------------------------------------------------------
-- PHASE 7: CO-AUTHOR THE MESSAGE
-- ----------------------------------------------------------------------------

-- Turn 13: User accepts the draft
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  7,
  13,
  'user',
  'That''s perfect, thank you.',
  '2025-10-22 10:13:00+00',
  'system'
);

-- Turn 14: Assistant closes session
INSERT INTO sample_reflection_turns (
  reflection_id,
  phase_number,
  turn_index,
  role,
  content,
  created_at,
  source,
  model
) VALUES (
  'REFLECTION_ID',  -- ⚠️  REPLACE WITH ACTUAL UUID
  7,
  14,
  'assistant',
  'I''m so glad it feels right to you.

You took something that could have escalated into conflict and turned it into a clear, respectful message that protects both your needs and your kids'' sense of stability.

That''s powerful co-parenting.

Whenever you need support with another situation, I''m here.',
  '2025-10-22 10:14:00+00',
  'openai',
  'gpt-4o'
);

-- ============================================================================
-- STEP 3: CREATE PHASE METADATA
-- ============================================================================

INSERT INTO sample_reflection_phases (
  reflection_id,
  phase_number,
  phase_name,
  started_at,
  ended_at,
  turn_count,        -- Number of turns in this phase
  entry_reason,      -- Why this phase was entered
  exit_reason        -- Why this phase was completed
) VALUES
  ('REFLECTION_ID', 1, 'LET''S NAME IT',
   '2025-10-22 10:00:00+00', '2025-10-22 10:01:00+00',
   2,
   'Session start',
   'User named situation clearly - recurring pattern identified'),

  ('REFLECTION_ID', 2, 'WHAT''S BENEATH THAT?',
   '2025-10-22 10:01:00+00', '2025-10-22 10:03:00+00',
   2,
   'Transition from Phase 1',
   'User identified core feeling: disrespect, underlying devaluation'),

  ('REFLECTION_ID', 3, 'YOUR WHY',
   '2025-10-22 10:03:00+00', '2025-10-22 10:05:00+00',
   2,
   'Transition from Phase 2',
   'User connected to core why: mutual respect, healthy communication, protect children'),

  ('REFLECTION_ID', 4, 'STEP INTO YOUR CO-PARENT''S SHOES',
   '2025-10-22 10:05:00+00', '2025-10-22 10:07:30+00',
   2,
   'Transition from Phase 3',
   'User made authentic attempt: co-parent needs flexibility'),

  ('REFLECTION_ID', 5, 'SEE THROUGH YOUR CHILD''S EYES',
   '2025-10-22 10:07:30+00', '2025-10-22 10:10:00+00',
   2,
   'Transition from Phase 4',
   'User showed compassionate understanding: child needs consistency'),

  ('REFLECTION_ID', 6, 'EXPLORE ALIGNED OPTIONS',
   '2025-10-22 10:10:00+00', '2025-10-22 10:12:00+00',
   2,
   'Transition from Phase 5',
   'User selected Option 2 - message creation'),

  ('REFLECTION_ID', 7, 'CO-AUTHOR THE MESSAGE',
   '2025-10-22 10:12:00+00', '2025-10-22 10:14:00+00',
   2,
   'User requested message creation',
   'User accepted draft - session complete');

-- ============================================================================
-- STEP 4: INSERT PHASE 7 MESSAGE BUILD
-- ============================================================================

INSERT INTO sample_reflection_message_builds (
  reflection_id,
  phase_number,
  created_at,
  draft_stage,       -- Iteration number (1 = first draft)
  combined_draft,    -- The actual message text
  template_used,     -- Framework/template name
  final_sentiment,   -- Tone description
  is_final           -- true if user accepted this draft
) VALUES (
  'REFLECTION_ID',   -- ⚠️  REPLACE WITH ACTUAL UUID
  7,
  '2025-10-22 10:12:00+00',
  1,
  'Hi [Co-parent''s name],

I wanted to check in about our weekend schedule. I know life gets unpredictable and things come up — I totally get that flexibility is important.

That said, when the schedule changes last minute, it makes it hard for me to plan and I think it might create some confusion for the kids too.

Would you be open to giving me a heads-up when changes are needed? Even a day or two notice would make a big difference and help us both stay coordinated.

Thanks for hearing me.

— [Your name]',
  'CLEAR framework',
  'Respectful, flexible, solution-focused',
  true               -- User accepted this version
)
RETURNING id;

-- ============================================================================
-- VALIDATION QUERIES
-- ============================================================================

-- Run these queries after parsing to verify everything was inserted correctly

-- 1. Session Summary
SELECT
  r.title,
  r.phase_path,
  r.tags,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = r.id) as total_turns,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = r.id AND role = 'user') as user_turns,
  (SELECT COUNT(*) FROM sample_reflection_phases WHERE reflection_id = r.id) as phases_tracked
FROM sample_reflections r
WHERE r.id = 'REFLECTION_ID';  -- ⚠️  REPLACE WITH ACTUAL UUID

-- Expected: 14 total turns, 7 user turns, 7 phases tracked

-- 2. Phase Turn Count Verification
SELECT
  p.phase_number,
  p.turn_count as metadata_count,
  COUNT(t.id) as actual_turn_count
FROM sample_reflection_phases p
LEFT JOIN sample_reflection_turns t
  ON t.reflection_id = p.reflection_id AND t.phase_number = p.phase_number
WHERE p.reflection_id = 'REFLECTION_ID'  -- ⚠️  REPLACE WITH ACTUAL UUID
GROUP BY p.reflection_id, p.phase_number, p.turn_count
ORDER BY p.phase_number;

-- Expected: metadata_count should equal actual_turn_count for all phases

-- 3. Conversation Reconstruction
SELECT
  t.turn_index,
  '🌊 Phase ' || t.phase_number || ': ' || p.phase_name as phase,
  CASE WHEN t.role = 'user' THEN 'USER:' ELSE 'ASSISTANT:' END as speaker,
  LEFT(t.content, 80) || '...' as preview,
  CASE WHEN t.advance_decision THEN '▶️ ' || t.advance_reason ELSE '' END as transition
FROM sample_reflection_turns t
JOIN sample_reflection_phases p
  ON p.reflection_id = t.reflection_id AND p.phase_number = t.phase_number
WHERE t.reflection_id = 'REFLECTION_ID'  -- ⚠️  REPLACE WITH ACTUAL UUID
ORDER BY t.turn_index;

-- Expected: Should show full conversation flow with phase transitions marked

-- ============================================================================
-- END OF EXAMPLE
-- ============================================================================
