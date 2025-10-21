# Phase 1→2 Realignment - Implementation Complete

## Overview

Successfully implemented ChatGPT's Phase 1→2 realignment plan to fix emotional containment and bridge/nudge separation in BeAligned v3.

**Deployment Status:** ✅ Deployed to production (`chat-v3` edge function)

---

## ✅ Completed Tasks

### 1. Database Content - Phase 1 & 2 Prompt Families

**Added 42 prompt variants across 14 families:**

#### Phase 1 (Issue) Families:
- `p1_contain` (3 variants) - Warm containment, no emotion probing
- `p1_grounding_recap` (3 variants) - Headers to ground conversation
- `p1_distill_choices` (3 variants) - 2-3 choice frames to name situation
- `p1_sentence_stem` (3 variants) - Finish-the-sentence stems
- `issue_deepen_tier_0` (3 variants) - Stay descriptive, no emotion
- `issue_deepen_tier_1` (3 variants) - Clarify details, stay factual
- `issue_deepen_tier_2` (3 variants) - Narrow focus to core
- `issue_deepen_tier_3` (3 variants) - Final clarification, prepare for bridge
- `bridge_issue_to_feelings` (3 variants) - ONLY used when advancing Phase 1→2

#### Phase 2 (Feelings) Families:
- `p2_feel_tier_0` (3 variants) - Name the feeling
- `p2_feel_tier_1` (3 variants) - Locate in body
- `p2_feel_tier_2` (3 variants) - Differentiate emotions
- `p2_feel_tier_3` (3 variants) - Scale and name precisely
- `bridge_feelings_to_why` (3 variants) - ONLY used when advancing Phase 2→3

**Database Table:** `v3_vector.flows`
**SQL File:** `APPLY_PHASE_1_2_PROMPT_FAMILIES.sql`

**Key Learnings:**
- PostgreSQL arrays use `ARRAY['tag1','tag2']` syntax, NOT JSON `'["tag1","tag2"]'`
- All rows in `v3_vector.flows` require `flow_node` column (NOT NULL constraint)
- Direct connection (port 5432) works, pooler connection (port 6543) requires complex tenant auth

---

### 2. Guidance Retrieval - Family-Based Selection

**File:** `supabase/functions/shared/flow/guidance.ts`

**New Functions Added:**

#### `retrievePromptsByFamily()`
Returns literal prompt content filtered by family tag for bridge vs nudge selection.

```typescript
export async function retrievePromptsByFamily(
  supabase: any,
  phaseKey: string,
  familyTag: string,
  limit: number = 3,
  excludeIds: string[] = []
): Promise<PromptSnippet[]>
```

**Usage:**
- Phase 1: Retrieve `p1_contain`, `p1_grounding_recap`, etc. based on nudge tier
- Phase 2: Retrieve `p2_feel_tier_0-3` based on nudge tier
- Bridge: Retrieve `bridge_issue_to_feelings` or `bridge_feelings_to_why` when ready

#### `detectEmotionalLanguage()`
Detects emotional words in user input to determine bridge readiness.

```typescript
export function detectEmotionalLanguage(userMessage: string): {
  hasEmotionalLanguage: boolean;
  emotionCategory?: 'anger' | 'hurt' | 'fear' | 'sadness' | 'anxiety' | 'frustration';
  matchedWords: string[];
}
```

**Returns:**
- `hasEmotionalLanguage`: true if emotional words detected
- `emotionCategory`: Primary emotion category matched
- `matchedWords`: Array of matched emotion words

---

### 3. Bridge vs Nudge Separation

**File:** `supabase/functions/chat-v3/index.ts` (lines 701-808)

**Phase 1 (Issue) Logic:**

```typescript
if (phaseKey === 'issue') {
  const emotionDetection = detectEmotionalLanguage(userInput)

  if (emotionDetection.hasEmotionalLanguage && turnsInPhase >= 1) {
    // User naturally moved into emotional territory - BRIDGE
    useBridgePrompt = true
    selectedFamily = 'bridge_issue_to_feelings'

    // Store issue summary for phase memory
    phaseMemory.issue = {
      oneLine: userInput.slice(0, 200),
      emotionCategory: emotionDetection.emotionCategory
    }
  } else {
    // Stay in Phase 1 - NUDGE based on tier
    const tierFamilies = ['p1_contain', 'p1_grounding_recap', 'p1_distill_choices', 'p1_sentence_stem']
    selectedFamily = tierFamilies[Math.min(nudgeLevel, tierFamilies.length - 1)]
  }
}
```

**Phase 2 (Feelings) Logic:**

```typescript
if (phaseKey === 'feelings') {
  const hasNamedFeeling = /\b(angry|hurt|sad|scared|anxious|frustrated|worried|afraid)\b/i.test(userInput)
  const hasPurposeLanguage = /\b(for (my|our) (kid|child|son|daughter)|because|matters|important|care)\b/i.test(userInput)

  if (hasPurposeLanguage && turnsInPhase >= 2) {
    // User naturally moved into "why it matters" - BRIDGE
    useBridgePrompt = true
    selectedFamily = 'bridge_feelings_to_why'

    // Store feelings summary
    phaseMemory.feelings = {
      namedEmotion: hasNamedFeeling ? userInput.match(/\b(angry|hurt|...)\b/i)?.[0] : 'emotion',
      intensity: detectEmotionalIntensity(userInput)
    }
  } else {
    // Stay in Phase 2 - NUDGE based on tier
    const tierFamilies = ['p2_feel_tier_0', 'p2_feel_tier_1', 'p2_feel_tier_2', 'p2_feel_tier_3']
    selectedFamily = tierFamilies[Math.min(nudgeLevel, tierFamilies.length - 1)]
  }
}
```

**Key Behaviors:**
- **Bridge Detection:** Emotional language (Phase 1) or purpose language (Phase 2)
- **Nudge Selection:** Tier-based family selection (0-3) for gradual deepening
- **Phase Memory:** Stores `issue.oneLine` and `feelings.namedEmotion` for later recall

---

### 4. Phase Memory Implementation

**Storage Location:** `flowState.phase_memory`

**Structure:**
```typescript
{
  issue: {
    oneLine: "He forgot to pick up our son from soccer practice again",
    emotionCategory: "frustration"
  },
  feelings: {
    namedEmotion: "frustrated",
    intensity: 0.6
  }
}
```

**Purpose:**
- Enable later phases to reference what was named in Phase 1
- Track emotional progression from Phase 1→2
- Support Three-Why Recap in Phase 6

**Telemetry:** Logged to `conversation_traces.metadata.phase_memory`

---

### 5. Verb Constraints - Phase 1 Governance

**File:** `supabase/functions/shared/governance/systemPrompt.ts`

**Added to Phase 1:**

```
**VERB CONSTRAINTS FOR PHASE 1:**
- FORBIDDEN VERBS: "explore", "unpack", "dive", "look deeper", "dig", "process", "work through"
- Phase 1 is about NAMING, not EXPLORING
- Use instead: "name", "notice", "describe", "say more", "tell me"
- Example: "What's the situation that's sticking with you?" NOT "Let's explore what's happening"
```

**Rationale:**
- Phase 1 should invite NAMING the situation, not exploring emotions yet
- Containment → Curiosity → Cognition (BeH2O sequence)
- Prevents premature emotional probing before containment is established

---

### 6. Phase 2 Soft Advance Logic

**File:** `supabase/functions/shared/governance/systemPrompt.ts`

**Added to Phase 2:**

```
**SOFT ADVANCE LOGIC - Phase 2 has lower threshold than other phases:**
- Advance to Phase 3 (Why) when:
  • User has named ANY emotion (even surface-level like "angry" or "frustrated")
  • User shows purpose language ("for my kid", "because", "matters")
  • Emotional intensity is clear (even if not fully differentiated)
- Do NOT require:
  • Perfect emotional differentiation (anger → hurt)
  • Body location identification
  • Multiple turns of emotional exploration
- Phase 2 is about NOTICING emotions, not perfecting emotional literacy
- If user names a feeling AND shows why it matters, that's ENOUGH to advance
```

**Rationale:**
- Phase 2 was over-holding users who naturally moved into purpose/meaning
- Emotional NOTICING is sufficient - differentiation is nice-to-have, not required
- When user shows "for my kid" language, they're ready for Phase 3

---

### 7. Purpose-Before-Feelings Routing

**Implementation:** Integrated into Phase 2 bridge detection (line 740)

```typescript
const hasPurposeLanguage = /\b(for (my|our) (kid|child|son|daughter)|because|matters|important|care)\b/i.test(userInput)

if (hasPurposeLanguage && turnsInPhase >= 2) {
  useBridgePrompt = true
  selectedFamily = 'bridge_feelings_to_why'
}
```

**Behavior:**
- Detects when user naturally moves into "why it matters" territory
- Triggers Phase 2→3 bridge prompts instead of deeper emotional exploration
- Honors user's natural progression toward meaning-making

---

### 8. Telemetry Logging

**Conversation Traces Enhanced:**

```typescript
metadata: {
  mode: 'hybrid',
  prompt_family: selectedFamily,      // e.g., 'p2_feel_tier_1'
  bridge_used: useBridgePrompt,       // true/false
  phase_memory: phaseMemory,          // Full phase memory object
  ...
}
```

**Flow State Tracking:**

```typescript
flow_state: {
  ...flowState,
  phase_memory: phaseMemory,
  bridge_used: useBridgePrompt,
  selected_family: selectedFamily
}
```

**Query Examples:**
```sql
-- Find all bridge usages
SELECT * FROM conversation_traces
WHERE metadata->>'bridge_used' = 'true';

-- Track Phase 1 containment prompts
SELECT * FROM conversation_traces
WHERE metadata->>'prompt_family' = 'p1_contain';

-- Analyze Phase 2 tier progression
SELECT metadata->>'prompt_family', COUNT(*)
FROM conversation_traces
WHERE phase = 'feelings'
GROUP BY metadata->>'prompt_family';
```

---

## 🔄 Next Steps: Testing

### Test A: Phase 1 Containment Before Exploration

**User Input:** "He forgot to pick up our son from soccer practice."

**Expected Behavior:**
1. Turn 1: Use `p1_contain` family (containment, not exploration)
2. Turn 2: Use `p1_grounding_recap` or `p1_distill_choices` (stay in naming, no emotional probing)
3. If user says "I'm frustrated" → Bridge to Phase 2 with `bridge_issue_to_feelings`

**Verify:**
- No "explore", "unpack", "dive" verbs in Phase 1
- Bridge only when emotional language detected
- Phase memory stores `issue.oneLine`

---

### Test B: Phase 2 Emotional Exploration with Tiers

**User Input:** "It makes me so angry!"

**Expected Behavior:**
1. Turn 1: Use `p2_feel_tier_0` (name the feeling)
2. Turn 2: Use `p2_feel_tier_1` (locate in body) OR tier 2 (differentiate)
3. If user says "because I want him to be responsible" → Bridge to Phase 3

**Verify:**
- Tier progression (0→1→2→3) based on nudge level
- Bridge when purpose language detected
- Phase memory stores `feelings.namedEmotion`

---

### Test C: Phase 1→2 Bridge Detection

**User Input Sequence:**
1. "He forgot to pick up our son."
2. "Yeah, it really frustrates me."

**Expected Behavior:**
- Turn 1: Phase 1 nudge (p1_contain or p1_grounding_recap)
- Turn 2: Phase 1→2 bridge (`bridge_issue_to_feelings`) because emotional word "frustrates" detected
- Next turn: Phase 2 begins

**Verify:**
- `bridge_used: true` in telemetry
- `selected_family: 'bridge_issue_to_feelings'`
- Phase advances to 'feelings'

---

### Test D: Phase 2 Soft Advance on Purpose Language

**User Input Sequence:**
1. "I feel so frustrated."
2. "Because I want our son to know he can rely on both of us."

**Expected Behavior:**
- Turn 1: Phase 2 nudge (p2_feel_tier_0 or tier_1)
- Turn 2: Phase 2→3 bridge (`bridge_feelings_to_why`) because "because I want" detected
- Next turn: Phase 3 begins

**Verify:**
- `bridge_used: true`
- `selected_family: 'bridge_feelings_to_why'`
- Phase advances to 'why'

---

## 📚 Documentation Created

### Database Access Guide
**File:** `SETUP_DB_ACCESS.md`

**Contents:**
- Working connection string format (Direct vs Pooler)
- PostgreSQL array syntax reference
- Common mistakes to avoid
- Python script for JSON→PostgreSQL array conversion
- Shell alias for quick SQL execution

### Key Takeaways:
- ✅ Use port 5432 (direct), NOT 6543 (pooler)
- ✅ Use `ARRAY['tag1','tag2']` for text[] columns
- ✅ Always include `flow_node` in `v3_vector.flows` inserts

---

## 🎯 Architecture Summary

### BeH2O Sequence: Containment → Curiosity → Cognition

**Phase 1 (Issue):**
- CONTAINMENT first (warm acknowledgment)
- NAMING the situation (no exploration verbs)
- Bridge ONLY when emotional language appears

**Phase 2 (Feelings):**
- CURIOSITY about emotions (gentle exploration)
- Tier-based deepening (name → locate → differentiate → scale)
- Bridge when purpose language appears

**Phase 3+ (Why, Perspective, etc.):**
- COGNITION and meaning-making
- Standard v3.1 hybrid flow continues

---

## 📊 Metrics to Monitor

After deployment, monitor these telemetry queries:

```sql
-- Bridge usage frequency
SELECT
  metadata->>'selected_family' as family,
  COUNT(*) as uses,
  AVG((metadata->>'bridge_used')::boolean::int) as bridge_rate
FROM conversation_traces
WHERE phase IN ('issue', 'feelings')
GROUP BY metadata->>'selected_family'
ORDER BY uses DESC;

-- Phase memory capture rate
SELECT
  phase,
  COUNT(*) as total_turns,
  COUNT(metadata->'phase_memory'->'issue') as issue_memory_count,
  COUNT(metadata->'phase_memory'->'feelings') as feelings_memory_count
FROM conversation_traces
WHERE phase IN ('issue', 'feelings')
GROUP BY phase;

-- Emotional language detection
SELECT
  DATE(created_at) as date,
  COUNT(*) FILTER (WHERE metadata->>'bridge_used' = 'true') as bridges,
  COUNT(*) as total
FROM conversation_traces
WHERE phase = 'issue'
GROUP BY date
ORDER BY date DESC
LIMIT 7;
```

---

## ✅ Deployment Checklist

- [x] Add Phase 1 & 2 prompt families to database
- [x] Create `retrievePromptsByFamily()` function
- [x] Create `detectEmotionalLanguage()` function
- [x] Implement bridge vs nudge separation logic
- [x] Add phase memory tracking
- [x] Add verb constraints to Phase 1 governance
- [x] Add Phase 2 soft advance logic
- [x] Add purpose-before-feelings routing
- [x] Add telemetry logging for bridge/nudge tracking
- [x] Deploy chat-v3 edge function
- [ ] Run Tests A-D with real users
- [ ] Monitor telemetry for 48 hours
- [ ] Adjust thresholds based on data

---

## 🚀 Going Live

**Deployment Command:**
```bash
npx supabase functions deploy chat-v3
```

**Status:** ✅ Deployed successfully at 2025-10-21

**Next:** Run acceptance tests A-D and monitor conversation traces for Phase 1→2 bridge detection accuracy.
