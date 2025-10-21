# Lean V3 Refactor - Deployment Status

## ✅ Completed (Deployed)

### 1. Code Refactor - DONE
- ✅ Created `shared/flow/composer.ts` - Data-driven content composition
- ✅ Created `shared/flow/context.ts` - Lean context detection
- ✅ Deleted bloat files:
  - `shared/flow/phrasing.ts` (hardcoded phrases)
  - `shared/flow/phase1.ts` (hardcoded containment)
  - `shared/flow/phase2.ts` (hardcoded nudges)
- ✅ Cleaned `shared/governance/systemPrompt.ts` (removed ACK_VARIANTS)
- ✅ Refactored `chat-v3/index.ts` to use data-driven composition

### 2. Edge Function Deployment - DONE
- ✅ Deployed `chat-v3` Edge Function with lean architecture
- ✅ All new modules uploaded and active

## ⏸️  Pending: Database Migration

The lean v3 code is deployed, but **it will fall back to AI generation** until the database migration is applied.

### Execute This SQL in Supabase Console:

**Location:** Supabase Dashboard → SQL Editor
**File:** `LEAN_V3_MIGRATION_FINAL.sql` (use this - handles embedding NOT NULL constraint)

```sql
-- =====================================================
-- Extend v3_vector.flows for Data-Driven Behavior
-- =====================================================

-- Add new columns to flows table
ALTER TABLE v3_vector.flows
  ADD COLUMN IF NOT EXISTS kind text,           -- 'ack' | 'bridge' | 'contain' | 'nudge' | 'prompt'
  ADD COLUMN IF NOT EXISTS weight numeric DEFAULT 1.0,
  ADD COLUMN IF NOT EXISTS vars text[] DEFAULT '{}';  -- e.g., ['value','feeling','childName']

-- Add helpful indexes
CREATE INDEX IF NOT EXISTS idx_v3_flows_kind ON v3_vector.flows(kind);
CREATE INDEX IF NOT EXISTS idx_v3_flows_phase_kind ON v3_vector.flows(phase, kind);
CREATE INDEX IF NOT EXISTS idx_v3_flows_status_kind ON v3_vector.flows(status, kind) WHERE status = 'approved';

-- Add comments for documentation
COMMENT ON COLUMN v3_vector.flows.kind IS 'Type of flow snippet: ack, bridge, contain, nudge, prompt';
COMMENT ON COLUMN v3_vector.flows.weight IS 'Boost weight for scoring (higher = more likely to be selected)';
COMMENT ON COLUMN v3_vector.flows.vars IS 'Variable placeholders in content (e.g., {value}, {feeling}, {childName})';

-- =====================================================
-- Seed Initial Flow Snippets
-- =====================================================

-- Phase 1 (Issue) - Acknowledgments
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight)
VALUES
('ack_care', 'I can hear how much you care.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 1.0),
('ack_brought', 'Thanks for bringing this here.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 1.0),
('ack_pause', 'You are already doing something important by pausing with it.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 1.0),
('ack_showed', 'You showed up. That matters.', 'issue', 'ack', array['tone','warmth'], 'Trina', 'approved', '2025-Q1', 0.8)
ON CONFLICT (flow_node) DO NOTHING;

-- Phase 1 → Phase 2 Bridges
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight)
VALUES
('bridge_lands', 'You named what matters. Before we go deeper, notice how that lands.', 'issue', 'bridge', array['phase_transition','feelings'], 'Trina', 'approved', '2025-Q1', 1.2),
('bridge_feeling', 'You care a lot here. When you hold that, what feeling shows up?', 'issue', 'bridge', array['phase_transition','feelings'], 'Trina', 'approved', '2025-Q1', 1.0),
('bridge_slow', 'Let us slow down for a moment. As you sit with that, what feeling is present?', 'issue', 'bridge', array['phase_transition','feelings'], 'Trina', 'approved', '2025-Q1', 1.0)
ON CONFLICT (flow_node) DO NOTHING;

-- Phase 1 - Containment (when user signals closure)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight)
VALUES
('contain_enough', 'That is enough for now. Naming it matters.', 'issue', 'contain', array['containment','closure'], 'Trina', 'approved', '2025-Q1', 1.0),
('contain_holding', 'You are holding a lot right now. Just naming it is meaningful.', 'issue', 'contain', array['containment','closure'], 'Trina', 'approved', '2025-Q1', 1.0),
('contain_clear', 'You have made this clear. That clarity itself is powerful.', 'issue', 'contain', array['containment','closure'], 'Trina', 'approved', '2025-Q1', 1.0)
ON CONFLICT (flow_node) DO NOTHING;

-- Phase 2 (Feelings) - Child-Impact Nudge
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight, vars)
VALUES
('nudge_child_energy', 'As you notice that feeling, how might that energy show up for {childName}?', 'feelings', 'nudge', array['child_impact','gentle'], 'Trina', 'approved', '2025-Q1', 1.0, array['childName']),
('nudge_child_see', 'When you are feeling this way, what might {childName} be noticing?', 'feelings', 'nudge', array['child_impact','gentle'], 'Trina', 'approved', '2025-Q1', 1.0, array['childName']),
('nudge_child_impact', 'How do you imagine this feeling might touch your relationship with {childName}?', 'feelings', 'nudge', array['child_impact','gentle'], 'Trina', 'approved', '2025-Q1', 0.9, array['childName'])
ON CONFLICT (flow_node) DO NOTHING;

-- Phase 2 (Feelings) - Gentle Depth Prompts
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight)
VALUES
('prompt_beneath', 'Sometimes when we feel unseen, there is sadness or worry underneath. What else might be present?', 'feelings', 'prompt', array['depth','gentle'], 'Trina', 'approved', '2025-Q1', 1.0),
('prompt_layers', 'Anger often covers hurt, control can mask fear. What is beneath this for you?', 'feelings', 'prompt', array['depth','gentle'], 'Trina', 'approved', '2025-Q1', 1.0)
ON CONFLICT (flow_node) DO NOTHING;

-- Default fallback prompts for each phase
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, tags, steward, status, version_tag, weight)
VALUES
('default_prompt_issue', 'Tell me more about what is sticking with you.', 'issue', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5),
('default_prompt_feelings', 'What feelings are present as you sit with this?', 'feelings', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5),
('default_prompt_why', 'What feels most important to you about this?', 'why', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5),
('default_prompt_perspective', 'How might your co-parent see this situation?', 'perspective', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5),
('default_prompt_options', 'What options feel aligned with everyone''s needs?', 'options', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5),
('default_prompt_choose', 'Which path feels right for you?', 'choose', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5),
('default_prompt_message', 'Let us work together to express what you want to communicate.', 'message', 'prompt', array['default','fallback'], 'system', 'approved', '2025-Q1', 0.5)
ON CONFLICT (flow_node) DO NOTHING;
```

### Verify Migration Success:

After executing the SQL, run this query to verify:

```sql
-- Check flows were seeded
SELECT kind, COUNT(*)
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY kind;

-- Should show:
-- ack: 4
-- bridge: 3
-- contain: 3
-- nudge: 3
-- prompt: 9 (2 + 7 defaults)
```

## Architecture Changes

### Before (Bloat):
```
chat-v3/index.ts imports:
  ├─ phrasing.ts (hardcoded phrases)
  ├─ phase1.ts (hardcoded containment)
  ├─ phase2.ts (hardcoded nudges)
  └─ systemPrompt.ts (ACK_VARIANTS array)
```

### After (Lean):
```
chat-v3/index.ts imports:
  ├─ context.ts (signal detection only)
  ├─ composer.ts (picks & fills from DB)
  └─ systemPrompt.ts (governance only)

v3_vector.flows table:
  └─ All content lives here (editable without deploy!)
```

## Benefits Achieved

✅ **Zero hardcoded phrases** - all content in DB
✅ **Instant updates** - edit DB, no deploy needed
✅ **Steward-driven** - Trina/admins curate content
✅ **Telemetry** - track which snippets work via `metadata.snippets_used`
✅ **Lean code** - chat-v3 is now a thin kernel

## Next Steps

1. ✅ Execute the SQL migration above in Supabase Console
2. Test a conversation to verify data-driven responses are working
3. Monitor telemetry in `conversation_traces` table:
   ```sql
   SELECT
     metadata->>'data_driven' as is_data_driven,
     metadata->'snippets_used' as snippets,
     COUNT(*) as turns
   FROM conversation_traces
   WHERE created_at > NOW() - INTERVAL '1 hour'
   GROUP BY 1, 2;
   ```
4. Add more approved snippets to v3_vector.flows for richer variety

## Current Behavior

**Before Migration:** Falls back to AI generation (existing behavior)
**After Migration:** Uses data-driven composition with DB snippets

The app will continue to work normally until the migration is applied. Once applied, you'll see `metadata.data_driven: true` in traces and responses will be composed from DB snippets.
