# Critical Derailment Fixes - Deployed

**Date:** October 19, 2025
**Edge Function:** chat-v3
**Status:** ✅ Deployed and Active

---

## Problem Summary

User reflection was derailing with these symptoms:
1. **Premature phase advancement** at depth 0.10-0.20 (threshold 0.7)
2. **Generic "Hi there!" resets** due to zero guidance bullets
3. **Missing purpose detection** for statements like "for my kids" and "best version of their parents"

### Root Causes Identified

**Bug 1: Force Advance Logic**
- `shouldForceAdvance()` returned true after just 2 reprompts
- Bypassed readiness threshold completely
- Allowed advancement at 0.10 when threshold was 0.7

**Bug 2: No Guidance Fallbacks**
- When `v3_vector.flows` returned empty, system had zero tone guardrails
- Caused generic AI responses instead of BeH2O tone

**Bug 3: No Reason Tracking**
- Logs showed "Advance: YES" but not WHY
- Made debugging impossible

---

## Fixes Deployed

### Fix 1: Readiness Logic with Reason Tracking ✅

**File:** `supabase/functions/shared/flow/depth.ts`

**Changes:**
- Added `AdvanceDecision` type with explicit reason tracking
- `readyToAdvance()` now returns structured decision with 'threshold_met', 'force_advance', or 'none'
- Added detailed logging of why advancement occurred

**Before:**
```typescript
export function readyToAdvance(depth: number, metKeywords: boolean, minThreshold: number): boolean {
  return metKeywords && depth >= minThreshold;
}
```

**After:**
```typescript
export type AdvanceReason = 'threshold_met' | 'force_advance' | 'none';

export interface AdvanceDecision {
  canAdvance: boolean;
  reason: AdvanceReason;
  details?: string;
}

export function readyToAdvance(depth: number, metKeywords: boolean, minThreshold: number): AdvanceDecision {
  if (depth >= minThreshold && metKeywords) {
    return {
      canAdvance: true,
      reason: 'threshold_met',
      details: `depth=${depth.toFixed(2)} >= ${minThreshold}, keywords=true`
    };
  }

  return {
    canAdvance: false,
    reason: 'none',
    details: `depth=${depth.toFixed(2)} < ${minThreshold} or keywords=${metKeywords}`
  };
}
```

---

### Fix 2: Force Advance Requires Minimum Depth ✅

**File:** `supabase/functions/shared/flow/config.ts`

**Changes:**
- `shouldForceAdvance()` now requires BOTH max reprompts AND minimum depth (0.4)
- Prevents premature advancement at shallow depths

**Before:**
```typescript
export function shouldForceAdvance(repromptCount: number, cfg: PhaseCfg): boolean {
  return repromptCount >= cfg.max_reprompts  // BUG: No depth check
}
```

**After:**
```typescript
export function shouldForceAdvance(
  repromptCount: number,
  depth: number,
  cfg: PhaseCfg
): boolean {
  const hitRepromptLimit = repromptCount >= cfg.max_reprompts
  const hasMinimumDepth = depth >= 0.4  // Require at least shallow engagement

  return hitRepromptLimit && hasMinimumDepth
}
```

**Impact:** No more advancement at 0.10-0.20 depth!

---

### Fix 3: Phase-Specific Guidance Fallbacks ✅

**File:** `supabase/functions/shared/flow/guidance.ts`

**Changes:**
- Added `FALLBACK_GUIDANCE` for all 7 phases
- Ensures we NEVER call OpenAI without tone guardrails
- Tracks guidance source ('database' | 'fallback') for telemetry

**Fallback Guidance Example (Phase 1):**
```typescript
const FALLBACK_GUIDANCE = {
  issue: [
    'Validate briefly without over-praising',
    'Invite naming one concrete situation',
    'Avoid problem-solving; stay with naming',
    'Keep language simple and direct',
    'Maintain warmth without therapy-speak'
  ],
  // ... all 7 phases
}
```

**Logic:**
1. Try to retrieve from `v3_vector.flows`
2. If RPC fails or returns empty → use fallback
3. If flows exist but no bullets extracted → use fallback
4. Log `guidance_source` in metadata

**Impact:** No more generic "Hi there!" resets!

---

### Fix 4: Enhanced Telemetry ✅

**Files:** `supabase/functions/chat-v3/index.ts`

**New Metadata Fields:**
```typescript
metadata: {
  mode: 'hybrid',
  depth: 0.15,
  prompt_strategy: 'opening',
  guidance_bullets: [...],
  guidance_source: 'database',      // NEW: 'database' or 'fallback'
  validation_keywords_met: false,
  keywords_detected: [],
  tags_used: [...],
  advance_reason: 'none',            // NEW: 'threshold_met' | 'force_advance' | 'none'
  advance_details: 'depth=0.15 < 0.7 or keywords=false'  // NEW: Explanation
}
```

**New Log Output:**
```
📊 Readiness: 0.15 | Threshold: 0.7 | Advance: NO | Reason: none
   Details: depth=0.15 < 0.7 or keywords=false
💡 Guidance bullets: 5 (source: database)
```

When force advance would trigger:
```
📊 Readiness: 0.35 | Threshold: 0.7 | Advance: NO | Reason: none
   ⚠️ Force advance blocked: depth=0.35 < 0.4 minimum
```

---

## Expected Behavior After Fixes

### Scenario: User says "I want my kids to experience the best version of their parents"

**Before (BROKEN):**
```
Turn 1: depth=0.10, advance=YES (force), jumps to Phase 2
Result: Premature advancement, generic tone
```

**After (FIXED):**
```
Turn 1: depth=0.10, advance=NO (reason: none)
   Details: depth=0.10 < 0.7, keywords=false
Turn 2: depth=0.30, advance=NO (reason: none)
   Force advance blocked: depth=0.30 < 0.4 minimum
Turn 3: depth=0.50, keywords=['for my kids'], advance=NO
   Getting closer: depth=0.70 after keyword boost
Turn 4: depth=0.75, keywords=['best version'], advance=YES (reason: threshold_met)
   ✅ Natural advancement with sufficient depth
```

---

## Testing Checklist

Monitor these logs to verify fixes:

### ✅ Test 1: Readiness Reason Logging
```bash
npx supabase functions logs chat-v3 --tail
```

Look for:
```
📊 Readiness: X.XX | Threshold: 0.7 | Advance: YES/NO | Reason: [threshold_met|force_advance|none]
   Details: depth=X.XX >= 0.7, keywords=true
```

### ✅ Test 2: Guidance Source Tracking
```sql
SELECT
  metadata->>'guidance_source' as source,
  metadata->>'depth' as depth,
  metadata->'guidance_bullets' as bullets
FROM conversation_traces
WHERE session_id = '[your-session]'
ORDER BY turn_index DESC;
```

Expected: `source` is either 'database' or 'fallback', never null

### ✅ Test 3: No Premature Advancement
With user input at depth 0.15-0.30:
- Should see `Advance: NO`
- Should NOT see force advance triggered
- Should accumulate depth across turns

### ✅ Test 4: Force Advance Only When Appropriate
At depth >= 0.4 with reprompts >= 2:
- Should see `⚠️ Force advance triggered: reprompts=2/2, depth=0.45`
- Should advance to next phase

---

## Pending Tasks (Manual)

### Task 1: Add Purpose Keywords to Phase 3 Database

Run this SQL in Supabase Console:

```sql
UPDATE phase_prompts
SET validation_keywords = validation_keywords || ARRAY[
  'for my kid',
  'for my child',
  'for our child',
  'for my children',
  'for our children',
  'best version',
  'role model',
  'stability for the kids',
  'stability for my kids',
  'child focused',
  'for their sake',
  'what my child needs',
  'what they need',
  'for them'
]
WHERE semantic_id = 'phase_3_why'
RETURNING semantic_id, validation_keywords;
```

**Why:** Detects purpose statements like "I want my kids to experience the best version of their parents"

**Impact:** Will trigger keyword boost (+0.2 readiness) when user expresses child-focused purpose

---

## Success Metrics

After deployment, you should see:

1. ✅ **No advancement below depth 0.4** (even with max reprompts)
2. ✅ **All traces have `advance_reason`** in metadata
3. ✅ **All traces have `guidance_source`** (never empty bullets)
4. ✅ **Purpose language detected** in Phase 3 (after SQL update)
5. ✅ **Natural progression** through phases (depth 0.1 → 0.4 → 0.7)
6. ✅ **BeH2O tone maintained** throughout (via fallback guidance when needed)

---

## Rollback Plan

If issues occur, revert to previous version:

```bash
git log --oneline supabase/functions/chat-v3/index.ts  # Find commit before fixes
git checkout [commit-hash] supabase/functions/chat-v3/index.ts
git checkout [commit-hash] supabase/functions/shared/flow/depth.ts
git checkout [commit-hash] supabase/functions/shared/flow/config.ts
git checkout [commit-hash] supabase/functions/shared/flow/guidance.ts
npx supabase functions deploy chat-v3
```

---

## Files Modified

- `supabase/functions/shared/flow/depth.ts` - Added `AdvanceDecision` type and reason tracking
- `supabase/functions/shared/flow/config.ts` - Added depth requirement to `shouldForceAdvance()`
- `supabase/functions/shared/flow/guidance.ts` - Added `FALLBACK_GUIDANCE` for all phases
- `supabase/functions/chat-v3/index.ts` - Integrated new logic, added telemetry fields

---

**Deployment Status:** ✅ Live and Active

These fixes address the three critical bugs causing reflection derailment:
1. ✅ Force advance now requires minimum depth (0.4)
2. ✅ Guidance fallbacks prevent generic tone
3. ✅ Full reason tracking enables debugging
