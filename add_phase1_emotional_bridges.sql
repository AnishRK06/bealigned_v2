-- Phase 1→2 Emotional Bridge Snippets
-- These provide guidance to the AI for naturally transitioning when emotional weight is detected
-- Aligned with BeH2O principle: "Containment before curiosity"

-- Bridge 1: Direct emotional invitation (highest priority)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES (
  'p1_bridge_emotional_1',
  'You''ve named something really heavy. When you sit with all of that, what feelings show up for you?',
  'issue',
  'bridge',
  ARRAY['emotional_weight', 'phase_transition', 'feelings_bridge', 'containment_to_curiosity'],
  'claude',
  'approved',
  '2025-Q4',
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
);

-- Bridge 2: Gentle weight acknowledgment
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES (
  'p1_bridge_emotional_2',
  'As you hold that weight, what are you feeling?',
  'issue',
  'bridge',
  ARRAY['emotional_weight', 'phase_transition', 'feelings_bridge'],
  'claude',
  'approved',
  '2025-Q4',
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
);

-- Bridge 3: Present-focused invitation
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES (
  'p1_bridge_emotional_3',
  'What''s alive in you when you name that?',
  'issue',
  'bridge',
  ARRAY['emotional_weight', 'phase_transition', 'feelings_bridge', 'present_focus'],
  'claude',
  'approved',
  '2025-Q4',
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
);

-- Bridge 4: Caring acknowledgment
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES (
  'p1_bridge_emotional_4',
  'You care a lot here. As you sit with that, what feeling is present?',
  'issue',
  'bridge',
  ARRAY['emotional_weight', 'phase_transition', 'feelings_bridge', 'validation'],
  'claude',
  'approved',
  '2025-Q4',
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
);

-- Bridge 5: Slowing down invitation
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, embedding)
VALUES (
  'p1_bridge_emotional_5',
  'Let''s slow down for a moment. What''s beneath that?',
  'issue',
  'bridge',
  ARRAY['emotional_weight', 'phase_transition', 'feelings_bridge', 'pacing'],
  'claude',
  'approved',
  '2025-Q4',
  ARRAY_FILL(0::float, ARRAY[1536])::vector(1536)
);

-- Verification query
SELECT
  flow_node,
  phase,
  kind,
  content,
  tags,
  steward,
  status
FROM v3_vector.flows
WHERE phase = 'issue'
  AND kind = 'bridge'
  AND 'feelings_bridge' = ANY(tags)
ORDER BY flow_node;
