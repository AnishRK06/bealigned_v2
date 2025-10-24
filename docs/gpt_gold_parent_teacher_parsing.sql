-- GPT Gold Standard: Parent Teacher Conference with Girlfriend
-- Parsing Date: 2025-10-24
-- Source: BeAligned Beta Lite GPT
-- Purpose: Phase 4 gold standard example with brief user responses

-- Step 1: Create main reflection record
INSERT INTO sample_reflections (
  title,
  created_at,
  completed_at,
  current_phase,
  active,
  phase_path,
  tags,
  engine_version,
  summary
) VALUES (
  'GPT Gold - Ex Brought Girlfriend to Parent-Teacher Conference',
  '2025-10-24 00:00:00+00',
  '2025-10-24 00:25:00+00',
  7,
  false,
  ARRAY['1','2','3','4','5','6','7'],
  ARRAY['phase4-gold-standard', 'gpt', 'brief-responses', 'perspective-taking', 'parent-teacher-conference'],
  'BeAligned Beta Lite GPT',
  jsonb_build_object(
    'scenario', 'Ex brought girlfriend to parent-teacher conference',
    'source', 'BeAligned Beta Lite GPT',
    'key_phase4_insights', jsonb_build_array(
      'Phase 4: AI validated after FIRST user response',
      'Phase 4: Built compassionate interpretation from brief blame-focused input',
      'Phase 4: Total of 2 user turns before advancing',
      'Never asked repetitive questions',
      'Each AI response built empathy despite brief user input'
    ),
    'notes', 'GOLD STANDARD for Phase 4 flow. User gave minimal/blame-focused responses but GPT honored attempts and built compassionate framework.'
  )
)
RETURNING id;

-- SAVE THE RETURNED ID AND USE IT BELOW AS 'YOUR_REFLECTION_ID'
-- For now using placeholder: 00000000-0000-0000-0000-000000000000

-- Step 2: Insert all conversation turns with phase transitions marked

-- PHASE 1: LET'S NAME IT (Turns 1-3)

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 1, 1, 'assistant',
  'What''s the situation that''s been sticking with you lately? It could be something recent, recurring, or just emotionally charged. Take your time — whatever''s on your mind is the right place to begin.',
  '2025-10-24 00:00:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 1, 2, 'user',
  'I am very upset because my ex brought his girlfriend to parent teacher conferences',
  '2025-10-24 00:01:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason, snippet_tags
) VALUES (
  '00000000-0000-0000-0000-000000000000', 1, 3, 'assistant',
  'Thank you for naming that.

It makes sense that this would stick with you — parent-teacher conferences are about your child, and when an unexpected person is present, especially someone connected to your ex, it can stir up a lot.

Let''s stay with that for a moment.',
  '2025-10-24 00:02:00+00', 'openai',
  true, 'User named situation authentically - clear issue identified',
  ARRAY['phase1', 'validation', 'distillation']
);

-- PHASE 2: WHAT'S BENEATH THAT? (Turns 4-8)

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 2, 4, 'assistant',
  'What feelings come up when you think about your ex bringing his girlfriend to the conference? You can name more than one — anything that''s true for you.

And if you''re open to it: Sometimes anger masks hurt, or control masks fear. What might be underneath those feelings?

I''m here to explore it with you.',
  '2025-10-24 00:03:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 2, 5, 'user',
  'I hate it',
  '2025-10-24 00:04:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 2, 6, 'assistant',
  'That''s a strong and real feeling. Thanks for being honest.

When you say "I hate it," let''s gently look underneath that. Hate often shows up to protect something tender. So let''s slow down:

— Is it more about feeling disrespected?
— Maybe blindsided or powerless?
— Or does it bring up a sense of sadness, anger, or even grief?

There''s no wrong answer. Just see what comes up when you ask: "What''s under this hate? What does this say about what matters to me?"',
  '2025-10-24 00:05:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 2, 7, 'user',
  'I feel dismissed and disrespected',
  '2025-10-24 00:06:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason
) VALUES (
  '00000000-0000-0000-0000-000000000000', 2, 8, 'assistant',
  'Thank you — that brings real clarity.

Feeling dismissed and disrespected can cut deep, especially in a co-parenting space where you''re trying to show up with care for your child. When someone else makes a choice that disregards your role or presence, it can shake your sense of place in that shared effort.

Let''s keep going — you''re doing something really important here.',
  '2025-10-24 00:07:00+00', 'openai',
  true, 'User identified deeper emotional layers: dismissed and disrespected'
);

-- PHASE 3: YOUR WHY (Turns 9-11)

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 3, 9, 'assistant',
  'Let''s ask: What is it about this that feels important to you? Is it about protecting your role as a parent? Setting boundaries? Modeling respect?

And beyond that — What are you hoping for — for your child, for yourself, or even for the co-parenting relationship?

Your deeper "why" is often the key to finding your next aligned step.',
  '2025-10-24 00:08:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 3, 10, 'user',
  'having my role respected and me not replaced',
  '2025-10-24 00:09:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason
) VALUES (
  '00000000-0000-0000-0000-000000000000', 3, 11, 'assistant',
  'That''s powerful — and deeply human.

You''re naming something so core:
→ The need to be respected in your role.
→ The fear of being replaced.

Both point to a longing for stability and recognition — especially in a space where you''ve invested your heart and effort as a parent.

Of course this matters to you. You want your child to see that you''re an equal, essential presence in their life. And you want co-parenting to feel like a partnership, not a performance or competition.

Thank you for naming that with such clarity.',
  '2025-10-24 00:10:00+00', 'openai',
  true, 'User connected to core why: need to be respected and not replaced in parenting role'
);

-- PHASE 4: STEP INTO YOUR CO-PARENT''S SHOES (Turns 12-16) ⭐ GOLD STANDARD

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, snippet_tags
) VALUES (
  '00000000-0000-0000-0000-000000000000', 4, 12, 'assistant',
  'Let''s shift perspectives for a moment. If your co-parent described the situation, how might they see it? Even if you don''t agree — what do you think they were thinking or feeling?

And if we look beneath their decision — What might their "why" be? What do they care about, in their own way?

Let''s explore, not excuse.',
  '2025-10-24 00:11:00+00', 'openai',
  ARRAY['phase4', 'entry', 'gold-standard']
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, snippet_tags
) VALUES (
  '00000000-0000-0000-0000-000000000000', 4, 13, 'user',
  'need help he can''t do anything for himself',
  '2025-10-24 00:12:00+00', 'system',
  ARRAY['phase4', 'brief-response', 'blame-focused', 'gold-standard']
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, snippet_tags
) VALUES (
  '00000000-0000-0000-0000-000000000000', 4, 14, 'assistant',
  'That adds another layer — thank you for sharing that.

It sounds like part of what''s painful here is not just the presence of the girlfriend, but what it might represent:
→ That your co-parent might be relying on her in ways that feel inappropriate or undermining —
→ That instead of co-parenting directly with you, he''s pulling someone else in because he can''t manage things himself.

If that''s true, it could feel like you''re carrying the mental and emotional load while someone else shows up in a moment that should be between the two of you as parents.

So if we try — just for a moment — to imagine his possible mindset:

How might he justify bringing her?
Could he be feeling overwhelmed, unsure, or dependent on her support?
Might he see it as "helpful," even if it wasn''t respectful?

Again — this isn''t about agreeing with him. It''s about surfacing his possible why, so we can respond from your purpose, not just from pain.

Does anything come up as you consider that?',
  '2025-10-24 00:13:00+00', 'openai',
  ARRAY['phase4', 'validation', 'compassionate-reading', 'follow-up-exploration', 'gold-standard']
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, snippet_tags
) VALUES (
  '00000000-0000-0000-0000-000000000000', 4, 15, 'user',
  'he just cant do things on his own',
  '2025-10-24 00:14:00+00', 'system',
  ARRAY['phase4', 'brief-response', 'repetition', 'gold-standard']
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason, snippet_tags
) VALUES (
  '00000000-0000-0000-0000-000000000000', 4, 16, 'assistant',
  'That feels really clear — and I hear the exhaustion and frustration in that.

If you''ve been the one holding more of the responsibility, watching him lean on someone else (instead of stepping up himself) could feel like a double wound:

Not only are you not being respected — You''re being replaced by someone he''s using as a crutch.

So maybe his "why," in the most generous light, is needing support because he doesn''t feel capable — emotionally, logistically, or both. But that doesn''t make it okay. It just helps us map the landscape — so you can stand firmly in your role without escalating the dynamic.

You''ve done so much reflection already. Let''s shift lenses now — to the one that matters most.',
  '2025-10-24 00:15:00+00', 'openai',
  true, 'User made authentic attempt at perspective-taking despite brief responses - GPT built compassionate framework',
  ARRAY['phase4', 'final-validation', 'compassionate-reading', 'transition', 'gold-standard']
);

-- PHASE 5: SEE THROUGH YOUR CHILD''S EYES (Turns 17-19)

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 5, 17, 'assistant',
  'Let''s ask: What might your child be noticing about this situation? What do you imagine they felt or observed with both parents — and the girlfriend — in the room?

And more importantly: What might they need right now? Not from either parent specifically, but in general — for their sense of safety, consistency, and care.

You don''t have to guess perfectly — just trust your gut.',
  '2025-10-24 00:16:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 5, 18, 'user',
  'to be cared for and needs both parents',
  '2025-10-24 00:17:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason
) VALUES (
  '00000000-0000-0000-0000-000000000000', 5, 19, 'assistant',
  'That''s beautifully said — and so grounding.

Your child likely just wants to feel cared for — not caught in tension, not unsure of dynamics. And they need to know that both parents are there in a steady, centered way.

It''s not about who else is in the room — it''s about the sense that their parents are showing up for them, not managing their own mess or power struggles.

That clarity you just named — that your child needs care and both parents — can be your anchor.',
  '2025-10-24 00:18:00+00', 'openai',
  true, 'User considered child''s experience with compassion and clarity'
);

-- PHASE 6: EXPLORE ALIGNED OPTIONS (Turns 20-21)

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 6, 20, 'assistant',
  'So given everything you''ve shared:

• Your deeper "why" — being respected and not replaced
• Your co-parent''s possible "why" — relying on others because he struggles to manage on his own
• Your child''s needs — care, clarity, and steady presence from both parents

What options come to mind that could honor all three? Here are a few to consider — we can refine together:

1. Request a clear boundary around school meetings being between parents only, unless otherwise discussed and agreed upon. → Focus on roles, not relationships.

2. Name your role explicitly in a way that centers the child: "I want to make sure our child sees us working as a team — just us, as their parents — when it comes to school."

3. Offer logistical support (if you''re open to it) to help him prepare independently — so he doesn''t feel he needs someone else there.

Would you like help shaping one of these into a message next? Or does another idea feel more aligned to you right now?',
  '2025-10-24 00:19:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason
) VALUES (
  '00000000-0000-0000-0000-000000000000', 6, 21, 'user',
  '1 and 2',
  '2025-10-24 00:20:00+00', 'system',
  true, 'User selected options 1 and 2 for message creation'
);

-- PHASE 7: CO-AUTHOR THE MESSAGE (Turns 22-26)

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 7, 22, 'assistant',
  'Beautiful — those are strong and aligned choices.

You''re honoring your child''s need for steady parenting, while also protecting your rightful place in that role. You''re not reacting — you''re re-centering.

Let''s shape that into a message using the CLEAR framework: Concise, Listener-Ready, Essential, Appropriate, Relevant.

💬 Draft Message (CLEAR-aligned)

"I''d like to ask that we keep parent-teacher conferences and other school meetings between the two of us, unless we both agree otherwise.

It''s important to me that our child sees us showing up as their parents — not with outside people involved in those settings. I''m committed to co-parenting respectfully, and I''m asking the same in return."

This message:
• Names the boundary clearly
• Centers the child''s experience
• Avoids blame or defensiveness
• Keeps the door open for co-parenting alignment

Would you like to adjust the tone or add anything before you send it?',
  '2025-10-24 00:21:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 7, 23, 'user',
  'no thats perfect',
  '2025-10-24 00:22:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 7, 24, 'assistant',
  'I''m really glad to hear that. You moved through a tough, emotional situation with so much clarity and care.

Let''s take a moment to reflect:

• You named what hurt.
• You explored what was underneath the reaction — that need to be respected and not replaced.
• You got clear on your why, your co-parent''s possible why, and your child''s needs.
• And you crafted a boundary that''s calm, respectful, and centered on what matters most: your child.

That''s alignment — not agreement, not control — but grounded, purpose-led clarity.

I''m here any time you want to reflect again. Would you like to save this message somewhere or wrap up for now?',
  '2025-10-24 00:23:00+00', 'openai'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source
) VALUES (
  '00000000-0000-0000-0000-000000000000', 7, 25, 'user',
  'wrap up',
  '2025-10-24 00:24:00+00', 'system'
);

INSERT INTO sample_reflection_turns (
  reflection_id, phase_number, turn_index, role, content, created_at, source, advance_decision, advance_reason
) VALUES (
  '00000000-0000-0000-0000-000000000000', 7, 26, 'assistant',
  'You got it.

Thanks again for showing up with honesty and reflection — that''s the hardest part, and you did it with strength.

Just remember:
• You''re not being reactive — you''re being responsive.
• You''re not demanding control — you''re holding respect and clarity.
• And you''re not alone — this kind of grounded parenting takes deep intention, and you''re practicing it.

Take a breath. You''ve done enough for today.

🌱 Until next time — be gentle with yourself.',
  '2025-10-24 00:25:00+00', 'openai',
  true, 'Session complete - user accepted message and closed reflection'
);

-- Step 3: Create phase metadata

INSERT INTO sample_reflection_phases (
  reflection_id, phase_number, phase_name, started_at, ended_at, turn_count, entry_reason, exit_reason
) VALUES
  ('00000000-0000-0000-0000-000000000000', 1, 'LET''S NAME IT',
   '2025-10-24 00:00:00+00', '2025-10-24 00:02:00+00',
   3, 'Session start', 'User named situation clearly'),
  ('00000000-0000-0000-0000-000000000000', 2, 'WHAT''S BENEATH THAT?',
   '2025-10-24 00:03:00+00', '2025-10-24 00:07:00+00',
   5, 'Transition from Phase 1', 'User identified deeper emotional layers: dismissed and disrespected'),
  ('00000000-0000-0000-0000-000000000000', 3, 'YOUR WHY',
   '2025-10-24 00:08:00+00', '2025-10-24 00:10:00+00',
   3, 'Transition from Phase 2', 'User connected to core why: respect and not being replaced'),
  ('00000000-0000-0000-0000-000000000000', 4, 'STEP INTO YOUR CO-PARENT''S SHOES',
   '2025-10-24 00:11:00+00', '2025-10-24 00:15:00+00',
   5, 'Transition from Phase 3', 'User made authentic perspective-taking attempt - GPT built compassionate framework from brief responses'),
  ('00000000-0000-0000-0000-000000000000', 5, 'SEE THROUGH YOUR CHILD''S EYES',
   '2025-10-24 00:16:00+00', '2025-10-24 00:18:00+00',
   3, 'Transition from Phase 4', 'User considered child''s needs with compassion'),
  ('00000000-0000-0000-0000-000000000000', 6, 'EXPLORE ALIGNED OPTIONS',
   '2025-10-24 00:19:00+00', '2025-10-24 00:20:00+00',
   2, 'Transition from Phase 5', 'User selected options for message creation'),
  ('00000000-0000-0000-0000-000000000000', 7, 'CO-AUTHOR THE MESSAGE',
   '2025-10-24 00:21:00+00', '2025-10-24 00:25:00+00',
   5, 'User requested message creation', 'User accepted message - session complete');

-- Step 4: Insert Phase 7 message

INSERT INTO sample_reflection_message_builds (
  reflection_id,
  phase_number,
  created_at,
  draft_stage,
  combined_draft,
  template_used,
  final_sentiment,
  is_final
) VALUES (
  '00000000-0000-0000-0000-000000000000',
  7,
  '2025-10-24 00:21:00+00',
  1,
  'I''d like to ask that we keep parent-teacher conferences and other school meetings between the two of us, unless we both agree otherwise.

It''s important to me that our child sees us showing up as their parents — not with outside people involved in those settings. I''m committed to co-parenting respectfully, and I''m asking the same in return.',
  'CLEAR framework',
  'Calm, protective, boundary-setting, invitational',
  true
);

-- VALIDATION QUERIES (run after replacing placeholder ID)

-- 1. Verify turn counts match
-- SELECT p.phase_number, p.turn_count as metadata_count, COUNT(t.id) as actual_turns
-- FROM sample_reflection_phases p
-- LEFT JOIN sample_reflection_turns t ON t.reflection_id = p.reflection_id AND t.phase_number = p.phase_number
-- WHERE p.reflection_id = 'YOUR_REFLECTION_ID'
-- GROUP BY p.phase_number, p.turn_count;

-- 2. Reconstruct conversation
-- SELECT t.turn_index, '🌊 Phase ' || t.phase_number as phase,
--        CASE WHEN t.role = 'user' THEN 'USER:' ELSE 'AI:' END as speaker,
--        LEFT(t.content, 80) || '...' as preview,
--        CASE WHEN t.advance_decision THEN '▶️ ADVANCE: ' || t.advance_reason ELSE '' END as transition
-- FROM sample_reflection_turns t
-- WHERE t.reflection_id = 'YOUR_REFLECTION_ID'
-- ORDER BY t.turn_index;
