-- =====================================================
-- Extend v3_vector.flows for Data-Driven Behavior (FINAL FIX)
-- =====================================================
-- This version handles the NOT NULL constraint on embedding column

-- Step 1: Make embedding nullable temporarily (if not already)
ALTER TABLE v3_vector.flows
  ALTER COLUMN embedding DROP NOT NULL;

-- Step 2: Add new columns to flows table
ALTER TABLE v3_vector.flows
  ADD COLUMN IF NOT EXISTS kind text,
  ADD COLUMN IF NOT EXISTS weight numeric DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS vars text[] DEFAULT '{}';

-- Step 3: Add helpful indexes
CREATE INDEX IF NOT EXISTS idx_v3_flows_kind ON v3_vector.flows(kind);
CREATE INDEX IF NOT EXISTS idx_v3_flows_phase_kind ON v3_vector.flows(phase, kind);
CREATE INDEX IF NOT EXISTS idx_v3_flows_status_kind ON v3_vector.flows(status, kind) WHERE status = 'approved';

-- Step 4: Add comments for documentation
COMMENT ON COLUMN v3_vector.flows.kind IS 'Type of flow snippet: ack, bridge, contain, nudge, prompt';
COMMENT ON COLUMN v3_vector.flows.weight IS 'Boost weight for scoring (higher = more likely to be selected)';
COMMENT ON COLUMN v3_vector.flows.vars IS 'Variable placeholders in content (e.g., {value}, {feeling}, {childName})';

-- =====================================================
-- Seed Initial Flow Snippets
-- =====================================================

DO $$
BEGIN
  -- Only seed if we haven't already
  IF NOT EXISTS (SELECT 1 FROM v3_vector.flows WHERE flow_node = 'ack_care') THEN

    -- Phase 1 (Issue) - Acknowledgments
    INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, embedding)
    VALUES
    ('ack_care', 'I can hear how much you care.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('ack_brought', 'Thanks for bringing this here.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('ack_pause', 'You are already doing something important by pausing with it.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('ack_showed', 'You showed up. That matters.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 0.8, NULL);

    -- Phase 1 → Phase 2 Bridges
    INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, embedding)
    VALUES
    ('bridge_lands', 'You named what matters. Before we go deeper, notice how that lands.', 'issue', 'bridge', array['phase_transition','feelings'], 'Trina', 'approved', '2025-Q1', 1.2, NULL),
    ('bridge_feeling', 'You care a lot here. When you hold that, what feeling shows up?', 'issue', 'bridge', array['phase_transition','feelings'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('bridge_slow', 'Let us slow down for a moment. As you sit with that, what feeling is present?', 'issue', 'bridge', array['phase_transition','feelings'], 'Trina', 'approved', '2025-Q1', 1.0, NULL);

    -- Phase 1 - Containment (when user signals closure)
    INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, embedding)
    VALUES
    ('contain_enough', 'That is enough for now. Naming it matters.', 'issue', 'contain', array['containment','closure'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('contain_holding', 'You are holding a lot right now. Just naming it is meaningful.', 'issue', 'contain', array['containment','closure'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('contain_clear', 'You have made this clear. That clarity itself is powerful.', 'issue', 'contain', array['containment','closure'], 'Trina', 'approved', '2025-Q1', 1.0, NULL);

    -- Phase 2 (Feelings) - Child-Impact Nudge
    INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, vars, embedding)
    VALUES
    ('nudge_child_energy', 'As you notice that feeling, how might that energy show up for {childName}?', 'feelings', 'nudge', array['child_impact','gentle'], 'Trina', 'approved', '2025-Q1', 1.0, array['childName'], NULL),
    ('nudge_child_see', 'When you are feeling this way, what might {childName} be noticing?', 'feelings', 'nudge', array['child_impact','gentle'], 'Trina', 'approved', '2025-Q1', 1.0, array['childName'], NULL),
    ('nudge_child_impact', 'How do you imagine this feeling might touch your relationship with {childName}?', 'feelings', 'nudge', array['child_impact','gentle'], 'Trina', 'approved', '2025-Q1', 0.9, array['childName'], NULL);

    -- Phase 2 (Feelings) - Gentle Depth Prompts
    INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, embedding)
    VALUES
    ('prompt_beneath', 'Sometimes when we feel unseen, there is sadness or worry underneath. What else might be present?', 'feelings', 'prompt', array['depth','gentle'], 'Trina', 'approved', '2025-Q1', 1.0, NULL),
    ('prompt_layers', 'Anger often covers hurt, control can mask fear. What is beneath this for you?', 'feelings', 'prompt', array['depth','gentle'], 'Trina', 'approved', '2025-Q1', 1.0, NULL);

    -- Default fallback prompts for each phase
    INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, embedding)
    VALUES
    ('default_prompt_issue', 'Tell me more about what is sticking with you.', 'issue', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL),
    ('default_prompt_feelings', 'What feelings are present as you sit with this?', 'feelings', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL),
    ('default_prompt_why', 'What feels most important to you about this?', 'why', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL),
    ('default_prompt_perspective', 'How might your co-parent see this situation?', 'perspective', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL),
    ('default_prompt_options', 'What options feel aligned with everyone''s needs?', 'options', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL),
    ('default_prompt_choose', 'Which path feels right for you?', 'choose', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL),
    ('default_prompt_message', 'Let us work together to express what you want to communicate.', 'message', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5, NULL);

    RAISE NOTICE 'Flow snippets seeded successfully';
  ELSE
    RAISE NOTICE 'Flow snippets already exist - skipping seed';
  END IF;
END $$;

-- =====================================================
-- Verification
-- =====================================================

DO $$
BEGIN
  RAISE NOTICE 'v3_vector.flows extended successfully';
  RAISE NOTICE 'Flow snippets count: %', (
    SELECT COUNT(*) FROM v3_vector.flows WHERE kind IS NOT NULL
  );
  RAISE NOTICE 'Breakdown by kind: %', (
    SELECT json_object_agg(kind, cnt)
    FROM (
      SELECT kind, COUNT(*) AS cnt
      FROM v3_vector.flows
      WHERE kind IS NOT NULL
      GROUP BY kind
    ) sub
  );
  RAISE NOTICE 'Rows with NULL embeddings: %', (
    SELECT COUNT(*) FROM v3_vector.flows WHERE embedding IS NULL
  );
END $$;

-- =====================================================
-- IMPORTANT: Generate Embeddings
-- =====================================================
-- The lean v3 flow snippets have been inserted with NULL embeddings.
-- These snippets are selected by kind/phase/tags, not semantic search,
-- so NULL embeddings are acceptable for now.
--
-- If you want to enable semantic search on these snippets later,
-- generate embeddings using your embedding generation system.
--
-- For now, the data-driven composer works purely on:
-- - kind (ack, bridge, contain, nudge, prompt)
-- - phase match
-- - tag filtering
-- - weight-based scoring
-- =====================================================
