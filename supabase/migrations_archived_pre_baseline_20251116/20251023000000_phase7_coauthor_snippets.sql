-- Phase 7: Co-Author Your CLEAR Message
-- Flow snippets for co-authoring pattern (NO filler templates - user language only)

-- Three-why recap (short)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_why_recap_1',
 'Let me hold what matters: your why, their why, and what your child needs.',
 'message', 'p7_why_recap', ARRAY['phase7', 'recap', 'tone:grounded'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Outward path seed (co-parent message)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_seed_outward_1',
 'Here is a first pass using your words. We will polish together:',
 'message', 'p7_seed_outward', ARRAY['phase7', 'outward', 'seed', 'tone:warm'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Inward path seed (mantra/anchor)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_seed_inward_1',
 'A quiet anchor for you, in your own words:',
 'message', 'p7_seed_inward', ARRAY['phase7', 'inward', 'seed', 'tone:soft'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Listener readiness polish
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_listener_ready_1',
 'I kept the language simple and ownership-based so it can be heard without blame.',
 'message', 'p7_listener_ready', ARRAY['phase7', 'polish', 'listener_ready'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p7_listener_ready_2',
 'I focused on shared goals for your child rather than past conflicts.',
 'message', 'p7_listener_ready', ARRAY['phase7', 'polish', 'listener_ready', 'child_centered'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Fit-check (co-authoring invitation)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_fitcheck_1',
 'Does this sound like you? Would you like it softer or stronger?',
 'message', 'p7_fitcheck', ARRAY['phase7', 'fitcheck', 'invite_edit'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p7_fitcheck_2',
 'How does this feel? We can adjust the tone or simplify the ask.',
 'message', 'p7_fitcheck', ARRAY['phase7', 'fitcheck', 'invite_edit'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Containment close
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_contain_1',
 'You do not have to send this today. Staying aligned with your why is enough.',
 'message', 'p7_contain', ARRAY['phase7', 'containment', 'tone:grounded'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p7_contain_2',
 'There is no rush. You can sit with this draft and send it when it feels right.',
 'message', 'p7_contain', ARRAY['phase7', 'containment', 'tone:soft'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Deep Think option
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_deepthink_offer_1',
 'If this still feels big, we can pause here and I can queue a human-crafted Aligned Insight within 48 hours.',
 'message', 'p7_deepthink_offer', ARRAY['phase7', 'deepthink'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));

-- Missing language collection (when user hasn''t provided enough)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES
('p7_collect_language_1',
 'Before I draft, what specific ask would you like to make? Keep it simple and small.',
 'message', 'p7_collect', ARRAY['phase7', 'collect', 'outward'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)),
('p7_collect_language_2',
 'What phrase helps you stay grounded when things feel hard? A short sentence in your own words.',
 'message', 'p7_collect', ARRAY['phase7', 'collect', 'inward'], 'Trina', 'approved', '2025-Q4',
 ARRAY_FILL(0::float, ARRAY[1536])::vector(1536));
