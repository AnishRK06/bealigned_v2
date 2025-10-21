# V3 Refinements - Remaining Implementation Tasks

## Status: 80% Complete

### ✅ Completed:
1. **Flow Utilities Created**
   - `supabase/functions/shared/flow/phrasing.ts` - Tone variation utilities
   - `supabase/functions/shared/flow/phase1.ts` - Closure detection logic
   - `supabase/functions/shared/flow/phase2.ts` - Child-impact nudge logic
   - `supabase/functions/shared/flow/phaseTransition.ts` - Single change emission

2. **Governance Module Created**
   - `supabase/functions/shared/governance/systemPrompt.ts` - Refined governance with Phase 1 containment and Phase 2 gentle depth

3. **chat-v3/index.ts Updates**
   - ✅ Imports added for all new modules
   - ✅ Retrieval scoring updated with containment and phase_transition tag boosts
   - ✅ System prompt composition now uses governance module

### 🔧 Remaining chat-v3/index.ts Integration:

#### 1. Add Phase Tracker (line ~410)
```typescript
// Track previous phase for change detection
const phaseTracker = new PhaseTracker()  // ADD THIS
const prevPhase = flowState?.phase || null
```

#### 2. Phase 1 Closure Detection (line ~690, in PHASES 1-6 HANDLING section)

Before retrieval, add:
```typescript
// Detect closure for Phase 1
const userSaidClosure = phaseKey === 'issue' ? detectClosure(userInput) : false

// Handle Phase 1 containment if closure detected
if (phaseKey === 'issue' && userSaidClosure) {
  const phase1Result = handlePhase1(userInput, flowState?.readiness || 0)

  if (phase1Result.containment_applied) {
    console.log('🔒 Phase 1 closure detected - applying containment')

    const phase_changed = computePhaseChange(phaseTracker.getLast(), phaseKey)
    phaseTracker.update(phaseKey)

    const response = {
      content: phase1Result.next_prompt || '',
      phase: phaseKey,
      current_phase: phase1Result.next_phase,
      phase_label: phaseToLabel(phase1Result.next_phase),
      phase_emoji: phaseEmojiMap[phase1Result.next_phase] ?? "❖",
      phase_changed,
      next_phase_hint: phaseCfg.next_phase,
      phase_advanced: false,
      readiness: phase1Result.readiness,
      decision: phase1Result.decision,
      signals: {},
      retrieved_ids: [],
      flow_state: {
        ...flowState,
        phase: phase1Result.next_phase,
        readiness: phase1Result.readiness,
        repromptCount: repromptCount + 1
      }
    }

    await supabaseClient.from('conversation_traces').insert({
      session_id: sessionId,
      turn_index: flowState?.conversationHistory?.length || 0,
      phase: phaseKey,
      phase_emoji: phaseEmojiMap[phaseKey] ?? null,
      user_input: userInput,
      ai_response: response.content,
      readiness: phase1Result.readiness,
      phase_advanced: false,
      next_phase: phase1Result.next_phase,
      decision: phase1Result.decision,
      reprompt_count: repromptCount,
      model: validatedParams.model,
      temperature: validatedParams.temperature,
      max_output_tokens: validatedParams.max_tokens,
      metadata: {
        containment_applied: true
      }
    })

    return new Response(
      JSON.stringify(response),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  }
}
```

#### 3. Update filterAndBoostResults Call (line ~700)
```typescript
// OLD:
const curated = filterAndBoostResults(retrieved, phaseKey)

// NEW:
const curated = filterAndBoostResults(retrieved, phaseKey, userSaidClosure)
```

#### 4. Phase 2 Child-Impact Nudge (after AI response parsing, line ~748)

After parsing aiResponse:
```typescript
// Phase 2 child-impact nudge
let childImpactNudged = false
if (phaseKey === 'feelings') {
  const feelingNamed = detectFeelingNamed(userInput)
  const childImpactSeenInLastN = hasRecentChildImpactCue(
    flowState?.conversationHistory || [],
    3
  )

  const nudge = maybeChildImpactNudge({
    readiness,
    feelingNamed,
    childImpactSeenInLastN,
    childName: flowState?.childName
  })

  if (nudge) {
    aiResponse.content += ' ' + nudge
    childImpactNudged = true
    console.log('👶 Child-impact nudge applied')
  }
}
```

#### 5. Update Phase Change Detection (line ~756)
```typescript
// OLD:
const phase_changed = phaseAdvanced && prevPhase !== nextPhase

// NEW:
const phase_changed = computePhaseChange(phaseTracker.getLast(), nextPhase)
phaseTracker.update(nextPhase)
```

#### 6. Add child_impact_nudged to Trace Metadata (line ~805)
```typescript
metadata: {
  signals: aiResponse.signals,
  config_used: {
    min_readiness: phaseCfg.min_readiness_to_advance,
    max_reprompts: phaseCfg.max_reprompts
  },
  child_impact_nudged: childImpactNudged || false  // ADD THIS
}
```

### 🎨 UI Updates Needed:

#### chat.tsx - Suppress Duplicate Phase Markers

File: `app/(tabs)/chat.tsx`

Current implementation shows phase labels inside message bubbles when `phase_changed === true`. This is correct!

But we need to ensure no duplicate markers appear when both retrieval and flow emit phase changes in the same turn.

**Implementation:**
The current code already handles this correctly by checking `message.metadata?.phase_changed` in the message bubble rendering (line ~708). No changes needed - the phase transition tracking in chat-v3 will prevent duplicate emissions.

### 🧪 Testing Plan:

1. **Phase 1 Closure Detection**
   - Input: "that's it."
   - Expected: Containment bridge response, no "explore" verbs, decision="contain"

2. **Tone Variation**
   - Send two Phase 1 turns back-to-back
   - Expected: Different acknowledgment phrases

3. **Child-Impact Nudge**
   - Phase 2, name a feeling, readiness ≥ 0.65
   - Expected: Child-impact question appended

4. **UI Marker Suppression**
   - Advance through phases
   - Expected: Single marker per phase transition

5. **Retrieval Boosts**
   - Check logs for boost messages
   - Expected: "🔒 Containment boost", "🌉 Phase transition boost", "📚 Coaching boost"

### 📦 Deployment:

```bash
# Deploy chat-v3 function
supabase functions deploy chat-v3

# Verify deployment
curl -X POST https://[PROJECT].supabase.co/functions/v1/chat-v3 \
  -H "Authorization: Bearer [KEY]" \
  -d '{"userInput": "that is all", "currentPhase": "issue", ...}'
```

### 📝 Notes:

- PhaseTracker could be session-scoped in the future for better tracking
- Consider adding PhaseTracker to flowState for persistence across turns
- The child-impact nudge should not fire more than once every 3 turns
- Containment bridges use randomization to avoid repetition

