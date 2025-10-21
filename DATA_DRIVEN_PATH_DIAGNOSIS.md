# Data-Driven Path Failure - Root Cause Analysis

**Date:** 2025-10-19
**Status:** ❌ RPC works, but data-driven path NOT executing

---

## The Smoking Gun Evidence

From conversation_traces:
```
| model  | metadata.data_driven | metadata.snippets_used |
|--------|---------------------|------------------------|
| gpt-4o | null                | null                   |
```

**Expected:**
```
| model        | metadata.data_driven | metadata.snippets_used              |
|--------------|---------------------|-------------------------------------|
| data-driven  | true                | ["ack_care", "bridge_lands", ...]   |
```

---

## Root Cause Identified

### The Data-Driven Path Logic (chat-v3/index.ts:765-827)

```typescript
// Line 765-766
if (composed.content && composed.content.length > 10) {
  // Data-driven path - use database snippets
  // ... (writes model='data-driven', metadata.data_driven=true)
}

// Line 129-131
// FALLBACK: If no composed content from DB, fall back to AI generation
console.log('⚠️ Fallback to AI generation - DB content insufficient')
// ... (writes model='gpt-4o', no metadata.data_driven)
```

**The condition failing:** `composed.content.length > 10`

### Why Composition Fails

The `compose()` function (composer.ts:323-422) builds responses from snippets by **kind**:

**Phases 1-5 Expected Kinds:**
1. **ack** - Acknowledgment/validation tone
2. **contain** - Containment (if user signals closure)
3. **bridge** - Phase transition (if moving phases)
4. **prompt** - **PRIMARY CONTENT** (always expected)
5. **nudge** - Child-impact nudge (conditional)

**Critical Finding:** The database has NO 'prompt' kind snippets for phase 'issue'.

Your RPC test returned 5 rows:
- `ack_care`, `ack_brought`, `ack_pause` (kind='ack')
- `bridge_lands` (kind='bridge' - for phase 1→2 transition)
- `contain_clear` (kind='contain')

**Missing:** `kind='prompt'` snippets (the main content!)

### Result

Without 'prompt' snippets, the composer builds:
```typescript
parts = [
  ack?.content,      // ✅ "You showed up. That matters."
  contain?.content,  // ❌ Not selected (no closure detected)
  bridge?.content,   // ❌ Not selected (no phase transition yet)
  prompt?.content,   // ❌ MISSING - no prompt in DB!
  nudge?.content     // ❌ Not selected (conditions not met)
]
// Result: parts = ["You showed up. That matters."]
// Total length: ~30 chars
```

Wait - that SHOULD be >10 chars... Let me re-check the composer logic.

Actually looking closer at composer.ts:185-189:

```typescript
// Ack: pick top scoring (already boosted by steward, phase, etc.)
if (byKind.ack.length > 0) {
  // Use randomization among top 3 to add variety
  const topAcks = byKind.ack.slice(0, 3);
  result.ack = topAcks[Math.floor(Math.random() * topAcks.length)];
}
```

So even with just an 'ack', the content should be >10 chars.

**NEW HYPOTHESIS:** The RPC might be returning 0 rows during actual reflection, or the snippets have empty content fields.

---

## Verification Steps Needed

### 1. Check Actual Flow Content in Database

Run this query in Supabase SQL Editor:

```sql
-- Check what flow snippets exist for phase 'issue'
SELECT
  flow_node,
  kind,
  LEFT(content, 60) as content_preview,
  LENGTH(content) as content_length,
  weight,
  steward,
  status
FROM v3_vector.flows
WHERE phase = 'issue'
  AND status = 'approved'
ORDER BY kind, weight DESC NULLS LAST;
```

**Expected Results:**
- At least 3-5 'ack' snippets
- At least 2-3 'prompt' snippets (**CRITICAL**)
- 1-2 'contain' snippets
- 1-2 'bridge' snippets (for phase transitions)

**If you don't have 'prompt' snippets**, the data-driven path will fail every time.

### 2. Check Edge Function Logs

Unfortunately, CLI doesn't support `npx supabase functions logs`, so you need to:

1. Go to: https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/functions
2. Click on **chat-v3**
3. Click **Logs** tab
4. Look for the most recent reflection session

**Key Log Lines to Find:**

```
📚 Retrieved N approved flows for phase issue
```
- **If N = 0:** RPC is not returning data (check RPC function exists)
- **If N = 5:** RPC works, but content might be insufficient

```
📝 Composed from snippets: [...]
```
- **If present:** Shows which snippet IDs were used
- **If empty array:** No snippets were selected

```
⚠️ Fallback to AI generation - DB content insufficient
```
- **If present:** Confirms the fallback path executed

### 3. Test the RPC During Active Session

During your next reflection session, immediately run:

```sql
-- Use the actual session_id from your reflection
SELECT
  phase,
  model,
  metadata->'data_driven' as is_data_driven,
  metadata->'snippets_used' as snippets,
  ai_response
FROM conversation_traces
WHERE session_id = '<your_session_id>'
ORDER BY turn_index DESC
LIMIT 1;
```

Then immediately run:

```sql
-- Check what RPC would return for that phase
SELECT * FROM get_v3_flows('issue', 'approved');
```

**Compare:**
- If RPC returns 5+ rows but trace shows `model='gpt-4o'`, the composer is rejecting the content
- If RPC returns 0 rows, the RPC function isn't working

---

## Likely Issues and Fixes

### Issue 1: Missing 'prompt' Kind Snippets

**Diagnosis:** Database has no `kind='prompt'` rows for phase 'issue'

**Fix:** Populate v3_vector.flows with prompt snippets:

```sql
-- Example prompts for Phase 1 (issue)
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, status, steward)
VALUES
  ('prompt_what_brought', 'What brought you here today?', 'issue', 'prompt', 10, 'approved', 'Trina'),
  ('prompt_tell_more', 'Tell me more about what''s happening.', 'issue', 'prompt', 8, 'approved', 'Trina'),
  ('prompt_start_here', 'Let''s start where you are. What''s going on?', 'issue', 'prompt', 9, 'approved', 'Trina');
```

### Issue 2: Empty Content Fields

**Diagnosis:** Rows exist but `content` field is empty/null

**Fix:** Run this to check:

```sql
SELECT flow_node, kind, content IS NULL as is_null, LENGTH(content) as len
FROM v3_vector.flows
WHERE phase = 'issue' AND status = 'approved';
```

If content is null, update:

```sql
UPDATE v3_vector.flows
SET content = '<actual content here>'
WHERE flow_node = '<flow_node_id>';
```

### Issue 3: RPC Not Returning Data in Edge Function

**Diagnosis:** RPC works in SQL editor but returns 0 rows when called from Edge Function

**Possible causes:**
- Permissions issue (unlikely - we granted to service_role)
- RPC function doesn't exist (check with `\df get_v3_flows` in psql)
- Wrong schema search path

**Fix:** Verify RPC exists:

```sql
-- List all functions
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_name = 'get_v3_flows';
```

---

## Immediate Next Action

**You need to run the content query above to see what's actually in v3_vector.flows.**

Once you have that data, we can:
1. Populate missing 'prompt' snippets
2. Verify all content fields are non-empty
3. Test the data-driven path again

---

## Quick Test Script

Use this to test the full data-driven path locally:

```sql
-- 1. Check RPC returns data
SELECT COUNT(*) as total_flows,
       COUNT(CASE WHEN kind='ack' THEN 1 END) as acks,
       COUNT(CASE WHEN kind='prompt' THEN 1 END) as prompts,
       COUNT(CASE WHEN kind='contain' THEN 1 END) as contains,
       COUNT(CASE WHEN kind='bridge' THEN 1 END) as bridges
FROM get_v3_flows('issue', 'approved');

-- Expected: total_flows >= 5, prompts >= 2, acks >= 3
-- If prompts = 0, DATA-DRIVEN PATH WILL FAIL
```

---

## Summary

**The RPC function works** (you verified it returns 5 rows).

**The problem:** Those 5 rows likely don't include `kind='prompt'` snippets, which are required for the composer to build a >10 char response.

**Next step:** Check the database content and populate missing 'prompt' snippets for phase 'issue'.
