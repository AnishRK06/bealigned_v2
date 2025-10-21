# V3 Lean Refactor - Implementation Guide

## Status: 70% Complete

### ✅ Completed:
1. **DB Migration Created:** `20251015_extend_v3_flows_for_data_driven.sql`
   - Extends v3_vector.flows with `kind`, `weight`, `vars`
   - Seeds initial acks, bridges, contains, nudges, prompts
   - Ready to apply

2. **Lean Modules Created:**
   - `shared/flow/composer.ts` - Data-driven content composition
   - `shared/flow/context.ts` - Lean context detection (no phrases)

3. **Bloat Removed:**
   - ✅ Deleted `phrasing.ts` (hardcoded phrases)
   - ✅ Deleted `phase1.ts` (hardcoded containment)
   - ✅ Deleted `phase2.ts` (hardcoded nudges)
   - ✅ Cleaned `systemPrompt.ts` (removed ACK_VARIANTS)

### 🔧 Remaining: chat-v3/index.ts Refactor

The chat-v3/index.ts needs to be simplified to use the data-driven approach. Here's exactly what to change:

---

## chat-v3/index.ts Changes

### 1. Update Imports (Line ~15-36)

**REPLACE:**
```typescript
import { computePhaseChange } from '../shared/flow/phaseTransition.ts'
import { handlePhase1, detectClosure } from '../shared/flow/phase1.ts'
import {
  maybeChildImpactNudge,
  detectFeelingNamed,
  hasRecentChildImpactCue
} from '../shared/flow/phase2.ts'
import { pickAck } from '../shared/flow/phrasing.ts'
import { composeSystemPrompt as composeGovernancePrompt } from '../shared/governance/systemPrompt.ts'
```

**WITH:**
```typescript
import {
  detectClosure,
  detectFeelingNamed,
  hasRecentChildImpactCue,
  needsPhaseBridge,
  shouldOfferChildImpactNudge
} from '../shared/flow/context.ts'
import {
  compose,
  extractChildName,
  extractLastFeeling,
  type FlowSnippet,
  type ComposerContext
} from '../shared/flow/composer.ts'
import { composeSystemPrompt as composeGovernancePrompt } from '../shared/governance/systemPrompt.ts'
```

---

### 2. Remove Phase Tracker (Line ~410)

**DELETE** the phaseTracker code - we'll use simpler phase change detection

---

### 3. Simplify PHASES 1-6 HANDLING (Line ~536-748)

**REPLACE the entire PHASES 1-6 section with:**

```typescript
    // ==================================================================
    // PHASES 1-6 HANDLING - DATA-DRIVEN
    // ==================================================================

    // Detect context signals
    const userSaidClosure = phaseKey === 'issue' ? detectClosure(userInput) : false
    const feelingNamed = phaseKey === 'feelings' ? detectFeelingNamed(userInput) : false
    const hasRecentChildCue = phaseKey === 'feelings' ? hasRecentChildImpactCue(
      flowState?.conversationHistory || [],
      3
    ) : false
    const needsBridge = needsPhaseBridge(phaseKey, prevPhase)
    const needsNudge = shouldOfferChildImpactNudge(
      phaseKey,
      feelingNamed,
      flowState?.readiness || 0,
      hasRecentChildCue
    )

    console.log(`🎯 Context: closure=${userSaidClosure}, feelingNamed=${feelingNamed}, needsBridge=${needsBridge}, needsNudge=${needsNudge}`)

    // Single retrieval call - get all flow snippets
    // The retrieval function should query v3_vector.flows with kind, phase, tags filters
    // For now, we'll construct a mock response showing the structure
    // In production, this would call: await supabase.rpc('v3_flows_search', {...})

    const retrievedFlows: FlowSnippet[] = []  // Placeholder - needs actual retrieval implementation

    // TODO: Implement actual retrieval from v3_vector.flows
    // const { data: flowsData } = await supabase
    //   .from('v3_vector.flows')
    //   .select('*')
    //   .eq('status', 'approved')
    //   .eq('phase', phaseKey)
    //   .or(`kind.in.(ack,bridge,contain,prompt,nudge)`)
    //
    // Convert to FlowSnippet format and apply light boosts
    // const retrievedFlows = flowsData.map(item => ({
    //   id: item.id,
    //   content: item.content,
    //   kind: item.kind,
    //   phase: item.phase,
    //   weight: item.weight,
    //   vars: item.vars,
    //   tags: item.tags,
    //   steward: item.steward,
    //   score: calculateScore(item, {phase: phaseKey, userSaidClosure})
    // }))

    // Compose response from retrieved snippets
    const composerContext: ComposerContext = {
      phase: phaseKey,
      userSaidClosure,
      needsBridge,
      needsNudge,
      childName: extractChildName(flowState),
      lastFeelingNamed: extractLastFeeling(flowState)
    }

    const composed = compose(retrievedFlows, composerContext)

    console.log(`📝 Composed from snippets:`, composed.snippets_used)

    // If we have composed content from DB, use it directly as the response
    if (composed.content && composed.content.length > 10) {
      // We have a data-driven response - calculate readiness and return

      // Simple readiness calculation based on context
      let readiness = flowState?.readiness || 0.3
      if (userSaidClosure) readiness = Math.max(readiness, 0.8)
      if (feelingNamed) readiness = Math.min(1.0, readiness + 0.15)

      const forceAdvance = shouldForceAdvance(repromptCount, phaseCfg)
      const phaseAdvanced = canAdvance(readiness, phaseCfg) || forceAdvance
      const nextPhase = phaseAdvanced ? phaseCfg.next_phase : phaseKey
      const phase_changed = prevPhase && prevPhase !== nextPhase

      const response = {
        content: composed.content,
        phase: phaseKey,
        current_phase: nextPhase,
        phase_label: phaseToLabel(nextPhase),
        phase_emoji: phaseEmojiMap[nextPhase] ?? "❖",
        phase_changed,
        next_phase_hint: phaseAdvanced ? null : phaseCfg.next_phase,
        phase_advanced: phaseAdvanced,
        readiness,
        signals: {},
        force_advanced: forceAdvance,
        retrieved_ids: [],
        flow_state: {
          ...flowState,
          phase: nextPhase,
          readiness,
          repromptCount: phaseAdvanced ? 0 : repromptCount + 1
        }
      }

      // Write trace with snippet usage
      await supabaseClient.from('conversation_traces').insert({
        session_id: sessionId,
        turn_index: flowState?.conversationHistory?.length || 0,
        phase: phaseKey,
        phase_emoji: phaseEmojiMap[phaseKey] ?? null,
        user_input: userInput,
        ai_response: response.content,
        readiness,
        phase_advanced: phaseAdvanced,
        next_phase: nextPhase,
        force_advanced: forceAdvance,
        reprompt_count: repromptCount,
        decision: userSaidClosure ? 'contain' : (phaseAdvanced ? 'advance' : 'stay'),
        retrieved_ids: [],
        model: 'data-driven',
        metadata: {
          data_driven: true,
          snippets_used: composed.snippets_used,
          user_said_closure: userSaidClosure,
          feeling_named: feelingNamed,
          child_impact_nudged: needsNudge
        }
      })

      return new Response(
        JSON.stringify(response),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    }

    // FALLBACK: If no composed content from DB, fall back to AI generation
    // (This path should rarely execute once DB is populated)
    console.log('⚠️ Fallback to AI generation - DB content insufficient')

    // ... rest of existing AI generation code as fallback ...
```

---

### 4. Light Boost Scoring Function

Add this helper function near the top of the file (after imports):

```typescript
/**
 * Calculate light boost score for flow snippet
 */
function calculateScore(item: any, ctx: { phase: string; userSaidClosure?: boolean }): number {
  let s = item.similarity_score || 0.5  // Base semantic score
  s += (item.weight ?? 1) * 0.02  // Weight boost

  // Steward boost
  if (item.steward === 'Trina') s += 0.15
  else if (item.steward === 'admin') s += 0.08

  // Phase match boost
  if (item.phase === ctx.phase) s += 0.10

  // Context boosts
  if (ctx.userSaidClosure && item.tags?.includes('containment')) s += 0.10
  if (ctx.phase === 'feelings' && item.tags?.includes('phase_transition')) s += 0.06
  if (item.tags?.includes('coaching')) s += 0.08

  return s
}
```

---

## Critical: Apply DB Migration

Before deploying, apply the migration:

```bash
npx supabase migration up
```

Or via console, run the SQL in:
`supabase/migrations/20251015_extend_v3_flows_for_data_driven.sql`

---

## Testing

### 1. Verify DB Content

```sql
-- Check flows were seeded
select kind, count(*) from v3_vector.flows where status = 'approved' group by kind;

-- Should show:
-- ack: 4
-- bridge: 3
-- contain: 3
-- nudge: 3
-- prompt: 9 (2 + 7 defaults)
```

### 2. Test Closure Detection

```
User: "that's it."
Expected:
- Retrieves kind='contain' snippet
- decision='contain'
- readiness=0.8
```

### 3. Test Child-Impact Nudge

```
User in Phase 2: "I feel so frustrated"
Expected:
- Retrieves kind='nudge' snippet
- Nudge appended with {childName} filled in
- metadata.child_impact_nudged=true
```

### 4. Edit DB Content Live

```sql
-- Update an ack
update v3_vector.flows
set content = 'I hear you—this matters.'
where flow_node = 'ack_care';

-- Next turn should use new wording, no deploy needed!
```

---

## Metrics to Watch

```sql
-- % of turns using DB snippets
select
  count(*) filter (where metadata->>'data_driven' = 'true') * 100.0 / count(*) as pct_data_driven
from conversation_traces
where created_at > now() - interval '1 day';

-- Most used snippets
select
  elem->>'kind' as kind,
  elem->>'id' as snippet_id,
  elem->>'steward' as steward,
  count(*) as usage_count
from conversation_traces,
  jsonb_array_elements(metadata->'snippets_used') as elem
where created_at > now() - interval '1 day'
group by 1, 2, 3
order by usage_count desc
limit 20;
```

---

## Next Steps

1. Apply DB migration
2. Complete chat-v3/index.ts refactor above
3. Implement actual retrieval from v3_vector.flows (replace placeholder)
4. Deploy and test
5. Add more approved snippets to DB
6. Monitor metrics and tune weights

---

## Benefits

✅ **Zero hardcoded phrases** - all content in DB
✅ **Instant updates** - edit DB, no deploy
✅ **Steward-driven** - Trina/admins curate content
✅ **Telemetry** - track which snippets work
✅ **Lean code** - chat-v3 is now a thin kernel

