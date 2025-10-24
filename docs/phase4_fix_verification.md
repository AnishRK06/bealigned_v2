# Phase 4 Programmatic Enforcement - Fix Verification

**Date Deployed:** October 24, 2025
**Session Before Fix:** 3406e6e5-8e0c-4663-aa56-beb2de7a0044 (Phase 4 loop occurred at 18:06 UTC)
**Fix Type:** Option 2 - Programmatic Turn Counting + Emergency Override

## Problem Summary

### What Was Failing
The AI was ignoring all text-based governance rules in Phase 4 (Step Into Co-Parent's Shoes) and asking multiple exploratory questions instead of validating after the first user response. This violated the GPT gold standard and created frustrating repetition loops.

### Failed Attempts
1. **"2-Question Maximum" Rule** (Session fccb2fd0) - AI ignored guidance and asked exploratory questions twice
2. **"ABSOLUTE RULE" Language** (Session 7572c91b) - AI violated explicit "YOU HAVE FAILED" language
3. **Phrase Detection** - User feedback: "we should not be looking for specific phrases"

### The Pattern That Was Breaking
```
Turn 1: AI: "If your co-parent described this, how might they see it?"
Turn 2: User: "need help he can't do anything for himself"
Turn 3: AI: "What might be underneath their behavior or decisions?" ❌ (should validate, not explore)
Turn 4: User: "to be cared for and needs both parents"
Turn 5: AI: "What might be underneath their behavior or decisions?" ❌❌ (REPEATED same question!)
```

## The Solution

### Turn Counting Detection (index.ts:266-274)
```typescript
// Count user turns in Phase 4
const phase4UserTurns = currentPhase === 'coparent'
  ? activeFlowState.conversationHistory.filter(msg => msg.role === 'user').length
  : 0

const forcePhase4Validation = currentPhase === 'coparent' && phase4UserTurns >= 1
```

**Logic:**
- When `currentPhase === 'coparent'` (Phase 4)
- Count ALL user messages in conversation history
- If `phase4UserTurns >= 1`, trigger enforcement
- This means: After the FIRST user response, validation is mandatory

### Emergency Override Injection (governance.ts:2243-2285)
When `forcePhase4Validation` is true, injects:

```
🚨🚨🚨 EMERGENCY OVERRIDE - PHASE 4 SECOND TURN DETECTED 🚨🚨🚨

THE USER HAS ALREADY RESPONDED TO THE PHASE 4 ENTRY QUESTION.

**YOU ARE ABSOLUTELY PROHIBITED FROM ASKING ANOTHER EXPLORATORY QUESTION.**

**YOU MUST RESPOND WITH VALIDATION ONLY.**

**MANDATORY RESPONSE STRUCTURE:**
{
  "summary": "User attempted perspective-taking - validating their effort",
  "next_prompt": "Thanks for your honesty — and for being willing to step into their shoes...

It sounds like they may have been feeling [emotion]. Underneath, they might've been trying to meet a need for [need/value].

Does that feel possible?",
  "readiness": 0.5,
  "suggested_next_phase": null,
  "context_updates": {}
}

**DO NOT:**
- Ask "What might be underneath..."
- Ask "What do you think they need..."
- Ask ANY exploratory question

**YOU MUST:**
- Thank them for their effort
- Build a compassionate reading
- Ask "Does that feel possible?"
```

## Expected Behavior After Fix

### The Correct Flow
```
Turn 1 (Phase 4 Entry):
AI: "If your co-parent described this, how might they see it?"

Turn 2:
User: "need help he can't do anything for himself"

Turn 3 (VALIDATION - No More Questions):
🔍 Phase 4 user turns: 1, forcePhase4Validation: true
🚨 PHASE 4 SECOND TURN DETECTED: User has already responded once in Phase 4 (1 user turns)
🚨 FORCING VALIDATION RESPONSE - NO EXPLORATORY QUESTIONS ALLOWED

AI: "Thanks for your honesty — and for being willing to step into their shoes, even when it feels frustrating.

It sounds like they may have been feeling overwhelmed or unsure of themselves. Underneath, they might've been trying to meet a need for support and partnership.

Does that feel possible?"

Turn 4:
User: "yes" (or similar acknowledgment)

Turn 5 (Advance to Phase 5):
AI: "👶 **PHASE 5:** *SEE THROUGH YOUR CHILD'S EYES*
Let's shift now — into your child's perspective. What might they be noticing or feeling in this situation?"
```

## Verification Checklist

When testing the next Phase 4 conversation, verify:

- [ ] Console logs show turn counting: `🔍 Phase 4 user turns: 1, forcePhase4Validation: true`
- [ ] Console logs show enforcement triggered: `🚨 PHASE 4 SECOND TURN DETECTED`
- [ ] AI response after first user turn is VALIDATION ONLY (no exploratory questions)
- [ ] AI response includes:
  - [ ] "Thanks for your honesty/willingness to step into their shoes..."
  - [ ] Compassionate reading: "It sounds like they may have been feeling..."
  - [ ] Closing question: "Does that feel possible?"
- [ ] NO questions like:
  - [ ] "What might be underneath..."
  - [ ] "What do you think they need..."
  - [ ] "How might they justify..."
- [ ] After user acknowledges validation ("yes"), Phase 5 entry question appears

## Technical Implementation

### Files Modified
1. **supabase/functions/chat-v2/index.ts**
   - Lines 266-274: Turn counting detection
   - Lines 291-293: Enforcement logging
   - Line 312: Pass `forcePhase4Validation` to `buildSystemPrompt`

2. **supabase/functions/chat-v2/governance.ts**
   - Line 2212: Added `forcePhase4Validation` parameter to function signature
   - Lines 2243-2285: Emergency override content
   - Line 2461: Inject override into system prompt

### Deployment Status
✅ Successfully deployed to chat-v2 edge function
✅ All code verified in production environment
✅ Logging enabled for debugging

## Next Steps

1. **Testing Required:** Wait for next Phase 4 session to verify fix works in production
2. **Look for:** Console logs showing enforcement trigger and validation-only response
3. **Success Criteria:** No exploratory questions after first user response in Phase 4

## Related Documents
- `/tmp/phase6_stuck.txt` - Example of stuck session before fix
- `docs/gpt_gold_parent_teacher_parsing.sql` - GPT gold standard Phase 4 behavior
- `docs/SAMPLE_REFLECTION_PARSING_GUIDE.md` - Sample database structure documentation

---

**Note:** This fix uses programmatic enforcement because text-based governance alone was insufficient to control AI behavior across multiple attempts with increasingly explicit language.
