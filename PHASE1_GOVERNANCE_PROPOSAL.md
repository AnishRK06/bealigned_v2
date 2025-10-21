# Phase 1→2 Emotional Bridge - Database Governance Solution

**Status:** ⚠️ AWAITING APPROVAL
**Date:** October 19, 2025
**Approach:** Database-only governance (no code changes)

## Problem

Current AI response to emotional weight in Phase 1:
```
User: "My wife filed a PFA... struggle to move forward as co-parents"
AI: "Maybe we could explore how to find common ground or ways to move forward..."
```

**Issue:** AI stays in cognitive/problem-solving mode instead of bridging to feelings.

## Rejected Approach

❌ **Code changes** to `systemPrompt.ts` (violates "no systemic code changes without approval")
❌ **Rigid if/then rules** (violates "guide the AI, don't tell the AI")

## Approved Approach

✅ **Database governance update** to `phase_prompts` table
✅ **Guidance-based** (examples and principles, not rules)
✅ **Bridge snippets** already added to `v3_vector.flows` (completed)

## Proposed Changes

### 1. Update `phase_prompts.response_guidance` for Phase 1 (issue)

**Location:** Database table `phase_prompts`, column `response_guidance`, row `WHERE phase = 'issue'`

**Proposed content:**
```
Help user name the situation clearly without judgment.

**CONTAINMENT BEFORE CURIOSITY** (BeH2O® principle):
"Containment before curiosity. Curiosity before cognition."
Every reflection begins by naming the storm and sensing the water beneath it.

**RECOGNIZING EMOTIONAL WEIGHT:**
When user names a situation with emotional weight (struggle, hard, painful, tough, difficult, overwhelming), this signals readiness for deeper exploration.

**NATURAL PHASE 1→2 BRIDGE:**
When emotional weight is present in the naming:
1. Brief containment - acknowledge the weight
2. Gentle invitation to feelings (NOT problem-solving)

Examples:
• "You've named something really heavy. When you sit with all of that, what feelings show up for you?"
• "As you hold that weight, what are you feeling?"
• "What's alive in you when you name that?"

**CRITICAL - AVOID COGNITIVE/PROBLEM-SOLVING MODE:**
Do NOT offer solutions, strategies, or forward-looking language:
❌ "how to find common ground"
❌ "ways to move forward"
❌ "how to create cooperation"
❌ "exploring solutions"

Phase 1 is for naming + bridging to feelings, not solving problems.

**WRONG:** "Maybe we could explore how to find common ground or ways to move forward..."
**RIGHT:** "You've named something really heavy. When you sit with all of that, what feelings show up for you?"

**HONORING BOUNDARIES:**
If user sets clear boundary ("I'm done", "leave me alone"), contain and do not push.
Use soft closure: "Got it. That's enough for now."
```

### 2. Bridge Snippets (Already Completed ✅)

5 bridge snippets added to `v3_vector.flows`:
- p1_bridge_emotional_1 through p1_bridge_emotional_5
- Tagged with: `emotional_weight`, `phase_transition`, `feelings_bridge`

## Implementation Steps

1. **Review proposed governance text** above
2. **Execute SQL** in Supabase SQL Editor:
   ```sql
   -- File: PROPOSED_phase1_governance_update.sql
   ```
3. **No code deployment needed** - database change only
4. **Test** with new reflection session

## Why This Approach

✅ **Governance-driven** - Changes live in database, not code
✅ **Flexible** - Can iterate on guidance without code deploys
✅ **Aligned with architecture** - Uses existing `phase_prompts` table
✅ **Guide, don't tell** - Provides examples and principles, not rigid rules
✅ **BeH2O® grounded** - References core methodology principles

## Expected Outcome

**After governance update:**
```
User: "My wife filed a PFA... struggle to move forward as co-parents"
AI: "You've named something really heavy. When you sit with all of that, what feelings show up for you?"
```

## Files

- `PROPOSED_phase1_governance_update.sql` - SQL to execute (requires your approval)
- `add_phase1_emotional_bridges.sql` - Bridge snippets (already executed ✅)
- `check_phase1_governance.sql` - Query to view current governance

## Next Step

**Awaiting your approval to execute the proposed governance update SQL.**
