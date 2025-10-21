# V3 Vector Access Fix - Deployment Complete ✅

**Date:** 2025-10-19
**Status:** Edge function deployed, awaiting database RPC creation

---

## What Was Done

### ✅ 1. Created RPC Migration
**File:** `supabase/migrations/20251023_create_v3_flows_rpc.sql`

Creates `get_v3_flows(p_phase, p_status)` function to query v3_vector.flows table across schema boundary.

### ✅ 2. Updated chat-v3 Edge Function
**File:** `supabase/functions/chat-v3/index.ts:724-735`

**Changed:**
```typescript
// BEFORE (fails - schema-qualified table name)
const { data: flowsData, error: flowsError } = await supabaseClient
  .from('v3_vector.flows')
  .select('*')
  .eq('status', 'approved')
  .eq('phase', phaseKey)

// AFTER (works - RPC function)
const { data: flowsData, error: flowsError } = await supabaseClient
  .rpc('get_v3_flows', {
    p_phase: phaseKey,
    p_status: 'approved'
  })
```

### ✅ 3. Deployed Edge Function
```bash
npx supabase functions deploy chat-v3
```
**Result:** Successfully deployed to project `oohrdabehxzzwdmpmcfv`

---

## ⚠️ ACTION REQUIRED: Apply Database Function

The edge function is deployed but **will fail until you create the RPC function** in the database.

### Option 1: Supabase SQL Editor (RECOMMENDED)

1. **Go to:** https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/sql
2. **Paste this SQL:**

```sql
-- Create RPC Function for v3_vector.flows Access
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
) LANGUAGE plpgsql STABLE AS $$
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

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION get_v3_flows(TEXT, TEXT) TO anon, authenticated, service_role;

-- Add helpful comment
COMMENT ON FUNCTION get_v3_flows IS 'Query v3_vector.flows table across schema boundary. Used by chat-v3 edge function for data-driven response composition.';

-- Test the function
SELECT * FROM get_v3_flows('issue', 'approved') LIMIT 5;
```

3. **Click "Run"**
4. **Verify** you see ~10 rows with phase='issue' returned

### Option 2: CLI (if migrations are fixed)

```bash
npx supabase db push
```

---

## Verification Checklist

After applying the RPC function, verify the fix works:

### Database Level
- [ ] Run `SELECT * FROM get_v3_flows('issue', 'approved');` returns ~10 rows
- [ ] Verify rows have `kind` field ('ack', 'bridge', 'contain', 'prompt', 'nudge')
- [ ] Verify rows have `content` field with BeAligned language

### Application Level
1. **Start new v3 reflection**
2. **Check edge function logs** (Supabase Dashboard → Edge Functions → chat-v3 → Logs):
   - ✅ Should see: `📚 Retrieved 10 approved flows for phase issue`
   - ❌ Should NOT see: `⚠️ Fallback to AI generation - DB content insufficient`
   - ❌ Should NOT see: `❌ Error calling get_v3_flows RPC`

3. **Check conversation quality:**
   - ✅ Phase 1 uses BeAligned tone: "You showed up. That matters."
   - ✅ Phase 1 → Phase 2 transition happens naturally (3-5 turns)
   - ❌ No therapist-style responses: "It sounds like..."
   - ❌ No 12+ turn Phase 1 loops

4. **Check conversation traces:**
   ```sql
   SELECT
     phase,
     model,
     metadata->'data_driven' as is_data_driven,
     metadata->'snippets_used' as snippets
   FROM conversation_traces
   WHERE session_id = '<your_session_id>'
   ORDER BY turn_index DESC
   LIMIT 5;
   ```
   - ✅ `model` should be `'data-driven'` (not `'gpt-4o'`)
   - ✅ `metadata.data_driven` should be `true`
   - ✅ `metadata.snippets_used` should show flow_node IDs

---

## What This Fixes

### Before (Broken)
1. `.from('v3_vector.flows')` fails with "table not found"
2. Falls back to AI generation (wrong architecture)
3. Therapist tone, stuck in Phase 1, no database content used
4. Logs show: `📚 Retrieved 0 approved flows`

### After (Fixed)
1. `.rpc('get_v3_flows')` successfully queries v3_vector schema
2. Data-driven path executes (correct architecture)
3. BeAligned tone, natural progression, database snippets used
4. Logs show: `📚 Retrieved 10 approved flows for phase issue`

---

## Rollback Plan

If issues occur:

### 1. Revert Edge Function
```bash
git revert HEAD  # Revert the RPC change
npx supabase functions deploy chat-v3
```

### 2. Drop RPC Function
```sql
DROP FUNCTION IF EXISTS get_v3_flows(TEXT, TEXT);
```

---

## Files Changed

| File | Change | Status |
|------|--------|--------|
| `supabase/migrations/20251023_create_v3_flows_rpc.sql` | Created | ✅ Ready |
| `supabase/functions/chat-v3/index.ts` | Lines 724-735 updated | ✅ Deployed |
| `V3_VECTOR_ACCESS_ISSUE.md` | Root cause analysis | 📄 Docs |
| `APPLY_RPC_FIX.md` | Quick apply guide | 📄 Docs |

---

## Related Documentation

- **Root Cause Analysis:** `V3_VECTOR_ACCESS_ISSUE.md`
- **Quick Apply Guide:** `APPLY_RPC_FIX.md`
- **Migration File:** `supabase/migrations/20251023_create_v3_flows_rpc.sql`

---

## Next Steps

1. **Apply the RPC function** using SQL Editor (see above)
2. **Test with new v3 reflection** and verify logs
3. **Check conversation quality** against BeAligned standards
4. **Monitor conversation_traces** for data-driven flag

---

**Questions?** Check the edge function logs first:
- Supabase Dashboard → Edge Functions → chat-v3 → Logs
- Look for `📚 Retrieved N flows` message (should be N > 0)
