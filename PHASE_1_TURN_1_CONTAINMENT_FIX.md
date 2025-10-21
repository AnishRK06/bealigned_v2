# Phase 1 Turn 1 Containment Fix

## Issue Identified

**Date:** 2025-10-21
**Severity:** Critical - Breaks BeH2O containment sequence

### The Problem

Our app was jumping to Phase 2 bridge prompts on the **first turn** of Phase 1, violating the core BeH2O principle of **Containment → Curiosity → Cognition**.

### Example Comparison

**User Input:**
> "Our son Ethan is in 3rd party placement and he is effectively using the system to maintain isolation from authority."

**❌ Our App (Before Fix):**
```
You've brought up a situation that sounds challenging. It seems like there's
a lot happening with Ethan and how he's interacting with the system.
As you hold that, what are you feeling right now?
```

**Problems:**
1. Used bridge language ("As you hold that, what are you feeling?") on Turn 1
2. Asked about feelings immediately (Phase 2 language)
3. Skipped containment and grounding
4. No warm acknowledgment or reflection

**✅ BeAligned GPT (Correct):**
```
Thank you for naming that. That's a big and layered situation — and it sounds
like one that brings up a lot of concern. When you say Ethan is using the system
to maintain isolation from authority, that tells me you're seeing a pattern that
doesn't feel healthy or sustainable for him — or for the relationships around him.

You've already taken a strong first step by pausing to reflect here. Let's keep going.
```

**What's Right:**
1. ✅ Warm containment: "Thank you for naming that"
2. ✅ Reflective mirroring: Paraphrases the situation back
3. ✅ Stays descriptive: No emotional probing
4. ✅ Acknowledges showing up: "You've already taken a strong first step"
5. ✅ Only then advances to Phase 2

---

## Root Cause

**File:** `supabase/functions/chat-v3/index.ts` (line 713)

**Buggy Code:**
```typescript
if (emotionDetection.hasEmotionalLanguage && turnsInPhase >= 1) {
  useBridgePrompt = true
  selectedFamily = 'bridge_issue_to_feelings'
}
```

**Problem:** `turnsInPhase >= 1` allowed bridge on Turn 1 because:
- User enters Phase 1 with `turnsInPhase = 0`
- After processing Turn 1, `turnsInPhase` becomes 1
- BUT the condition checks `>= 1`, which is TRUE on Turn 1
- This caused bridge prompts to fire on the very first turn

**Visual Timeline:**
```
Turn 1: turnsInPhase = 0 → Processing → turnsInPhase becomes 1
        Condition: turnsInPhase >= 1 → TRUE ❌ (should be FALSE)
        Result: Bridge prompt used (WRONG)

Turn 2: turnsInPhase = 1 → Processing → turnsInPhase becomes 2
        Condition: turnsInPhase >= 1 → TRUE ✅
        Result: Bridge prompt considered (CORRECT)
```

---

## The Fix

**New Logic:**

```typescript
if (turnsInPhase === 0) {
  // First turn in Phase 1 - ALWAYS contain, never bridge
  selectedFamily = 'p1_contain'
  console.log(`🌿 Phase 1 Turn 1: Using containment (p1_contain)`)
} else if (emotionDetection.hasEmotionalLanguage && turnsInPhase >= 2) {
  // Turn 3+: User has shown emotional language - use bridge prompt
  useBridgePrompt = true
  selectedFamily = 'bridge_issue_to_feelings'
} else {
  // Turn 2+: Stay in Phase 1 - use nudge prompts based on tier
  const tierFamilies = [
    'p1_grounding_recap',   // Tier 0: Grounding
    'p1_distill_choices',   // Tier 1: Distillation
    'p1_sentence_stem',     // Tier 2: Sentence stems
    'issue_deepen_tier_0'   // Tier 3: Deepen
  ]
  selectedFamily = tierFamilies[Math.min(nudgeLevel, tierFamilies.length - 1)]
}
```

**Key Changes:**

1. **Explicit Turn 1 Check:** `if (turnsInPhase === 0)`
   - Guarantees Turn 1 ALWAYS uses `p1_contain`
   - No bridge, no tier progression, just containment

2. **Bridge Threshold Raised:** `turnsInPhase >= 2`
   - Turn 1: Containment only
   - Turn 2: Grounding/distillation (nudge)
   - Turn 3+: Bridge if emotional language detected

3. **Tier Families Adjusted:**
   - Removed `p1_contain` from tier array (now reserved for Turn 1 only)
   - Turn 2+ starts with `p1_grounding_recap`

---

## Expected Behavior After Fix

### Turn 1: Containment Only

**User:** "Our son Ethan is in 3rd party placement..."

**App Should:**
- Use `p1_contain` family prompts:
  - "Thanks for being real about how charged this feels. I am here with you."
  - "I hear you. Let us take this one step at a time."
  - "This is a safe space to name what is really going on."
- Store `issue.oneLine` in phase memory
- NO bridge language
- NO emotional probing

### Turn 2: Grounding or Distillation

**User:** "Yeah, it's been really frustrating."

**App Should:**
- Detect emotional word "frustrating"
- Stay in Phase 1 (Turn 2, not 3 yet)
- Use `p1_grounding_recap` or `p1_distill_choices`
- Example: "Let me reflect back what I am hearing:"

### Turn 3+: Bridge if Emotional Language Continues

**User:** "I just feel so angry about it."

**App Should:**
- Detect emotional word "angry"
- Check `turnsInPhase >= 2` → TRUE (Turn 3)
- Use `bridge_issue_to_feelings` prompt
- Example: "You have named the situation. Before we move on, let us notice how it lands inside you."
- Advance to Phase 2

---

## BeH2O Sequence Restored

This fix restores the proper **Containment → Curiosity → Cognition** sequence:

**Turn 1: Containment**
- Warm acknowledgment
- Safe space established
- No emotional probing

**Turn 2: Curiosity (if needed)**
- Grounding recap
- Gentle clarification
- Still no emotional probing

**Turn 3+: Transition to Emotion**
- Bridge to feelings when user naturally shows emotional language
- Honors containment-first principle

---

## Deployment

**Command:**
```bash
npx supabase functions deploy chat-v3
```

**Status:** ✅ Deployed successfully

**Timestamp:** 2025-10-21 (Phase 1 Turn 1 fix)

---

## Testing

### Test Case: Phase 1 Turn 1 Should Use p1_contain

**Input:** Any initial situation statement

**Expected Output:** Should use `p1_contain` family prompts ONLY

**Verify:**
```sql
SELECT
  user_input,
  ai_response,
  metadata->>'selected_family' as family,
  metadata->>'bridge_used' as bridge
FROM conversation_traces
WHERE phase = 'issue'
  AND turn_index = 0
ORDER BY created_at DESC
LIMIT 10;
```

**Expected Results:**
- `selected_family`: `'p1_contain'`
- `bridge_used`: `null` or `false`
- Response should NOT ask about feelings

---

## Related Documents

- `PHASE_1_2_REALIGNMENT_COMPLETE.md` - Full implementation guide
- `SETUP_DB_ACCESS.md` - Database access guide
