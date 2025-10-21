# V3 Data-Driven Path - Permissions Fix

**Date:** 2025-10-19
**Issue:** Permission denied for schema v3_vector (Error code 42501)
**Status:** ✅ Fix identified, ready to apply

---

## Root Cause Analysis

### Edge Function Logs Showed

```
❌ Error calling get_v3_flows RPC: {
  code: "42501",
  details: null,
  hint: null,
  message: "permission denied for schema v3_vector"
}
📚 Retrieved 0 approved flows for phase issue
📝 Composed from snippets: []
⚠️ Fallback to AI generation - DB content insufficient
🤖 Calling OpenAI...
```

### What Was Happening

1. ✅ RPC function `get_v3_flows()` exists
2. ✅ Edge function calls RPC successfully
3. ❌ **RPC function executes with caller's permissions (service_role)**
4. ❌ **service_role doesn't have access to v3_vector schema**
5. ❌ PostgreSQL denies access with error 42501
6. ❌ RPC returns 0 rows
7. ❌ Composer has no content to work with
8. ❌ Fallback to AI generation (therapist tone)

### Why It Worked in SQL Editor

When you manually ran:
```sql
SELECT * FROM get_v3_flows('issue', 'approved');
```

The function executed with **YOUR** permissions (admin), which has access to all schemas, so it returned 5 rows.

But when the Edge Function calls it, the function runs with **service_role** permissions, which doesn't have schema access.

---

## The Fix: SECURITY DEFINER

### What Changed

**Before (BROKEN):**
```sql
CREATE OR REPLACE FUNCTION get_v3_flows(...)
LANGUAGE plpgsql STABLE AS $$
-- Runs with CALLER's permissions (service_role) → permission denied
```

**After (FIXED):**
```sql
CREATE OR REPLACE FUNCTION get_v3_flows(...)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER  -- ← THIS IS THE FIX
AS $$
-- Runs with CREATOR's permissions (you) → has access to v3_vector
```

### Files Updated

1. ✅ `supabase/migrations/20251023_create_v3_flows_rpc.sql` - Added `SECURITY DEFINER`
2. ✅ `FIX_RPC_PERMISSIONS.sql` - Standalone fix file (same content)

---

## Apply the Fix Now

### Option 1: Supabase SQL Editor (RECOMMENDED)

Copy and paste the entire content of `FIX_RPC_PERMISSIONS.sql`:

```sql
-- Drop and recreate with SECURITY DEFINER
DROP FUNCTION IF EXISTS get_v3_flows(TEXT, TEXT);

CREATE OR REPLACE FUNCTION get_v3_flows(
  p_phase TEXT,
  p_status TEXT DEFAULT 'approved'
)
RETURNS TABLE (
  id UUID,
  flow_node TEXT,
  content TEXT,
  phase TEXT,
  kind TEXT,
  weight NUMERIC,
  vars TEXT[],
  tags TEXT[],
  steward TEXT,
  status TEXT,
  embedding vector(1536),
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER  -- ← CRITICAL FIX
AS $$
BEGIN
  RETURN QUERY
  SELECT
    f.id,
    f.flow_node,
    f.content,
    f.phase,
    f.kind,
    f.weight,
    f.vars,
    f.tags,
    f.steward,
    f.status,
    f.embedding,
    f.created_at,
    f.updated_at
  FROM v3_vector.flows f
  WHERE f.phase = p_phase
    AND f.status = p_status
  ORDER BY COALESCE(f.weight, 0) DESC, f.created_at DESC;
END;
$$;

GRANT EXECUTE ON FUNCTION get_v3_flows(TEXT, TEXT) TO anon, authenticated, service_role;

COMMENT ON FUNCTION get_v3_flows IS 'Query v3_vector.flows table across schema boundary with SECURITY DEFINER. Used by chat-v3 edge function for data-driven response composition.';

-- Test
SELECT * FROM get_v3_flows('issue', 'approved') LIMIT 5;
```

**Expected Result:** 5 rows returned

---

## Verification Steps

### 1. Immediate Test (No App Needed)

After applying the fix, run this in SQL Editor:

```sql
-- Simulate what the Edge Function does
SET ROLE service_role;
SELECT COUNT(*) FROM get_v3_flows('issue', 'approved');
RESET ROLE;
```

**Expected:** `count = 5` (not 0!)

### 2. Test with New Reflection

Start a new v3 reflection and check edge function logs:

**Before Fix:**
```
❌ Error calling get_v3_flows RPC: { code: "42501", message: "permission denied..." }
📚 Retrieved 0 approved flows for phase issue
⚠️ Fallback to AI generation
```

**After Fix:**
```
📚 Retrieved 5 approved flows for phase issue
📝 Composed from snippets: [{"kind":"ack","id":"..."},{"kind":"contain","id":"..."}]
```

### 3. Check Conversation Traces

```sql
SELECT
  turn_index,
  phase,
  model,
  metadata->'data_driven' as is_data_driven,
  metadata->'snippets_used' as snippets,
  LEFT(ai_response, 80) as response_preview
FROM conversation_traces
WHERE session_id = '<your_latest_session_id>'
ORDER BY turn_index;
```

**Before Fix:**
```
| model  | is_data_driven | snippets |
|--------|----------------|----------|
| gpt-4o | null           | null     |
```

**After Fix:**
```
| model       | is_data_driven | snippets                      |
|-------------|----------------|-------------------------------|
| data-driven | true           | [{"kind":"ack","id":"f9f0..."}] |
```

---

## Known Issue: Missing 'prompt' Kind Snippets

Even with permissions fixed, the database only has:
- 3x `kind='ack'` snippets
- 1x `kind='bridge'` snippet
- 1x `kind='contain'` snippet
- **0x `kind='prompt'` snippets** ❌

The composer (composer.ts:202-204) expects `prompt` snippets as the main content:

```typescript
// Prompt: always pick one (fallback to default if needed)
if (byKind.prompt.length > 0) {
  result.prompt = byKind.prompt[0];
}
```

### Current Composition Without Prompts

**Phase 1 Turn 1:**
```
ack: "I can hear how much you care." (30 chars)
```
**Total: ~30 chars** → ✅ Passes `composed.content.length > 10` check!

So the data-driven path **WILL WORK** even without prompts, but responses will be minimal (just acknowledgments).

### Recommended: Add Prompt Snippets

To get fuller responses aligned with BeAligned tone:

```sql
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, status, steward)
VALUES
  ('prompt_what_brought', 'What brought you here today?', 'issue', 'prompt', 10, 'approved', 'Trina'),
  ('prompt_tell_more', 'Tell me more about what''s happening.', 'issue', 'prompt', 8, 'approved', 'Trina'),
  ('prompt_happening', 'What''s going on?', 'issue', 'prompt', 9, 'approved', 'Trina'),
  ('prompt_walk_through', 'Walk me through it.', 'issue', 'prompt', 7, 'approved', 'Trina');
```

This will give compositions like:
```
ack: "I can hear how much you care."
prompt: "Walk me through it."
```

**Total: ~65 chars** → Much better!

---

## Next Steps

1. **Apply the SECURITY DEFINER fix** (see Option 1 above)
2. **Test with new reflection** - should use data-driven path now
3. **Add prompt snippets** to improve response quality
4. **Monitor edge function logs** for `📚 Retrieved N flows` (N should be >0)

---

## Summary

**Problem:** RPC function couldn't access v3_vector schema due to permission model
**Fix:** Add `SECURITY DEFINER` to run with creator's permissions
**Result:** Data-driven path will work, but responses minimal until prompts added
**Impact:** No edge function redeployment needed - just SQL fix!

---

## Files Changed

| File | Status |
|------|--------|
| `supabase/migrations/20251023_create_v3_flows_rpc.sql` | ✅ Updated with SECURITY DEFINER |
| `FIX_RPC_PERMISSIONS.sql` | ✅ Created (standalone fix) |
| `PERMISSIONS_FIX_COMPLETE.md` | ✅ This document |
| `DATA_DRIVEN_PATH_DIAGNOSIS.md` | ℹ️ Background analysis |

---

**Ready to apply?** Copy the SQL from `FIX_RPC_PERMISSIONS.sql` and run it in Supabase SQL Editor.
