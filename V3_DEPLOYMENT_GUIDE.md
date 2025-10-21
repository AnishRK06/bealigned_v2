# V3 Database-Driven Configuration System - Deployment Guide

**Status:** ✅ Code Complete | 🔄 SQL Pending

## What Was Built

### 1. Flow Configuration System
- **File:** `supabase/migrations/20250115_flow_config_system.sql`
- **Purpose:** Database-driven phase configuration
- **Key Features:**
  - Runtime tunable phase settings (readiness thresholds, max reprompts)
  - Kill switch per phase (enabled/disabled)
  - Deep Think Mode configuration
  - Admin-only write access

### 2. Runtime Configuration Loader
- **File:** `supabase/functions/shared/flow/config.ts`
- **Purpose:** Merge DB config with code defaults
- **Functions:**
  - `loadFlowConfig()` - Load config from DB, fallback to code defaults
  - `canAdvance()` - Check if readiness meets threshold
  - `shouldForceAdvance()` - Check if max reprompts exceeded
  - `getNextSubstate()` - Navigate Phase 7 substates

### 3. Enhanced chat-v3 Edge Function
- **File:** `supabase/functions/chat-v3/index.ts`
- **Status:** ✅ Deployed
- **Features:**
  - Full 7-phase support (Phases 1-6 + Phase 7)
  - DB-driven advancement logic
  - Approved-only retrieval with steward boosting
  - RETRIEVAL_ENABLED kill switch
  - Comprehensive tracing

---

## Deployment Steps

### Step 1: Run SQL Migration in Supabase Console

**Location:** SQL Editor in Supabase Dashboard

```sql
-- Copy the entire contents of:
-- supabase/migrations/20250115_flow_config_system.sql

-- Then run it in the SQL Editor
```

This creates:
- `flow_config` table with 7 default phase configurations
- RLS policies (admin-only write, public read)
- Indexes for performance

**Verify table created:**
```sql
SELECT * FROM flow_config ORDER BY phase;
```

You should see 7 rows (issue, feelings, why, perspective, options, choose, message).

---

### Step 2: Verify Edge Function Deployment

**Already deployed!** ✅

To confirm:
```bash
npx supabase functions list
```

You should see `chat-v3` in the list.

---

### Step 3: Seed v3_vector Tables (Optional but Recommended)

Run this SQL to add minimal approved content for each phase:

```sql
-- Phase 1: Issue
INSERT INTO v3_vector.flows (phase, flow_node, content, tags, steward, status, version_tag, governance_hash)
VALUES
  ('issue', 'warm_welcome', 'You showed up—that''s something. Take your time. What''s been sticking with you?',
   ARRAY['issue', 'phase1', 'welcome'], 'Trina', 'approved', '2025-Q1', md5('warm_welcome_v1'))
ON CONFLICT DO NOTHING;

-- Phase 2: Feelings
INSERT INTO v3_vector.flows (phase, flow_node, content, tags, steward, status, version_tag, governance_hash)
VALUES
  ('feelings', 'beneath_surface', 'Sometimes anger masks hurt, or control masks fear. What might be underneath that for you?',
   ARRAY['feelings', 'phase2', 'depth'], 'Trina', 'approved', '2025-Q1', md5('beneath_surface_v1'))
ON CONFLICT DO NOTHING;

-- Phase 3: Why
INSERT INTO v3_vector.flows (phase, flow_node, content, tags, steward, status, version_tag, governance_hash)
VALUES
  ('why', 'connect_values', 'What feels important about this to you? What are you hoping for—for your child, yourself, or the relationship?',
   ARRAY['why', 'phase3', 'values'], 'Trina', 'approved', '2025-Q1', md5('connect_values_v1'))
ON CONFLICT DO NOTHING;

-- Phase 4: Perspective
INSERT INTO v3_vector.flows (phase, flow_node, content, tags, steward, status, version_tag, governance_hash)
VALUES
  ('perspective', 'coparent_lens', 'If your co-parent described this, how might they see it? This is hard—there''s no rush.',
   ARRAY['perspective', 'phase4', 'empathy'], 'Trina', 'approved', '2025-Q1', md5('coparent_lens_v1'))
ON CONFLICT DO NOTHING;

-- Phase 5: Options
INSERT INTO v3_vector.flows (phase, flow_node, content, tags, steward, status, version_tag, governance_hash)
VALUES
  ('options', 'child_lens', 'What might your child be noticing about this? How might they be feeling?',
   ARRAY['options', 'phase5', 'child-centered'], 'Trina', 'approved', '2025-Q1', md5('child_lens_v1'))
ON CONFLICT DO NOTHING;

-- Phase 6: Choose
INSERT INTO v3_vector.flows (phase, flow_node, content, tags, steward, status, version_tag, governance_hash)
VALUES
  ('choose', 'aligned_choice', 'Which option feels most aligned with everyone''s needs—yours, your co-parent''s, and your child''s?',
   ARRAY['choose', 'phase6', 'alignment'], 'Trina', 'approved', '2025-Q1', md5('aligned_choice_v1'))
ON CONFLICT DO NOTHING;

-- Phase 7: Message (already seeded from previous work)
-- No additional seeding needed - Phase 7 content already exists
```

**Verify seeding:**
```sql
SELECT phase, COUNT(*) as approved_flows
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase
ORDER BY phase;
```

You should see at least 1 approved flow per phase.

---

### Step 4: Test the System

#### Test 1: Create a v3 Session

In your app:
1. Open admin panel
2. Select **Version 3** from ChatVersionSelector
3. Click **New Session**
4. Enter a test message: "My wife allowed my 15 year old to drop his AP science class without asking me."

**Expected behavior:**
- ✅ Session creates successfully
- ✅ You receive a warm Phase 1 response (not an error)
- ✅ Response follows BeH2O tone (warm, not clinical)

#### Test 2: Verify Database-Driven Configuration

Change the readiness threshold for Phase 1:

```sql
UPDATE flow_config
SET min_readiness_to_advance = 0.9
WHERE phase = 'issue';
```

**Test impact:**
- Users will need higher readiness score to advance from Phase 1
- No code deployment needed - change takes effect immediately

**Reset to default:**
```sql
UPDATE flow_config
SET min_readiness_to_advance = 0.7
WHERE phase = 'issue';
```

#### Test 3: Kill Switch

Disable Phase 4:

```sql
UPDATE flow_config
SET enabled = false
WHERE phase = 'perspective';
```

**Expected behavior:**
- Attempting to enter Phase 4 will throw error: "Phase perspective is currently disabled"

**Re-enable:**
```sql
UPDATE flow_config
SET enabled = true
WHERE phase = 'perspective';
```

#### Test 4: Retrieval Kill Switch

Set environment variable in Supabase:
```
RETRIEVAL_ENABLED=false
```

**Expected behavior:**
- All vector retrieval is bypassed
- AI still works, but without v3_vector context
- Useful for debugging or emergencies

---

## Verification Queries

### Check Flow Config
```sql
SELECT
  phase,
  next_phase,
  min_readiness_to_advance,
  max_reprompts,
  allow_deepthink,
  enabled
FROM flow_config
ORDER BY ARRAY_POSITION(ARRAY['issue','feelings','why','perspective','options','choose','message'], phase);
```

### Check Approved Content by Phase
```sql
-- Flows
SELECT phase, flow_node, steward, status, tags
FROM v3_vector.flows
WHERE status = 'approved'
ORDER BY phase, flow_node;

-- Exemplars
SELECT phase, why, steward, status, tags
FROM v3_vector.exemplars
WHERE status = 'approved'
ORDER BY phase, why;

-- Principles
SELECT steward, status, tags
FROM v3_vector.principles
WHERE status = 'approved';
```

### Check Recent v3 Traces
```sql
SELECT
  created_at,
  phase,
  substate,
  readiness,
  phase_advanced,
  next_phase,
  force_advanced,
  reprompt_count
FROM conversation_traces
WHERE phase IS NOT NULL
ORDER BY created_at DESC
LIMIT 10;
```

### Monitor Configuration Usage
```sql
SELECT
  metadata->>'config_used' as config,
  COUNT(*) as usage_count
FROM conversation_traces
WHERE metadata->>'config_used' IS NOT NULL
GROUP BY config
ORDER BY usage_count DESC;
```

---

## Acceptance Criteria Checklist

### Functional Requirements
- [ ] Changing `flow_config.min_readiness_to_advance` alters phase advancement at runtime (no deploy)
- [ ] Changing `flow_config.next_phase` changes phase progression at runtime (no deploy)
- [ ] Editing/adding `v3_vector.*` rows with `status='approved'` changes content at runtime (no deploy)
- [ ] Retrieval always uses approved content only
- [ ] Steward boosting works (Trina +15%, admin +8%, phase match +10%)
- [ ] Kill switch works: `flow_config.enabled=false` disables phase immediately
- [ ] Environment kill switch works: `RETRIEVAL_ENABLED=false` disables retrieval

### Governance Safety
- [ ] Core governance prompts remain in code (cannot be bypassed by DB)
- [ ] CLEAR framework checks remain in code
- [ ] BeH2O principles remain in code
- [ ] Retrieved context marked as "assistive only"
- [ ] Governance primacy enforced: code principles override retrieval conflicts

### Observability
- [ ] `conversation_traces` shows phase, readiness, phase_advanced, next_phase
- [ ] `conversation_traces.metadata` includes config_used
- [ ] `conversation_traces.retrieved_ids` tracks steward and status
- [ ] Edge function logs show config loading and retrieval filtering

### Security
- [ ] Only admins can write to `flow_config`
- [ ] Only admins can write to `v3_vector.*` tables
- [ ] Public can read (for retrieval)
- [ ] Service role has full access

---

## Troubleshooting

### Issue: "Phase not found" error
**Cause:** Phase name mapping issue
**Fix:** Check that currentPhase is being mapped correctly in chat-v3 (line 359-362)

### Issue: No retrieval results
**Causes:**
1. RETRIEVAL_ENABLED=false
2. No approved content in v3_vector tables
3. Placeholder retrieval function (returns empty by default)

**Fix:**
1. Check `Deno.env.get('RETRIEVAL_ENABLED')`
2. Run seed SQL above
3. Implement real vector search (replace placeholder at line 94)

### Issue: Phase won't advance
**Causes:**
1. Readiness threshold too high
2. AI not returning readiness score
3. Max reprompts not being reached

**Fix:**
1. Check `flow_config.min_readiness_to_advance`
2. Check edge function logs for AI response JSON
3. Check `flowState.repromptCount`

### Issue: Changes to flow_config not taking effect
**Cause:** Config is cached in code

**Fix:** Config is loaded fresh on each request - no caching. If changes don't apply:
1. Verify SQL UPDATE succeeded
2. Check edge function logs for config loading
3. Try redeploying: `npx supabase functions deploy chat-v3`

---

## Next Steps

### To Fully Enable Vector Retrieval
Replace the placeholder `retrieveContext()` function (line 60-95 in chat-v3) with real implementation:

```typescript
// 1. Generate embedding for userText
const embeddingResponse = await fetch('https://api.openai.com/v1/embeddings', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    model: 'text-embedding-3-small',
    input: userText,
    dimensions: 1536
  })
})
const { data } = await embeddingResponse.json()
const embedding = data[0].embedding

// 2. Query v3_vector via RPC (you'll need to create this function)
const { data: results } = await supabase.rpc('v3_vector_search', {
  query_embedding: embedding,
  phase_filter: phase,
  tag_filters: tags,
  k_limit: k
})

return results
```

### To Add Admin UI for flow_config
Create a simple admin panel to edit:
- Phase advancement thresholds
- Max reprompts
- Enable/disable phases
- Deep Think Mode toggles

### To Monitor Effectiveness
Track in dashboard:
- Average readiness scores by phase
- Force advancement frequency
- Retrieval usage and steward distribution
- Phase completion times

---

## Summary

**What's Database-Driven (Runtime Tunable):**
- ✅ Phase advancement thresholds
- ✅ Max reprompts before force advance
- ✅ Phase progression flow (next_phase)
- ✅ Deep Think Mode availability
- ✅ Phase enable/disable (kill switch)
- ✅ v3_vector content and examples

**What's Code-Protected (Governance):**
- 🔒 BeH2O® principles and methodology
- 🔒 CLEAR framework structure
- 🔒 Phase objectives and safety gates
- 🔒 Retrieval filtering (approved only)
- 🔒 Steward boosting logic
- 🔒 Response format requirements

This gives you the flexibility to tune the flow while maintaining the integrity of the BeH2O methodology.
