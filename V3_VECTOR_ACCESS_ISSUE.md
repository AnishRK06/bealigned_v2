# V3 Vector Database Access Issue - Root Cause Analysis

**Date:** 2025-10-19
**Status:** 🔴 BLOCKING - Data-driven architecture cannot execute
**Impact:** Conversation stuck in Phase 1, falls back to AI generation without database content

---

## Executive Summary

The BeAligned v3 architecture is designed to be **data-driven** using vector-enhanced content from the `v3_vector` schema. However, **the data-driven path is not executing** because the Supabase client cannot access schema-qualified tables.

**Current behavior:**
- ✅ Database tables exist and contain content
- ✅ Database structure is correct (`kind`, `phase`, `content`, etc.)
- ❌ Code cannot access `v3_vector.flows` table
- ❌ Falls back to AI generation (wrong architecture path)
- ❌ Conversation stays in Phase 1 for 12+ turns

---

## Technical Root Cause

### The Problem

**File:** `supabase/functions/chat-v3/index.ts:725-730`

```typescript
const { data: flowsData, error: flowsError } = await supabaseClient
  .from('v3_vector.flows')  // ❌ FAILS - PostgREST doesn't support schema.table format
  .select('*')
  .eq('status', 'approved')
  .eq('phase', phaseKey)
```

**Error:** `Could not find the table 'public.v3_vector.flows' in the schema cache`

### Why It Fails

Supabase's PostgREST API (which powers the `.from()` method) **does not support schema-qualified table names**. When you write `.from('v3_vector.flows')`, it:

1. Looks for a table called `"v3_vector.flows"` (literal table name with dot)
2. Searches in the `public` schema only
3. Does NOT interpret it as schema `v3_vector` and table `flows`

### Database Structure (Verified)

**Schema:** `v3_vector` (exists)
**Table:** `v3_vector.flows` (exists with correct structure)

**Columns:**
- `id` (UUID, primary key)
- `flow_node` (TEXT) - identifier like 'warm_welcome', 'ack_care'
- `content` (TEXT) - the actual prompt/response text
- `embedding` (vector(1536), nullable)
- `tags` (TEXT[])
- `kind` (TEXT) - ✅ EXISTS (values: 'ack', 'bridge', 'contain', 'nudge', 'prompt')
- `phase` (TEXT) - 'issue', 'feelings', 'why', etc.
- `weight` (NUMERIC)
- `vars` (TEXT[]) - for variables like {childName}
- `steward` (TEXT) - 'Trina', 'admin', etc.
- `status` (TEXT) - 'approved', 'draft', etc.
- `risk_level`, `version_tag`, `governance_hash` (governance fields)
- `created_at`, `updated_at` (timestamps)

**No field mismatch** - code expects `kind`, database has `kind` ✅

**Data exists:** Phase 1 has ~10 rows seeded (acks, bridges, containment)

---

## Impact on User Experience

### What Users See

1. **Phase 1 loops forever** - conversation never advances
2. **Therapist-style responses** - "It sounds like...", "I hear that..." (AI generation, not BeAligned tone)
3. **Generic questions** - AI making up questions instead of using database-driven prompts
4. **No natural progression** - Phase 1 → Phase 2 bridge never triggers

### Example from User's Sample Conversation

**12 turns in Phase 1**, responses like:
> "It sounds like you're feeling..." (therapist tone, not BeAligned)
> "What would help you feel..." (generic AI, not database prompt)

**Should be:**
> "You showed up. That matters." (database 'ack' snippet)
> "You care a lot here. When you hold that, what feeling shows up?" (database 'bridge' snippet)

---

## Code Flow Analysis

### Current Execution Path

```
1. chat-v3/index.ts:725 - Try to query v3_vector.flows
   ❌ FAILS with "table not found in schema cache"

2. Line 732 - Error logged but execution continues
   console.error('❌ Error querying v3_vector.flows:', flowsError)

3. Line 735 - flowsData is NULL or empty
   console.log(`📚 Retrieved 0 approved flows for phase ${phaseKey}`)

4. Line 738-748 - Map empty array to FlowSnippet[]
   retrievedFlows = []  // Empty!

5. Line 760 - compose(retrievedFlows, composerContext)
   composed.content = ""  // No content from DB

6. Line 765 - Check fails: composed.content.length <= 10
   if (composed.content && composed.content.length > 10) {
     // ❌ SKIPPED - no content from DB
   }

7. Line 123 - FALLBACK to AI generation
   console.log('⚠️ Fallback to AI generation - DB content insufficient')

8. Lines 147-167 - Call OpenAI directly
   Uses systemPrompt.ts hardcoded governance only
   No database content, no BeAligned snippets

9. Result: Therapist tone, stuck in Phase 1
```

### Intended Execution Path

```
1. Query v3_vector.flows successfully
2. Retrieved 10 snippets for Phase 1
3. compose() builds response from:
   - 1 'ack' snippet: "You showed up. That matters."
   - 1 'prompt' snippet: "What's been sticking with you?"
   - (if ready) 1 'bridge' snippet: "You care a lot here. When you hold that, what feeling shows up?"
4. Return composed.content directly (lines 765-820)
5. Skip AI generation entirely (data-driven path)
6. Natural progression to Phase 2 when readiness >= threshold
```

---

## Solution Options

### Option 1: Database Function (RPC) ⭐ RECOMMENDED

**Create a database function to query the v3_vector schema:**

```sql
-- supabase/migrations/YYYYMMDD_create_v3_flows_rpc.sql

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
  embedding vector(1536)
) AS $$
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
    f.embedding
  FROM v3_vector.flows f
  WHERE f.phase = p_phase
    AND f.status = p_status
  ORDER BY f.weight DESC, f.created_at DESC;
END;
$$ LANGUAGE plpgsql STABLE;

GRANT EXECUTE ON FUNCTION get_v3_flows(TEXT, TEXT) TO anon, authenticated, service_role;
```

**Code change:**

```typescript
// chat-v3/index.ts:725
const { data: flowsData, error: flowsError } = await supabaseClient
  .rpc('get_v3_flows', {
    p_phase: phaseKey,
    p_status: 'approved'
  })
```

**Pros:**
- ✅ Clean, explicit interface
- ✅ Can add complex filtering/sorting logic later
- ✅ Works with RLS policies
- ✅ Easy to test and debug

**Cons:**
- ⚠️ Requires migration
- ⚠️ One more abstraction layer

---

### Option 2: Public Schema View

**Create a view in public schema that exposes v3_vector.flows:**

```sql
-- supabase/migrations/YYYYMMDD_create_v3_flows_view.sql

CREATE OR REPLACE VIEW public.v3_flows AS
SELECT
  id,
  flow_node,
  content,
  phase,
  kind,
  weight,
  vars,
  tags,
  steward,
  status,
  embedding,
  created_at,
  updated_at
FROM v3_vector.flows;

-- Enable RLS on view
ALTER VIEW public.v3_flows OWNER TO postgres;

-- Grant read access
GRANT SELECT ON public.v3_flows TO anon, authenticated, service_role;
```

**Code change:**

```typescript
// chat-v3/index.ts:725
const { data: flowsData, error: flowsError } = await supabaseClient
  .from('v3_flows')  // No schema prefix needed
  .select('*')
  .eq('status', 'approved')
  .eq('phase', phaseKey)
```

**Pros:**
- ✅ Minimal code change
- ✅ Familiar `.from()` syntax
- ✅ Can use `.select()` filtering

**Cons:**
- ⚠️ Adds another database object to maintain
- ⚠️ RLS policies need to be applied to view too

---

### Option 3: Raw SQL Query

**Use `supabaseClient.rpc('exec_sql')` or direct query:**

```typescript
// chat-v3/index.ts:725
const { data: flowsData, error: flowsError } = await supabaseClient
  .rpc('exec_sql', {
    query: `
      SELECT * FROM v3_vector.flows
      WHERE phase = $1 AND status = $2
      ORDER BY weight DESC
    `,
    params: [phaseKey, 'approved']
  })
```

**Pros:**
- ✅ Direct access
- ✅ No migration needed (if RPC exists)

**Cons:**
- ❌ Less safe (SQL injection risk if not careful)
- ❌ Requires `exec_sql` RPC function
- ❌ Harder to maintain

---

## Recommended Fix

**Use Option 1: Database Function (RPC)**

### Implementation Steps

1. **Create migration:**
   ```bash
   # Create new migration file
   supabase migrations new create_v3_flows_rpc
   ```

2. **Add function definition** (see Option 1 above)

3. **Update chat-v3/index.ts:**
   ```typescript
   // Line 725 - replace .from() with .rpc()
   const { data: flowsData, error: flowsError } = await supabaseClient
     .rpc('get_v3_flows', {
       p_phase: phaseKey,
       p_status: 'approved'
     })
   ```

4. **Apply migration:**
   ```bash
   npx supabase db push
   ```

5. **Redeploy edge function:**
   ```bash
   npx supabase functions deploy chat-v3
   ```

6. **Test with Phase 1 conversation:**
   - Start new reflection
   - Verify database content is used (look for "You showed up" acknowledgments)
   - Verify phase progression happens naturally

---

## Verification Checklist

After implementing fix:

- [ ] Query `get_v3_flows('issue', 'approved')` returns ~10 rows
- [ ] chat-v3 logs show "📚 Retrieved 10 approved flows for phase issue"
- [ ] Response uses database content (not AI generation fallback)
- [ ] Phase 1 → Phase 2 transition happens naturally (3-5 turns, not 12+)
- [ ] BeAligned tone restored ("You showed up" not "It sounds like")
- [ ] Conversation traces show `data_driven: true` in metadata

---

## Related Files

**Database:**
- `supabase/migrations/20251014000000_create_chat_versions_system.sql` - v3_vector schema creation
- `supabase/migrations/20251015_extend_v3_flows_for_data_driven.sql` - adds `kind` column
- `supabase/migrations/20250115_seed_v3_content.sql` - seed data for all phases

**Edge Function:**
- `supabase/functions/chat-v3/index.ts:725-748` - flows query (BROKEN)
- `supabase/functions/shared/flow/composer.ts` - composes snippets into responses
- `supabase/functions/shared/flow/config.ts` - phase configuration loader

**Type Definitions:**
- `supabase/functions/shared/flow/composer.ts:39-47` - FlowSnippet interface
- `supabase/functions/chat-v3/index.ts:70-169` - calculateScore function

---

## Next Steps

1. **Create RPC function** for v3_flows access
2. **Update chat-v3/index.ts** to use RPC instead of .from()
3. **Test database access** with examination script
4. **Deploy and verify** Phase 1 conversation uses database content
5. **Populate remaining phases** (if Phase 2-7 content missing)

---

**Status:** Ready for implementation
**Blocker:** Yes - entire v3 data-driven architecture depends on this fix
**User Impact:** High - every v3 conversation affected
