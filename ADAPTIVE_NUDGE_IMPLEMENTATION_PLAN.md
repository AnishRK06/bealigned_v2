# Adaptive Nudge System - Implementation Plan

## Status: IN PROGRESS

### ✅ Completed
1. SQL for tiered prompts created (`EXECUTE_tier_prompts.sql`)
2. FlowState types updated with nudge tracking fields
3. `retrieveGuidanceBullets()` updated to support tier filtering and excludeIds

### 🔄 In Progress
Adding adaptive nudge logic to chat-v3/index.ts

### ⏳ Remaining Tasks

#### 1. Chat-v3 Changes (Phases 1-6 handling block)

**Location:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/chat-v3/index.ts` around line 690-800

**Changes Needed:**

```typescript
// A) Extract/initialize nudge state
const nudgeLevel = flowState?.nudge_level?.[phaseKey] ?? 0;
const promptClassesHistory = flowState?.prompt_classes_history?.[phaseKey] ?? [];
const lastUsedIds = flowState?.last_used_snippet_ids ?? [];

// B) Calculate depth (EXISTING)
const depthScore = scoreDepth({...});

// C) Call retrieveGuidanceBullets with nudge parameters (UPDATE EXISTING CALL)
const guidance = await retrieveGuidanceBullets(
  supabaseClient,
  phaseKey,
  depthScore,
  nudgeLevel,  // NEW
  lastUsedIds  // NEW
);

// D) Compose system prompt (EXISTING - already updated)
const systemPrompt = composeGovernancePrompt(..., phaseCfg.response_guidance);

// E) Detect completion signals (NEW - expand existing keyword detection)
const emotionKW = detectValidationKeywords(userInput, phaseCfg.validation_keywords || []);

// NEW: Expanded signals for Phase 2 (feelings)
const hasBody = /\b(chest|stomach|throat|head|shoulders|tight|knot|nausea|butterflies)\b/i.test(userInput);
const hasScale = /\b(0|1|2|3|4|5|6|7|8|9|10)\b|\b(on a scale|out of ten)\b/i.test(userInput);
const valueLink = /\b(because|it matters|important|i care)\b/i.test(userInput);

// F) Purpose-before-feelings routing (NEW)
if (phase_prompts table has Phase 3 keywords) {
  const purposeKW = detectValidationKeywords(userInput, whyCfg.validation_keywords || []);
  if ((phaseKey === 'issue' || phaseKey === 'feelings') && purposeKW.met && !emotionKW.met) {
    // User gave purpose answer, need ONE feelings invite
    advanceReason = 'purpose_precedes_feelings';
    // Force use of tier_0 feelings prompt
  }
}

// G) Calculate readiness with expanded signals (UPDATE EXISTING)
let readiness = depthScore;
if (keywordCheck.met) {
  readiness = Math.min(1.0, readiness + 0.2);
}

// NEW: Boost for alternate signals in Phase 2
if (phaseKey === 'feelings') {
  if (hasBody || hasScale) readiness += 0.10;
  if (valueLink) readiness += 0.05;
}

// H) Soft advance rule (NEW)
const okFeeling = emotionKW.met || hasBody || hasScale || valueLink;
let softAdvance = false;
if (phaseKey === 'feelings' && turnsInPhase >= 3 && okFeeling) {
  softAdvance = true;
  advanceReason = 'sufficient_signal';
}

// I) Determine if advancing (UPDATE EXISTING)
const advanceDecision = readyToAdvance(readiness, keywordCheck.met, phaseCfg.min_readiness_to_advance);
const phaseAdvanced = advanceDecision.canAdvance || forceAdvance || softAdvance;

// J) Update flow state with nudge tracking (NEW)
const nextNudgeLevel = phaseAdvanced ? 0 : Math.min(3, nudgeLevel + 1);
const updatedClassesHistory = [...promptClassesHistory, tierTag].slice(-5);
const updatedUsedIds = [...lastUsedIds, ...guidance.retrieved_ids].slice(-10);

flowState.nudge_level = {
  ...(flowState.nudge_level || {}),
  [phaseKey]: nextNudgeLevel
};
flowState.prompt_classes_history = {
  ...(flowState.prompt_classes_history || {}),
  [phaseKey]: updatedClassesHistory
};
flowState.last_used_snippet_ids = updatedUsedIds;

// K) Add telemetry logging (NEW)
console.log(`🎯 Nudge: level=${nudgeLevel} tier=${tierTag} turns=${turnsInPhase}`);
console.log(`📊 Signals: emotion=${emotionKW.met} body=${hasBody} scale=${hasScale} value=${valueLink} purpose=${purposeKW?.met}`);
```

#### 2. Additional Helper Function

Create `detectPurposeBeforeFeelings()` helper:

```typescript
function detectPurposeBeforeFeelings(
  userInput: string,
  phaseKey: string,
  whyKeywords: string[],
  feelingsKeywords: string[]
): { met: boolean; shouldBridge: boolean } {
  const purposeKW = detectValidationKeywords(userInput, whyKeywords);
  const emotionKW = detectValidationKeywords(userInput, feelingsKeywords);

  if ((phaseKey === 'issue' || phaseKey === 'feelings') && purposeKW.met && !emotionKW.met) {
    return { met: true, shouldBridge: true };
  }
  return { met: false, shouldBridge: false };
}
```

#### 3. Testing Checklist

After implementation:

1. **Execute SQL** (`EXECUTE_tier_prompts.sql`) in Supabase console
2. **Deploy chat-v3** edge function
3. **Test PFA scenario:**
   - Input: "My wife filed a PFA. Struggle to co-parent."
   - Expected: Tier 0 prompt, no repeats
   - If loops: Should escalate to tier 1, tier 2, etc.
   - Turn 3: Should soft-advance if body/scale/value detected

4. **Test purpose-before-feelings:**
   - Input: "how troubling this must be for our sons"
   - Expected: ONE feelings invite, then advance

5. **Verify logs:**
   ```
   🎯 Nudge: level=0 tier=issue_bridge_tier_0 turns=1
   📊 Signals: emotion=true body=false scale=false value=false
   📊 Readiness: 0.55 | Threshold: 0.55 | Advance: YES | Reason: threshold_met
   ```

## Files Modified

1. ✅ `/Users/robertmann/Projects/bealigned_v2/supabase/functions/shared/types.ts`
2. ✅ `/Users/robertmann/Projects/bealigned_v2/supabase/functions/shared/flow/guidance.ts`
3. ⏳ `/Users/robertmann/Projects/bealigned_v2/supabase/functions/chat-v3/index.ts` (in progress)

## Files Created

1. ✅ `/Users/robertmann/Projects/bealigned_v2/EXECUTE_tier_prompts.sql`
2. ✅ `/Users/robertmann/Projects/bealigned_v2/supabase/migrations/20251020_adaptive_nudge_tier_prompts.sql`

## Next Immediate Step

Implement sections D-K in chat-v3/index.ts around the phases 1-6 handling block (lines 690-800).
