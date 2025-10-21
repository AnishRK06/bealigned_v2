-- Seed Phase 7 Content
-- Run this after adding governance columns to v3_vector tables

-- 1) Seed Phase 7 principle
INSERT INTO v3_vector.principles (
  title,
  body,
  tags,
  steward,
  status,
  version_tag,
  source_ref,
  embedding
)
VALUES (
  'Phase 7 – Integration and Co-creation',
  'Phase 7 is the integration and co-creation phase. Expression emerges through collaboration, not automation. Integrate, offer options, co-author, fit-check, contain. Deep Think Mode is available when complexity or emotion is high.',
  ARRAY['phase7', 'integration', 'expression'],
  'Trina',
  'approved',
  '2025-Q4',
  'trina-phase7-guidance',
  -- Placeholder embedding (1536 dimensions of zeros) - should be replaced with real embeddings
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
)
ON CONFLICT DO NOTHING;

-- 2) Seed Phase 7 flow nodes
INSERT INTO v3_vector.flows (
  flow_node,
  content,
  tags,
  phase,
  steward,
  status,
  version_tag,
  source_ref,
  embedding
)
VALUES
  (
    'phase_7_integrate',
    'Mirror earlier insights. Ask: "Before we express anything, what feels most important to carry forward right now?"',
    ARRAY['integrate', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_option_outward',
    'Offer CLEAR message to co-parent or child. Invite exploration.',
    ARRAY['option', 'outward', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_option_inward',
    'Offer mantra, anchor, or small ritual.',
    ARRAY['option', 'inward', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_option_complex',
    'Offer Deep Think Mode when emotion or complexity is high.',
    ARRAY['option', 'complex', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_coauthor',
    'Co-author the expression using the user''s own language. Use CLEAR only to polish for listener readiness.',
    ARRAY['coauthor', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_fitcheck',
    'Ask: "Does this sound like you? Would you like it softer or stronger?"',
    ARRAY['fitcheck', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_contain',
    'Close with calm containment. Example: "You do not have to send it today. Staying aligned with your why is enough."',
    ARRAY['contain', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  ),
  (
    'phase_7_deepthink',
    'Offer a 48-hour pause for a human-crafted Aligned Insight.',
    ARRAY['deepthink', 'safety', 'phase7'],
    'phase_7',
    'Trina',
    'approved',
    '2025-Q4',
    'trina-phase7-guidance',
    ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
  )
ON CONFLICT DO NOTHING;

-- 3) Seed example exemplar
INSERT INTO v3_vector.exemplars (
  phase,
  why,
  input_snippet,
  response_snippet,
  tags,
  steward,
  status,
  version_tag,
  source_ref,
  embedding
)
VALUES (
  'phase_7',
  'co-creation',
  'I think I need to tell my co-parent how upset I was about the schedule.',
  'Before we express anything, what feels most important to carry forward? Would you like to co-write a listener-ready draft together?',
  ARRAY['phase7', 'outward', 'message'],
  'Trina',
  'approved',
  '2025-Q4',
  'trina-phase7-guidance',
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
)
ON CONFLICT DO NOTHING;

-- 4) Verify Phase 7 content was inserted
SELECT
  'principles' as table_name,
  title as name,
  steward,
  status,
  array_to_string(tags, ', ') as tags
FROM v3_vector.principles
WHERE 'phase7' = ANY(tags)

UNION ALL

SELECT
  'flows' as table_name,
  flow_node as name,
  steward,
  status,
  array_to_string(tags, ', ') as tags
FROM v3_vector.flows
WHERE 'phase7' = ANY(tags)

UNION ALL

SELECT
  'exemplars' as table_name,
  why as name,
  steward,
  status,
  array_to_string(tags, ', ') as tags
FROM v3_vector.exemplars
WHERE 'phase7' = ANY(tags)

ORDER BY table_name, name;
