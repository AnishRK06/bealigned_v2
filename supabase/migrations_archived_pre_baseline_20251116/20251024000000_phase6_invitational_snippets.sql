-- Phase 6: Invitational Language Snippets
-- Emphasizes invitation over direction, user agency over prescriptive tasks

-- Three-Why Recap (using user's own language from earlier phases)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p6_why_recap_1',
 'Let me hold what matters: {parent_why}, what {coparent_pronoun} might need, and what {child_name} is navigating.',
 'choose', 'why_recap', ARRAY['phase6', 'three_why', 'user_language'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_why_recap_2',
 'You are carrying {parent_why}. {coparent_pronoun_cap} may be holding {coparent_why}. And {child_name} needs {child_why}.',
 'choose', 'why_recap', ARRAY['phase6', 'three_why', 'user_language'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Reflective Bridge (pause before options)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p6_bridge_invite_1',
 'A few possibilities are emerging:',
 'choose', 'bridge', ARRAY['phase6', 'invitation', 'gentle'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_bridge_invite_2',
 'From here, there are a few directions you could explore:',
 'choose', 'bridge', ARRAY['phase6', 'invitation', 'gentle'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Invitational Options (NOT prescriptive tasks)
-- Pattern: "One possibility might be..." / "You could explore..."
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
-- Outward/message options
('p6_option_outward_1',
 '**Outward**: One possibility might be reaching toward {coparent_name} — not to change {coparent_pronoun}, but to create a small opening for alignment around {child_name}.',
 'choose', 'option_invite', ARRAY['phase6', 'outward', 'invitation', 'coparent_message'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_option_outward_2',
 '**Outward**: You could explore drafting a listener-ready message — not to convince, but to create space for shared understanding around what {child_name} needs.',
 'choose', 'option_invite', ARRAY['phase6', 'outward', 'invitation', 'coparent_message'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),

-- Inward/anchor options
('p6_option_inward_1',
 '**Inward**: Another possibility would be creating a quiet anchor for yourself — a reminder of {parent_why} when things feel hard.',
 'choose', 'option_invite', ARRAY['phase6', 'inward', 'invitation', 'self_anchor'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_option_inward_2',
 '**Inward**: You could also hold this privately and develop a grounding phrase that keeps you aligned with your values, even when co-parenting feels misaligned.',
 'choose', 'option_invite', ARRAY['phase6', 'inward', 'invitation', 'self_anchor'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),

-- Boundary/pause options
('p6_option_boundary_1',
 '**Pause**: Or you might simply sit with this clarity for now — there is no urgency to act.',
 'choose', 'option_invite', ARRAY['phase6', 'boundary', 'invitation', 'containment'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Lens Tie (connect back to three lenses)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p6_lens_tie_1',
 'Each path honors what you need, what {coparent_pronoun} might need, and what {child_name} hopes for.',
 'choose', 'lens_tie', ARRAY['phase6', 'three_lens', 'integration'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_lens_tie_2',
 'No matter which direction calls to you, all of them protect {child_name} and keep you grounded in alignment.',
 'choose', 'lens_tie', ARRAY['phase6', 'three_lens', 'child_centered'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Re-engagement (invite user to choose)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p6_reengage_1',
 'Which of these feels most aligned with where you are right now?',
 'choose', 'reengage', ARRAY['phase6', 'choice', 'invitation'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_reengage_2',
 'What direction feels right for you?',
 'choose', 'reengage', ARRAY['phase6', 'choice', 'gentle'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Confirm Why (short acknowledgment before options)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p6_confirm_why_1',
 'Staying connected to these whys matters.',
 'choose', 'confirm_why', ARRAY['phase6', 'affirmation'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p6_confirm_why_2',
 'This grounding will guide whatever comes next.',
 'choose', 'confirm_why', ARRAY['phase6', 'affirmation', 'grounding'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));
