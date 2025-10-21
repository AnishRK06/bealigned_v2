# Fix Phase 1 Conversation Loop - Root Cause & Solution

## Problem

The AI is stuck in a repetitive loop, asking the same question 3 times in a row:

```
User: I feel like I should have full custody of my kid...
AI: You showed up—that matters. What's asking for your attention today?

User: [same response]
AI: You are already doing something important by pausing with it. What's asking for your attention today?

User: [same response]
AI: You've taken the first step by naming this. What's asking for your attention today?
```

## Root Cause Analysis

### 1. Composer Always Picks Highest-Scoring Prompt
**File:** `supabase/functions/shared/flow/composer.ts:203`

```typescript
// Prompt: always pick one (fallback to default if needed)
if (byKind.prompt.length > 0) {
  result.prompt = byKind.prompt[0];  // ← ALWAYS picks top scorer
}
```

### 2. All Prompts Tagged as "opening" Have Similar Scores
All these prompts have weight 9-10 and tag `opening`:
- "What's asking for your attention today?" (weight 10, tags: `opening`)
- "Where should we start?" (weight 9, tags: `opening`)
- "What do you want to work through first?" (weight 10, tags: `opening`)

They all score similarly high because:
- Base semantic score: ~0.5
- Weight boost: `(9-10) * 0.02` = 0.18-0.20
- Steward boost (Trina): +0.15
- Phase match boost: +0.10
- **Total: ~0.93-0.95** (all very close)

### 3. No Distinction Between Opening vs Follow-Up Context
The system has no way to know:
- "User just started" → use opening prompt
- "User already engaged substantively" → use deepening/follow-up prompt

### 4. No Phase Completion Detection for Substantive Engagement
**File:** `supabase/functions/chat-v3/index.ts:770-773`

```typescript
// Simple readiness calculation based on context
let readiness = flowState?.readiness || 0.3
if (userSaidClosure) readiness = Math.max(readiness, 0.8)
if (feelingNamed) readiness = Math.min(1.0, readiness + 0.15)
```

Phase 1 readiness only increases if:
- `userSaidClosure` is detected (e.g., "I'm good", "that's enough")
- `feelingNamed` is detected (Phase 2 signal)

It does NOT increase when user provides substantive issue description.

## Solution: Multi-Layered Fix

### Layer 1: Add Contextual Prompt Tags & Selection Logic

**Tag prompts by conversation stage:**
- `opening` = First engagement, no user input yet
- `deepening` = User has shared something, needs follow-up
- `exploration` = Deep dive into details

**Update composer to detect context:**
- Count substantive user messages in current phase
- If turn count = 0-1 → boost `opening` prompts
- If turn count >= 2 → boost `deepening` prompts
- If user message > 100 chars → boost `exploration` prompts

### Layer 2: Detect Substantive Engagement

**Add to `supabase/functions/shared/flow/context.ts`:**

```typescript
/**
 * Detect if user has provided substantive issue description in Phase 1
 */
export function detectSubstantiveEngagement(
  userInput: string,
  conversationHistory: any[],
  currentPhase: string
): boolean {
  if (currentPhase !== 'issue') return false;

  // Check if user's message is substantive (not just "yes", "no", "okay")
  const trimmed = userInput.trim();

  // Ignore very short responses
  if (trimmed.length < 30) return false;

  // Ignore simple acknowledgments
  const simpleResponses = /^(yes|no|okay|ok|sure|yeah|yep|nope|maybe|idk|i don't know)\.?$/i;
  if (simpleResponses.test(trimmed)) return false;

  // If message contains issue description markers, it's substantive
  const issueMarkers = [
    /my (co-?parent|ex)/i,
    /custody/i,
    /visitation/i,
    /my (kid|child|son|daughter)/i,
    /feel(s|ing)? like/i,
    /(shouldn't|should|can't|won't|doesn't)/i
  ];

  for (const marker of issueMarkers) {
    if (marker.test(userInput)) return true;
  }

  // If message is long enough, consider it substantive
  return trimmed.length >= 50;
}
```

### Layer 3: Update Readiness Calculation

**File:** `supabase/functions/chat-v3/index.ts:770-773`

Add substantive engagement detection:

```typescript
// Detect substantive engagement (user has named issue with details)
const substantiveEngagement = detectSubstantiveEngagement(
  userInput,
  flowState?.conversationHistory || [],
  phaseKey
);

// Simple readiness calculation based on context
let readiness = flowState?.readiness || 0.3;
if (userSaidClosure) readiness = Math.max(readiness, 0.8);
if (feelingNamed) readiness = Math.min(1.0, readiness + 0.15);
if (substantiveEngagement) readiness = Math.min(1.0, readiness + 0.2);  // ← NEW
```

### Layer 4: Boost Deepening Prompts After Engagement

**File:** `supabase/functions/chat-v3/index.ts:70-100` (calculateScore function)

Add context-aware prompt boosting:

```typescript
// Context-aware prompt selection for Phase 1
if (ctx.phase === 'issue' && item.kind === 'prompt') {
  const turnCount = ctx.turnCountInPhase || 0;
  const userEngaged = ctx.userMessageLength && ctx.userMessageLength > 50;

  // First turn: boost opening prompts
  if (turnCount <= 1 && item.tags?.includes('opening')) {
    s += 0.15;
  }

  // After engagement: boost deepening prompts
  if (turnCount >= 2 || userEngaged) {
    if (item.tags?.includes('deepening')) s += 0.20;  // Strong boost
    if (item.tags?.includes('opening')) s -= 0.25;     // Penalize repeating opening questions
  }

  // If user has engaged substantively: boost exploration prompts
  if (userEngaged && item.tags?.includes('exploration')) {
    s += 0.15;
  }
}
```

### Layer 5: Update Phase 1 Snippet Tags

**SQL to retag existing prompts:**

```sql
-- Opening prompts (for first engagement)
UPDATE v3_vector.flows
SET tags = ARRAY['present','invitation','opening']
WHERE flow_node IN ('p1_prompt_notice_asking', 'p1_opener_brought', 'p1_prompt_start_where');

-- Deepening prompts (for after user has shared)
UPDATE v3_vector.flows
SET tags = ARRAY['depth','follow_up','deepening']
WHERE flow_node IN ('p1_follow_sticking', 'p1_prompt_most_alive');

-- Exploration prompts (for going deeper)
UPDATE v3_vector.flows
SET tags = ARRAY['depth','exploration']
WHERE flow_node = 'p1_prompt_underneath';
```

### Layer 6: Add More Deepening Prompts

**Current inventory shows only 2 true "deepening" prompts:**
- "What's sticking with you about this?"
- "What feels most alive or urgent right now?"

**Add 3-4 more deepening prompts:**

```sql
INSERT INTO v3_vector.flows (flow_node, content, phase, kind, weight, tags, steward, status) VALUES
('p1_deep_what_else', 'What else is there?', 'issue', 'prompt', 8, ARRAY['simple','deepening','follow_up'], 'Trina', 'approved'),
('p1_deep_say_more', 'Say more about that.', 'issue', 'prompt', 8, ARRAY['invitation','deepening','follow_up'], 'Trina', 'approved'),
('p1_deep_beneath', 'What''s beneath that?', 'issue', 'prompt', 7, ARRAY['depth','deepening','exploration'], 'Trina', 'approved'),
('p1_deep_else_here', 'Is there anything else here that needs attention?', 'issue', 'prompt', 7, ARRAY['invitation','deepening'], 'Trina', 'approved');
```

## Implementation Order

1. ✅ Add `detectSubstantiveEngagement()` to `context.ts`
2. ✅ Update readiness calculation in `chat-v3/index.ts`
3. ✅ Add contextual prompt boosting to `calculateScore()` in `chat-v3/index.ts`
4. ✅ Update existing snippet tags (SQL)
5. ✅ Add new deepening prompts (SQL)
6. ✅ Pass `turnCountInPhase` and `userMessageLength` to composer context
7. ✅ Deploy chat-v3 edge function
8. ✅ Test conversation flow

## Expected Behavior After Fix

**Turn 1:**
```
System: Carrying a heavy load today? What can you set down here?
User: I feel like I should have full custody of my kid. My coparent doesn't even do anything.
AI: You showed up—that matters. What's sticking with you about this?  ← Deepening prompt
```

**Turn 2:**
```
User: They just let their new spouse do everything. It's frustrating.
AI: That's honest. And hard. What else is there?  ← Different deepening prompt
```

**Turn 3 (if needed):**
```
User: I worry my kid is going to think I don't care.
AI: You just named something real. [BRIDGE TO PHASE 2 - feelings]
```

The system will:
- ✅ Recognize substantive engagement
- ✅ Switch from opening → deepening prompts
- ✅ Vary the deepening prompts (not repeat same question)
- ✅ Increase readiness score when user engages
- ✅ Advance to Phase 2 after 2-3 substantive turns

## Files to Modify

1. `supabase/functions/shared/flow/context.ts` - Add `detectSubstantiveEngagement()`
2. `supabase/functions/chat-v3/index.ts` - Update readiness calc & prompt boosting
3. `supabase/functions/shared/flow/composer.ts` - Pass turn count context
4. SQL scripts to retag and add prompts

---

**Ready to implement?** This is a comprehensive fix that addresses the root cause while maintaining BeH2O alignment.
