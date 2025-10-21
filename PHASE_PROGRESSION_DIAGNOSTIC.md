# 🧭 BeAligned v3.1 Architecture Diagnostic

**Date:** 2025-10-21
**Issue:** Phase 1→2 progression feels off compared to BeAligned GPT
**Sample Reflection:** Courts/Facebook page access frustration

---

## 🔍 Findings

The current v3.1 hybrid architecture successfully implemented **database-driven governance** and **adaptive nudge tiers**, but Phase 1→2 transitions reveal **two critical misalignments**:

1. **Phase 1 is asking emotional questions** ("what feelings show up for you?") before advancing to Phase 2, violating the **containment-before-curiosity** principle. Phase 1 should focus purely on **naming the situation** (describe, what happened) without emotional probing.

2. **Phase 2 opening lacks differentiation** from Phase 1's bridge language. The user said "frustration and anger" while still IN Phase 1, but Phase 2 then asks "what feelings show up?" as if they hadn't already named feelings. This creates **repetitive loops** and breaks the natural progression.

The architecture is mechanically sound (tier prompts working, phase labels displaying, readiness scoring functional), but the **semantic content** in `phase_prompts.response_guidance` and `v3_vector.flows` doesn't enforce the BeAligned™ phase boundaries.

---

## ⚙️ Architecture Sketch

### Current Control Flow (v3.1 Hybrid)

```
1. User Input Received
   ↓
2. Load Phase Config from `phase_prompts` table
   - phase_number, phase_name, response_guidance
   - validation_keywords (e.g., ["struggle", "hard", "tough"])
   - min_readiness_to_advance (0.55 for Phase 1)
   ↓
3. Score Depth (turns, substantive responses, keywords)
   ↓
4. Detect Validation Keywords
   - Phase 1: struggle, hard, tough, stressful, heavy, difficult
   - Phase 2: ??? (NOT defined - missing feelings keywords!)
   ↓
5. Retrieve Guidance Bullets from `v3_vector.flows`
   - Filter by phase + tier tag (issue_bridge_tier_0, feelings_tier_1, etc.)
   - Falls back to pattern extraction if no tier-specific flows
   - Pass to OpenAI as "guidance" (NOT verbatim prompts)
   ↓
6. Compose System Prompt
   - Base governance: "guide, don't tell" + BeH2O principles
   - Database governance: phase_prompts.response_guidance
   - Guidance bullets: paraphrased patterns from v3_vector.flows
   ↓
7. OpenAI generates response (JSON format enforced)
   ↓
8. Calculate Readiness
   - Base: 0.1 per turn + 0.1 for substantive + keyword boost
   - Phase 1 threshold: 0.55
   - Phase 2+ threshold: 0.90
   ↓
9. Advance Decision
   - If readiness >= threshold AND keywords detected: advance
   - Else: increment nudge_level (0→3) for next tier
   ↓
10. Update flow_state with nudge tracking
```

### Key Tables & Data Flow

**`phase_prompts`** (7 rows, one per phase)
- **Controls:** Phase governance, validation keywords, thresholds
- **Fields:** phase_number, phase_name, response_guidance, validation_keywords, phase_label, phase_emoji
- **Current Issue:** Phase 1's `response_guidance` likely includes emotional language

**`v3_vector.flows`** (approved snippets)
- **Controls:** Tier-based prompt examples, guidance patterns
- **Fields:** flow_node, phase, kind, tags, content, status, steward
- **Current Issue:** Issue→Feelings bridge prompts (tier_0-3) are asking "what feelings show up?" BEFORE advancing

**`conversation_traces`** (telemetry)
- **Tracks:** readiness, phase_advanced, nudge_level, retrieved_ids
- **Use:** Debugging phase progression, not control flow

### Active Functions

**`chat-v3/index.ts`** (main orchestrator)
- Loads phase config via `loadFlowConfig()`
- Scores depth via `scoreDepth()`
- Retrieves guidance via `retrieveGuidanceBullets(phaseKey, depth, nudgeLevel)`
- Calls OpenAI with composed system prompt
- Determines advance via `readyToAdvance(readiness, threshold)`

**`guidance.ts`** (snippet retrieval)
- Filters `v3_vector.flows` by phase + tier tags
- Returns tier-specific content OR extracted patterns
- **Issue:** Returns "what feelings show up?" as Phase 1 guidance

**`systemPrompt.ts`** (prompt composer)
- Combines base governance + DB guidance + guidance bullets
- **Issue:** Not enforcing phase-specific verb constraints

---

## 🚧 Root Causes

### 1. **Phase 1 Guidance Includes Emotional Probing**

**Evidence:**
```
Issue→Feelings Bridge Prompts (in v3_vector.flows):
- Tier 0: "You've named something heavy. When you sit with that, what feelings show up?"
- Tier 1: "What's the hardest part of this for you, underneath the logistics?"
```

**Problem:** These are being used DURING Phase 1 (as bridge prompts to Phase 2), which means Phase 1 is asking about feelings BEFORE the user has completed naming the situation.

**BeAligned Principle Violated:** Phase 1 should be **containment** ("name it, describe it, get it out") with NO emotional probing. Feelings come ONLY in Phase 2.

---

### 2. **Missing Phase 1 Completion Criteria**

**Current Phase 1 Keywords:** `["struggle", "hard", "tough", "stressful", "heavy", "difficult", "overwhelming", "hard time"]`

**Problem:** These detect **emotional weight in the situation**, not **situation completion**. A user can say "I'm frustrated the court didn't give me access" (contains "frustrated" = emotional keyword), and the system thinks Phase 1 is done.

**What's Missing:**
- Phase 1 should detect **situation naming** (who, what, where, when)
- Emotional words should NOT trigger Phase 1 completion
- Phase 1 bridges should VALIDATE the naming ("That sounds significant") without probing emotions

---

### 3. **Phase 2 Doesn't Build on Phase 1 Memory**

**Evidence from transcript:**
```
User (in Phase 1): "a lot of frustration and anger"
Phase 2 Opening: "When you sit with that frustration and anger, what feelings show up for you?"
```

**Problem:** User already named feelings ("frustration and anger") in Phase 1, but Phase 2 asks "what feelings show up?" as if they're starting fresh. This feels **repetitive and tone-deaf**.

**What's Missing:**
- Phase transition should acknowledge what was already shared
- Phase 2 should deepen BEYOND surface emotions already named
- Bridge language: "You mentioned frustration and anger. If you sit with that, what's underneath?"

---

### 4. **Tier Prompts Are Phase-Agnostic**

**Current Implementation:**
- Tier 0-3 prompts are stored in `v3_vector.flows` with tags like `issue_bridge_tier_0`
- These are used when Phase 1 is NOT advancing (nudge escalation)

**Problem:** "Bridge" prompts are being used as RE-PROMPTS within Phase 1, but they're actually TRANSITION prompts to Phase 2. This means:
- Phase 1 loops with "what feelings show up?" (should be Phase 2 opening)
- No true Phase 1 re-prompts exist ("tell me more about what happened")

**What's Missing:**
- **Phase 1 deepening prompts** (tier_0-3): "What else about this situation?" / "Walk me through what happened"
- **Phase 1→2 bridge prompts** (separate category): Used ONLY when advancing, not for nudging

---

### 5. **No Purpose-Before-Feelings Detection**

**From earlier analysis:** Users sometimes jump to Phase 3 language ("because it matters for my kids") while still in Phase 1. The system doesn't detect this and route appropriately.

**BeAligned GPT handles this by:**
- Detecting purpose/values language
- Offering ONE feelings invitation
- Then advancing to Phase 3 (not looping in Phase 2)

**Current system:** No purpose keyword detection implemented.

---

## 💡 Recommended Fixes

### **QUICK WINS** (Database + Content Changes)

#### Fix 1: Remove Emotional Language from Phase 1 Guidance
**Target:** `phase_prompts.response_guidance` for Phase 1

**Current (assumed):**
```
Phase 1: "Validate briefly. Invite naming one concrete situation.
Avoid problem-solving. If emotional weight detected, bridge to Phase 2
with: 'When you sit with that, what feelings show up?'"
```

**Updated:**
```
Phase 1: "Validate showing up, not the situation content. Invite naming
the concrete situation (who, what, where, when). Keep language grounded
and descriptive. NO emotional probing - feelings come in Phase 2.
Use verbs: describe, name, tell me about."
```

---

#### Fix 2: Separate Phase 1 Nudge Prompts from Bridge Prompts
**Target:** `v3_vector.flows` - rename tags and create new content

**NEW Category:** `issue_deepen_tier_0` through `issue_deepen_tier_3`
```sql
-- Phase 1 DEEPENING (not bridging)
INSERT INTO v3_vector.flows (flow_node, phase, kind, tags, status, content) VALUES
('issue_deepen_tier_0_a', 'issue', 'prompt',
 '["issue","issue_deepen","issue_deepen_tier_0","phase_1_name_it"]',
 'approved',
 'Tell me more about what happened.'),

('issue_deepen_tier_1_a', 'issue', 'prompt',
 '["issue","issue_deepen","issue_deepen_tier_1","phase_1_name_it"]',
 'approved',
 'What else about this situation stands out to you?'),

('issue_deepen_tier_2_a', 'issue', 'prompt',
 '["issue","issue_deepen","issue_deepen_tier_2","phase_1_name_it"]',
 'approved',
 'Walk me through what actually happened—start to finish.'),

('issue_deepen_tier_3_a', 'issue', 'prompt',
 '["issue","issue_deepen","issue_deepen_tier_3","phase_1_name_it"]',
 'approved',
 'If you had to describe this in one sentence, what would you say?');
```

**UPDATED Bridge Category:** Keep `issue_bridge_tier_0` but use ONLY when advancing
```sql
-- Phase 1→2 BRIDGE (only when phase_advanced = true)
UPDATE v3_vector.flows SET
  tags = '["issue","phase_transition","issue_to_feelings_bridge","phase_1_complete"]'
WHERE flow_node LIKE 'issue_bridge_tier_%';
```

---

#### Fix 3: Add Phase 2 Validation Keywords
**Target:** `phase_prompts.validation_keywords` for Phase 2

**Currently:** Likely empty or missing

**Add:**
```sql
UPDATE phase_prompts SET
  validation_keywords = to_jsonb(ARRAY[
    'feel','feeling','felt','angry','sad','hurt','scared','frustrated',
    'worried','anxious','overwhelmed','relieved','grateful','hopeful',
    'chest','stomach','throat','tight','knot','tears','shaking'
  ])
WHERE phase_number = 2;
```

---

#### Fix 4: Update Phase 2 Opening Guidance to Build on Phase 1
**Target:** `v3_vector.flows` - feelings_tier_0 prompts

**Current:**
```
"When you picture this, what feelings arise?"
```

**Updated:**
```
"You've named [situation]. When you sit with that, what do you notice in your body?"
"You mentioned [emotion from P1]. If you stay with that feeling, what's underneath?"
```

**Implementation:** This requires the AI to have access to Phase 1 context (already available via conversation history). Update guidance to explicitly reference prior content.

---

### **DEEP CHANGES** (System Logic)

#### Fix 5: Implement Phase-Specific Verb Constraints
**Target:** `systemPrompt.ts` - add phase-specific language rules

```typescript
const PHASE_VERBS: Record<string, { encourage: string[], avoid: string[] }> = {
  issue: {
    encourage: ['describe', 'name', 'tell', 'explain', 'happened'],
    avoid: ['feel', 'feeling', 'emotion', 'upset', 'angry', 'hurt']
  },
  feelings: {
    encourage: ['feel', 'notice', 'sense', 'body', 'chest', 'stomach'],
    avoid: ['think', 'should', 'because', 'want', 'hope', 'need']
  },
  why: {
    encourage: ['care', 'matter', 'important', 'hope', 'want', 'value'],
    avoid: ['should', 'have to', 'must']
  }
  // ... etc
}

// Add to system prompt composition:
const phaseLanguageGuidance = `
CRITICAL PHASE ${phaseNumber} LANGUAGE CONSTRAINTS:
- Encourage these verbs: ${PHASE_VERBS[phaseKey].encourage.join(', ')}
- AVOID these words: ${PHASE_VERBS[phaseKey].avoid.join(', ')}
`
```

---

#### Fix 6: Implement Bridge vs. Nudge Logic
**Target:** `chat-v3/index.ts` - differentiate tier usage

**Current:** All tier prompts used for nudging (when not advancing)

**Updated:**
```typescript
// Determine which tier tag to use
let tierTag: string

if (phaseAdvanced) {
  // Use BRIDGE prompt for phase transition
  tierTag = `${phaseKey}_to_${nextPhaseKey}_bridge`
} else {
  // Use DEEPENING prompt for nudging within phase
  tierTag = `${phaseKey}_deepen_tier_${nudgeLevel}`
}

const guidance = await retrieveGuidanceBullets(
  supabaseClient,
  phaseKey,
  depthScore,
  tierTag,  // Pass tier tag instead of nudgeLevel
  lastUsedIds
)
```

---

#### Fix 7: Add Purpose-Before-Feelings Detection
**Target:** `chat-v3/index.ts` - expand keyword detection

```typescript
// After detecting Phase 1 keywords
const purposeKeywords = ['because', 'for my', 'for our', 'kids', 'children',
                         'matter', 'important', 'care about', 'want', 'hope'];
const hasPurposeLanguage = purposeKeywords.some(kw =>
  userInput.toLowerCase().includes(kw)
);

if (phaseKey === 'issue' && hasPurposeLanguage && !emotionKeywords.detected) {
  // User jumped to Phase 3 language - offer ONE feelings invite, then advance
  advanceReason = 'purpose_precedes_feelings';
  forceAdvance = true;  // Skip extended Phase 2 exploration
}
```

---

#### Fix 8: Implement Phase Summary Memory
**Target:** `flow_state` schema + `chat-v3/index.ts`

**Add to FlowState:**
```typescript
interface FlowState {
  // ... existing fields
  phase_summaries?: Record<string, {
    key_language: string[];      // User's exact words
    themes: string[];            // Detected themes (anger, values, etc.)
    completion_signal: string;   // Why we advanced
  }>;
}
```

**Update Phase 2 opening to reference Phase 1 summary:**
```typescript
const phase1Summary = flowState.phase_summaries?.issue;
const userLanguage = phase1Summary?.key_language?.slice(0, 3).join(', ') || 'this';

const contextualGuidance = `
Phase 1 Context: User named "${userLanguage}"
Your Phase 2 opening should BUILD on this, not repeat the question.
Example: "You mentioned ${userLanguage}. When you sit with that, what comes up in your body?"
`;
```

---

## 🧠 BeH2O Alignment Summary

The BeAligned™ framework follows **Containment → Curiosity → Cognition**:

| Phase | BeH2O Principle | Current Violation | Fix Restores |
|-------|-----------------|-------------------|--------------|
| **Phase 1: Name It** | **Containment** - Safe space to describe situation without judgment or probing | Asking "what feelings show up?" = premature curiosity | Remove emotional language; focus on describing (who/what/when) |
| **Phase 2: Feel It** | **Curiosity** - Gentle exploration of emotional layers after containment established | Starting fresh ("what feelings?") instead of deepening | Build on Phase 1 memory; ask what's BENEATH already-named emotions |
| **Phase 3: Why It Matters** | **Meaning** - Connect emotions to values/purpose | (Not yet reached in sample) | Purpose detection prevents Phase 2 loops |

### Restoration Path:

1. **Containment** is restored when Phase 1 focuses purely on situation naming (describe, tell me, what happened) with NO emotional probing

2. **Curiosity** is restored when Phase 2 builds on what was named in Phase 1, deepening into body sensations and emotional layers beneath surface feelings

3. **Cognition** is enabled when Phase 3 can access clean emotional data from Phase 2, connecting it to purpose/values

### Key Architectural Principle:

**Each phase should have THREE distinct prompt categories:**
1. **Opening** - First prompt when entering the phase
2. **Deepening** - Tier 0-3 nudges to explore within the phase
3. **Bridge** - Transition prompt to next phase (used ONLY when advancing)

**Current architecture conflates Deepening + Bridge**, causing Phase 1 to use Phase 2 language before advancing.

---

## 🎯 Implementation Priority

### **SPRINT 1: Content Fixes** (2-4 hours)
1. ✅ Update Phase 1 `response_guidance` (remove emotional language)
2. ✅ Create `issue_deepen_tier_0-3` prompts in `v3_vector.flows`
3. ✅ Retag existing `issue_bridge_tier_*` as phase transition only
4. ✅ Add Phase 2 validation keywords
5. ✅ Update `feelings_tier_0` to build on Phase 1 context

### **SPRINT 2: Logic Separation** (4-8 hours)
6. ⚙️ Implement bridge vs. nudge tier selection in `chat-v3/index.ts`
7. ⚙️ Add phase-specific verb constraints to system prompt
8. ⚙️ Deploy and test with PFA scenario

### **SPRINT 3: Memory Architecture** (8-16 hours)
9. 🧠 Add `phase_summaries` to `flow_state`
10. 🧠 Implement purpose-before-feelings detection
11. 🧠 Build contextual prompt composition using phase memory
12. 🧠 Add telemetry for semantic drift detection

---

## 📊 Success Metrics

**Phase 1 Success:**
- User describes situation without being asked about feelings
- AI validates naming ("That sounds significant") without emotional probing
- Advance only when situation is clear (who/what/when), not when emotions mentioned

**Phase 2 Success:**
- Opening acknowledges what was named in Phase 1
- Questions deepen BEYOND surface emotions already mentioned
- Body-based language ("where do you feel this?") after emotional labels named

**Overall:**
- Zero repetitive loops (no "what feelings?" after user already said "frustration")
- Natural progression feels like GPT (containment → curiosity → cognition)
- Telemetry shows clean phase boundaries (no premature emotional probing)

---

**End of Diagnostic Report**
