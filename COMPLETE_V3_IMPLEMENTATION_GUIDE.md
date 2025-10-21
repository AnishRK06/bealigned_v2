# Complete V3 Data-Driven Implementation Guide

**Date:** 2025-10-19
**Goal:** Enable fully data-driven v3 reflections with BeAligned tone across all 7 phases

---

## Current Status

✅ **What Works:**
- chat-v3 edge function deployed with RPC call
- Version routing correctly calls chat-v3
- Database schema (v3_vector.flows) exists with proper structure

❌ **What's Broken:**
1. **Permission Error:** RPC function missing `SECURITY DEFINER` → returns 0 rows
2. **Missing Snippets:** Only 5 snippets exist (all Phase 1), no `prompt` kind
3. **AI Fallback:** Every reflection uses OpenAI generation (therapist tone)

---

## Implementation Steps (In Order)

### Step 1: Fix RPC Permissions (CRITICAL)

**File:** `FIX_RPC_PERMISSIONS.sql`

**What it does:** Adds `SECURITY DEFINER` so RPC can access v3_vector schema

**How to apply:**
```bash
# In Supabase SQL Editor, run:
DROP FUNCTION IF EXISTS get_v3_flows(TEXT, TEXT);

CREATE OR REPLACE FUNCTION get_v3_flows(
  p_phase TEXT,
  p_status TEXT DEFAULT 'approved'
)
RETURNS TABLE (
  id UUID, flow_node TEXT, content TEXT, phase TEXT, kind TEXT,
  weight NUMERIC, vars TEXT[], tags TEXT[], steward TEXT, status TEXT,
  embedding vector(1536), created_at TIMESTAMPTZ, updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER  -- ← THE FIX
AS $$
BEGIN
  RETURN QUERY
  SELECT f.id, f.flow_node, f.content, f.phase, f.kind, f.weight,
    f.vars, f.tags, f.steward, f.status, f.embedding,
    f.created_at, f.updated_at
  FROM v3_vector.flows f
  WHERE f.phase = p_phase AND f.status = p_status
  ORDER BY COALESCE(f.weight, 0) DESC, f.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION get_v3_flows(TEXT, TEXT) TO anon, authenticated, service_role;

-- Test
SELECT * FROM get_v3_flows('issue', 'approved');
```

**Expected result:** 5 rows (the existing Phase 1 snippets)

**Verification:**
```sql
-- Simulate Edge Function permissions
SET ROLE service_role;
SELECT COUNT(*) FROM get_v3_flows('issue', 'approved');
RESET ROLE;
-- Should return: count = 5 (not 0!)
```

---

### Step 2: Seed All Phase Snippets

**File:** `seed-v3-flows-complete.sql`

**What it does:**
- Adds 5-10 snippets per phase for all 7 phases
- Covers all critical kinds (prompt, ack, bridge, contain, nudge, etc.)
- Uses BeAligned tone (warm, grounding, no therapy-speak)

**Snippet breakdown:**
- **Phase 1 (issue):** 5 prompts, 3 acks, 2 contains, 2 bridges = 12 total
- **Phase 2 (feelings):** 4 prompts, 2 acks, 1 contain, 1 bridge, 1 nudge = 9 total
- **Phase 3 (why):** 4 prompts, 2 acks, 1 bridge = 7 total
- **Phase 4 (shoes):** 4 prompts, 2 acks, 1 bridge = 7 total
- **Phase 5 (child):** 4 prompts, 2 acks, 1 bridge = 7 total
- **Phase 6 (choose):** 1 recap, 1 confirm, 4 options, 1 lens_tie, 1 reengage, 1 bridge = 9 total
- **Phase 7 (message):** 2 collect, 2 seeds, 1 clear_frame, 2 contains = 7 total

**Total:** ~58 approved snippets across all phases

**How to apply:**
```bash
# In Supabase SQL Editor, run the entire seed-v3-flows-complete.sql file
```

**Verification:**
```sql
-- Check coverage
SELECT phase, kind, COUNT(*) as count
FROM v3_vector.flows
WHERE status = 'approved'
GROUP BY phase, kind
ORDER BY phase, kind;

-- Expected output:
-- child    | ack          | 2
-- child    | bridge       | 1
-- child    | prompt       | 4
-- choose   | bridge       | 1
-- choose   | confirm_why  | 1
-- choose   | lens_tie     | 1
-- choose   | option_invite| 4
-- choose   | reengage     | 1
-- choose   | why_recap    | 1
-- feelings | ack          | 2
-- feelings | bridge       | 1
-- feelings | contain      | 1
-- feelings | nudge        | 1
-- feelings | prompt       | 4
-- issue    | ack          | 6  (3 original + 3 new)
-- issue    | bridge       | 3  (1 original + 2 new)
-- issue    | contain      | 3  (1 original + 2 new)
-- issue    | prompt       | 5
-- message  | clear_frame  | 1
-- message  | coauthor_seed| 2
-- message  | collect      | 2
-- message  | contain      | 2
-- shoes    | ack          | 2
-- shoes    | bridge       | 1
-- shoes    | prompt       | 4
-- why      | ack          | 2
-- why      | bridge       | 1
-- why      | prompt       | 4
```

---

### Step 3: Test Data-Driven Path

**Start a new v3 reflection and watch for:**

#### A. Edge Function Logs

**Before fixes:**
```
❌ Error calling get_v3_flows RPC: permission denied
📚 Retrieved 0 approved flows for phase issue
⚠️ Fallback to AI generation
```

**After Step 1 (permissions fixed):**
```
📚 Retrieved 5 approved flows for phase issue
📝 Composed from snippets: [{"kind":"ack","id":"f9f0..."}]
```

**After Step 2 (snippets seeded):**
```
📚 Retrieved 12 approved flows for phase issue
📝 Composed from snippets: [{"kind":"ack","id":"..."},{"kind":"prompt","id":"..."}]
```

#### B. Conversation Traces

```sql
SELECT
  turn_index,
  phase,
  model,
  metadata->'data_driven' as is_data_driven,
  metadata->'snippets_used' as snippets,
  LEFT(ai_response, 100) as response_preview
FROM conversation_traces
WHERE session_id = '<your_session_id>'
ORDER BY turn_index;
```

**Expected output (after both fixes):**
```
| turn_index | phase | model       | is_data_driven | snippets                    | response_preview                           |
|------------|-------|-------------|----------------|-----------------------------|--------------------------------------------|
| 0          | issue | data-driven | true           | [{"kind":"ack",...},...]    | You showed up—that matters. What brought...|
```

**NOT this (broken):**
```
| turn_index | phase | model  | is_data_driven | snippets | response_preview                    |
|------------|-------|--------|----------------|----------|-------------------------------------|
| 0          | issue | gpt-4o | null           | null     | It sounds like you're carrying...   |
```

#### C. Response Quality Check

**Data-driven (correct):**
- "You made it here—that's something."
- "What's sticking with you about this?"
- Warm, grounding, invitational tone

**AI fallback (incorrect):**
- "It sounds like..."
- "I hear that you're feeling..."
- Therapist tone

---

### Step 4: Monitor Coverage Gaps

Run this periodically to find missing snippets:

```sql
-- Check which phases have insufficient coverage
WITH coverage AS (
  SELECT
    phase,
    kind,
    COUNT(*) as count
  FROM v3_vector.flows
  WHERE status = 'approved'
  GROUP BY phase, kind
)
SELECT
  p.phase_name as phase,
  CASE
    WHEN p.phase_name IN ('issue','feelings','why','shoes','child') THEN 'prompt'
    WHEN p.phase_name = 'choose' THEN 'option_invite'
    WHEN p.phase_name = 'message' THEN 'coauthor_seed'
  END as critical_kind,
  COALESCE(c.count, 0) as current_count,
  CASE
    WHEN COALESCE(c.count, 0) >= 3 THEN '✅ Sufficient'
    WHEN COALESCE(c.count, 0) > 0 THEN '⚠️ Low'
    ELSE '❌ Missing'
  END as status
FROM (
  SELECT 'issue' as phase_name UNION
  SELECT 'feelings' UNION
  SELECT 'why' UNION
  SELECT 'shoes' UNION
  SELECT 'child' UNION
  SELECT 'choose' UNION
  SELECT 'message'
) p
LEFT JOIN coverage c ON p.phase_name = c.phase
  AND c.kind = CASE
    WHEN p.phase_name IN ('issue','feelings','why','shoes','child') THEN 'prompt'
    WHEN p.phase_name = 'choose' THEN 'option_invite'
    WHEN p.phase_name = 'message' THEN 'coauthor_seed'
  END
ORDER BY p.phase_name;
```

---

## Expected Outcomes

### Immediate (After Step 1)
- ✅ RPC permissions work
- ✅ Edge function retrieves 5 Phase 1 snippets
- ✅ Data-driven path executes for Phase 1 Turn 1
- ⚠️ Responses minimal (only acks, no prompts yet)

### Complete (After Step 2)
- ✅ Full coverage across all 7 phases
- ✅ Rich responses with prompts + acks + bridges
- ✅ BeAligned tone throughout
- ✅ No AI fallback (unless DB intentionally sparse)

---

## Troubleshooting

### Issue: Still seeing "permission denied"
**Cause:** SECURITY DEFINER not applied
**Fix:** Re-run Step 1, verify with `SET ROLE service_role` test

### Issue: Retrieved 0 flows but no permission error
**Cause:** No approved snippets for that phase
**Fix:** Check `SELECT * FROM v3_vector.flows WHERE phase='<phase>' AND status='approved'`

### Issue: Composed content empty despite retrieval
**Cause:** Missing critical `kind` (e.g., no prompts)
**Fix:** Run coverage check, add missing kinds

### Issue: Therapist tone still appearing
**Cause:** AI fallback still executing
**Fix:** Check edge function logs for "⚠️ Fallback" message, verify RPC permissions

---

## Files Reference

| File | Purpose |
|------|---------|
| `FIX_RPC_PERMISSIONS.sql` | Step 1 - Fix permission denied error |
| `seed-v3-flows-complete.sql` | Step 2 - Seed all 7 phases with snippets |
| `check-snippet-coverage.sql` | Verify snippet coverage across phases |
| `PERMISSIONS_FIX_COMPLETE.md` | Technical deep-dive on permission issue |
| `DATA_DRIVEN_PATH_DIAGNOSIS.md` | Root cause analysis document |

---

## Summary Checklist

- [ ] **Step 1 Complete:** RPC function has SECURITY DEFINER
- [ ] **Step 1 Verified:** `SET ROLE service_role` test returns 5+ rows
- [ ] **Step 2 Complete:** All 58 snippets seeded across 7 phases
- [ ] **Step 2 Verified:** Coverage query shows all phases have prompts
- [ ] **Step 3 Complete:** New reflection tested
- [ ] **Step 3 Verified:** Edge logs show `📚 Retrieved N flows` (N > 0)
- [ ] **Step 3 Verified:** Conversation traces show `model='data-driven'`
- [ ] **Step 3 Verified:** Response tone is warm/grounding (not therapist)

---

**Ready to begin?** Start with Step 1 (permissions fix), then Step 2 (seed data).
