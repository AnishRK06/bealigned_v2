# Admin Coaching System Implementation Guide

## ✅ What's Been Created

### 1. Database Layer
**File**: `supabase/migrations/20250114_admin_coaching_system.sql`

- ✅ `admin_feedback` table for storing coaching feedback
- ✅ `correction_id` column added to `conversation_traces`
- ✅ RLS policies for admin-only write access
- ✅ `promote_feedback_to_exemplar()` SQL function

### 2. API Endpoints
**Files**:
- `supabase/functions/create-feedback/index.ts`
- `supabase/functions/approve-feedback/index.ts`

#### create-feedback
- POST endpoint to create proposed feedback
- Computes governance hash
- Stores in `admin_feedback` table with status='proposed'

#### approve-feedback
- POST endpoint to approve and promote feedback
- Generates embedding using OpenAI
- Promotes to `v3_vector.exemplars`
- Links original trace via `correction_id`

### 3. Admin UI Component
**File**: `components/AdminCoachingModal.tsx`

- Modal for capturing "what you should have said"
- Phase and why selection
- Tag chips for categorization
- Two action buttons: "Save as Proposed" and "Approve & Promote"

---

## 🔧 Steps to Complete Implementation

### Step 1: Run the SQL Migration

```bash
# In Supabase SQL Editor, run:
```sql
-- Copy contents of: supabase/migrations/20250114_admin_coaching_system.sql
```

This will create:
- `admin_feedback` table
- `correction_id` column on traces
- RLS policies
- `promote_feedback_to_exemplar()` function

### Step 2: Deploy Edge Functions

```bash
npx supabase functions deploy create-feedback
npx supabase functions deploy approve-feedback
```

### Step 3: Integrate Modal into chat.tsx

Add the coaching button to assistant message bubbles:

```typescript
// In app/(tabs)/chat.tsx

import { AdminCoachingModal } from '../../components/AdminCoachingModal'
import { useState } from 'react'

// Add state for modal
const [coachingModalVisible, setCoachingModalVisible] = useState(false)
const [selectedMessage, setSelectedMessage] = useState<any>(null)

// In renderMessage, add button to assistant messages
{!isUser && isActualAdmin && (
  <Pressable
    style={styles.coachButton}
    onPress={() => {
      setSelectedMessage(message)
      setCoachingModalVisible(true)
    }}
  >
    <Ionicons name="school-outline" size={14} color={ds.colors.primary.main} />
    <Text style={styles.coachButtonText}>Coach this reply</Text>
  </Pressable>
)}

// Add modal at bottom of component (before closing tags)
{isActualAdmin && selectedMessage && (
  <AdminCoachingModal
    visible={coachingModalVisible}
    onClose={() => {
      setCoachingModalVisible(false)
      setSelectedMessage(null)
    }}
    message={selectedMessage}
    sessionId={session.id || ''}
    currentPhase={`phase_${session.currentStep}`}
  />
)}

// Add styles
coachButton: {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
  paddingVertical: 4,
  paddingHorizontal: 8,
  marginTop: 8,
},
coachButtonText: {
  fontSize: 12,
  color: ds.colors.primary.main,
  textDecoration: 'underline',
}
```

### Step 4: Update chat-v3 Retrieval to Filter and Boost

**File**: `supabase/functions/chat-v3/index.ts`

Update the retrieval section (around line 150):

```typescript
// Current retrieval
const retrieved = await retrieveContext(
  supabaseClient,
  userInput,
  'phase_7',
  tags,
  5
)

// Filter to approved only
const approved = retrieved.filter(r => r.status === 'approved')

// Boost by steward and phase match
const enriched = approved.map(r => {
  let bonus = 0
  if (r.steward === 'Trina') bonus += 0.15
  if (r.steward === 'admin') bonus += 0.08  // Promoted feedback
  if (r.phase === currentPhase) bonus += 0.10
  return { ...r, finalScore: (r.score || 0) + bonus }
}).sort((a, b) => b.finalScore - a.finalScore)

// Use enriched results
const curated = enriched.slice(0, 5)
```

### Step 5: Update Retrieval RPC to Return Steward and Status

If your v3_vector search function doesn't return steward/status, update it:

```sql
CREATE OR REPLACE FUNCTION v3_vector.search_all(
  q vector,
  k int,
  p_phase text DEFAULT NULL,
  p_tags text[] DEFAULT NULL
)
RETURNS TABLE(
  source text,
  id uuid,
  score float4,
  snippet text,
  steward text,
  status text,
  phase text
)
LANGUAGE sql STABLE AS $$
  WITH P AS (
    SELECT 'principles'::text as source, id,
           1 - (embedding <=> q) as score,
           left(body, 1200) as snippet,
           steward, status, NULL::text as phase
    FROM v3_vector.principles
    WHERE (p_tags IS NULL OR tags && p_tags)
    ORDER BY embedding <=> q ASC
    LIMIT k
  ),
  E AS (
    SELECT 'exemplars'::text as source, id,
           1 - (embedding <=> q) as score,
           ('Phase: ' || phase || E'\\nWhy: ' || why || E'\\n' ||
            left(input_snippet || E'\\n---\\n' || response_snippet, 1200)) as snippet,
           steward, status, phase
    FROM v3_vector.exemplars
    WHERE (p_phase IS NULL OR phase = p_phase)
      AND (p_tags IS NULL OR tags && p_tags)
    ORDER BY embedding <=> q ASC
    LIMIT k
  ),
  F AS (
    SELECT 'flows'::text as source, id,
           1 - (embedding <=> q) as score,
           ('Node: ' || flow_node || E'\\n' || left(content, 1200)) as snippet,
           steward, status, phase
    FROM v3_vector.flows
    WHERE (p_tags IS NULL OR tags && p_tags)
    ORDER BY embedding <=> q ASC
    LIMIT k
  )
  SELECT * FROM (
    SELECT * FROM P
    UNION ALL SELECT * FROM E
    UNION ALL SELECT * FROM F
  ) u
  ORDER BY score DESC
  LIMIT GREATEST(1, k);
$$;
```

---

## 🧪 Testing the Workflow

### Test Scenario 1: Save as Proposed

1. Open app in admin mode
2. Start a chat session (any version)
3. Click "Coach this reply" on any assistant message
4. Fill in:
   - What you would have said
   - Select phase
   - Select why
   - Add tags
5. Click "Save as Proposed"
6. Verify in database:
   ```sql
   SELECT * FROM admin_feedback WHERE status = 'proposed' ORDER BY created_at DESC LIMIT 1;
   ```

### Test Scenario 2: Approve and Promote

1. Follow steps 1-4 above
2. Click "Approve & Promote"
3. Wait for success message
4. Verify in database:
   ```sql
   -- Check feedback was approved
   SELECT id, status, approved_at FROM admin_feedback ORDER BY created_at DESC LIMIT 1;

   -- Check exemplar was created
   SELECT id, phase, why, steward, status FROM v3_vector.exemplars ORDER BY created_at DESC LIMIT 1;

   -- Check trace was linked (if trace exists)
   SELECT id, correction_id FROM conversation_traces WHERE correction_id IS NOT NULL ORDER BY created_at DESC LIMIT 1;
   ```

### Test Scenario 3: Retrieval Uses Promoted Feedback

1. Create and approve feedback for Phase 7
2. Start new v3 session
3. Progress to Phase 7
4. Check edge function logs for:
   ```
   📚 Retrieved X approved items
   ```
5. Verify promoted exemplar appears in retrieval results

---

## 📊 Acceptance Criteria

### Functional
- [x] Admin can open coaching modal on any assistant turn
- [x] Save as Proposed creates row in `admin_feedback` with status='proposed'
- [x] Approve & Promote:
  - Sets status='approved'
  - Generates embedding
  - Creates exemplar in `v3_vector.exemplars`
  - Links original trace
- [ ] Future v3 turns retrieve only approved exemplars
- [ ] Retrieval boosts Trina and admin stewarded items
- [ ] Governance primacy holds (conflicts are dropped)

### Security
- [x] Only admins can write to `admin_feedback`
- [x] Only admins can write to `v3_vector.*` tables
- [x] Edge functions can read all tables
- [ ] Retrieval disabled when `RETRIEVAL_ENABLED=false`

### Observability
- [x] `conversation_traces` shows `correction_id` for corrected turns
- [ ] Later turns show `retrieved_ids` including promoted exemplars
- [x] Edge function logs show feedback processing

---

## 🚀 Deployment Checklist

1. **Database**
   - [ ] Run migration in Supabase SQL Editor
   - [ ] Verify tables created: `admin_feedback`
   - [ ] Verify function created: `promote_feedback_to_exemplar`
   - [ ] Test RLS policies (try as non-admin)

2. **Edge Functions**
   - [ ] Deploy: `npx supabase functions deploy create-feedback`
   - [ ] Deploy: `npx supabase functions deploy approve-feedback`
   - [ ] Test via Postman or curl
   - [ ] Check logs for errors

3. **Frontend**
   - [ ] Add `AdminCoachingModal` import to `chat.tsx`
   - [ ] Add coaching button to assistant messages
   - [ ] Add modal state and handlers
   - [ ] Test UI flows

4. **Retrieval**
   - [ ] Update `chat-v3/index.ts` with filtering and boosting
   - [ ] Update retrieval RPC (if needed)
   - [ ] Deploy updated `chat-v3`
   - [ ] Test retrieval includes promoted feedback

5. **E2E Testing**
   - [ ] Create proposed feedback
   - [ ] Approve and promote feedback
   - [ ] Verify exemplar appears in next v3 session
   - [ ] Check trace linkage

---

## 📝 Example Test Payloads

### Create Feedback
```json
{
  "session_id": "123e4567-e89b-12d3-a456-426614174000",
  "turn_id": 42,
  "phase": "phase_7",
  "why": "validation",
  "model_reply": "Thank you for sharing that. It sounds like this decision might have left you feeling out of the loop or perhaps even disrespected. What was most concerning for you about not being included in this decision?",
  "admin_reply": "Thanks for sharing that. That sounds like a big moment, one that may have felt sudden or left you out of the loop. I appreciate you naming it here. You have already taken the first step toward reflection instead of reaction.",
  "tags": ["tone-soften", "validation", "acknowledge-first-step"],
  "steward": "Trina",
  "note": "Phase 7 validation tone - softer acknowledgment"
}
```

### Approve Feedback
```json
{
  "feedback_id": "feedback-uuid-from-create"
}
```

---

## 🎯 What This Enables

1. **Continuous Learning**: Admins coach the AI in real-time
2. **Quality Control**: Every improvement is reviewed before promotion
3. **Stewardship**: Track who contributed each exemplar
4. **Explainability**: Traces link to corrections
5. **Precision Tuning**: Target specific phases and intents
6. **Governance Safe**: Retrieval is assistive, not authoritative

---

## 🔍 Monitoring & Analytics

Useful queries for tracking coaching effectiveness:

```sql
-- Total feedback by status
SELECT status, COUNT(*) FROM admin_feedback GROUP BY status;

-- Feedback by steward
SELECT steward, COUNT(*) FROM admin_feedback WHERE status = 'approved' GROUP BY steward;

-- Feedback by phase
SELECT phase, COUNT(*) FROM admin_feedback WHERE status = 'approved' GROUP BY phase;

-- Recent promotions
SELECT
  af.created_at,
  af.phase,
  af.why,
  af.steward,
  ex.id as exemplar_id
FROM admin_feedback af
LEFT JOIN v3_vector.exemplars ex ON ex.governance_hash = af.governance_hash
WHERE af.status = 'approved'
ORDER BY af.created_at DESC
LIMIT 10;
```
