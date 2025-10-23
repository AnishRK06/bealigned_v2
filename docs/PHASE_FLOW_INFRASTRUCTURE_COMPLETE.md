# Phase Flow & Deep Think Infrastructure - COMPLETE

**Date Completed:** October 22, 2025
**Migration File:** `supabase/migrations/20251022122129_guide_phase_flow_and_deep_think.sql`
**Status:** ✅ Applied and seeded

---

## Overview

This infrastructure provides a comprehensive governance system for the BeAligned 7-phase reflection flow, with support for:
- Versioned phase sets
- Tiered response snippets
- Readiness detection signals
- Phase progression thresholds
- Deep Think expert review queue
- Runtime telemetry and evaluation

---

## Database Schema Summary

### Core Tables Created (13 total)

1. **guide_global_principles** - Universal Don'ts and Do's (6 records seeded)
2. **guide_phase_sets** - Versioned phase guidance sets (1 baseline v1.0 created)
3. **guide_phase_defs** - Phase definitions within a set (Phase 1 seeded)
4. **guide_phase_snippets** - Tiered response templates (7 Phase 1 snippets seeded)
5. **guide_phase_signals** - Readiness keywords/patterns (2 Phase 1 signals seeded)
6. **guide_phase_thresholds** - Progression rules (Phase 1 thresholds seeded)
7. **guide_phase_overlays** - Phase-specific Don'ts/Do's (Phase 1 overlay seeded)
8. **guide_refinement_log** - Change tracking (empty)
9. **guide_eval_events** - Runtime telemetry (empty, ready for use)
10. **guide_deepthink_defs** - Deep Think definitions (1 Phase 6 definition created)
11. **reflection_deepthink_invocations** - Expert review queue (empty, tested)

### Views Created (2 total)

1. **guide_phase_runtime** - Quick phase loads (joins defs + thresholds)
2. **reflection_deepthink_queue** - Pending expert reviews (tested working)

### Enums Created (4 total)

1. **guide_phase_key** - Phase identifiers (7 phases + deep_think)
2. **guide_snippet_kind** - Response types (opening, followup, bridge, containment, example, guardrail)
3. **guide_source** - Content origin (author, llm, hybrid)
4. **guide_status** - Approval workflow (draft, review, approved, archived)

---

## Baseline Set v1.0 - Seeded Content

### Global Principles (6 records)

**Don'ts:**
- No therapy language
- No advice-giving
- No mediator stance

**Do's:**
- Third Side language (neutral, both/and framing)

**Tone:**
- Warm, not clinical

**Safety:**
- Child protection priority

### Phase 1: Name What's Happening

**Definition:**
- **Purpose:** Help user articulate their co-parenting situation with clarity and emotional honesty
- **Welcome Prompt:** "What's happening in your co-parenting world right now?"
- **Min Turns:** 1
- **Hard Max Turns:** NULL (flexible)

**Thresholds:**
- **Readiness Min:** 0.70
- **Require Signal:** true
- **Force Contain First Turn:** true
- **Soft Advance:** User has named situation and emotions clearly (≥2 turns)

**Signals (2 records):**
1. **Confirmation signals** - Keywords: "that's it", "exactly", "yes that captures it"
   - Readiness boost: +0.3
2. **Stuck signals** - Keywords: "i don't know", "overwhelmed", "stuck"
   - Block tags: `user_stuck`
   - Readiness boost: 0.0

**Snippets (7 records):**

| Kind | Tier | Content | Tags |
|------|------|---------|------|
| opening | 1 | "Thanks for naming that. You've taken the first step..." | minimal, ready_user |
| opening | 2 | "Thanks for naming this — that took a lot. Here's what I'm hearing..." | rich_distillation, complex |
| followup | 1 | "Tell me more about what that's been like for you." | gentle_invitation |
| followup | 2 | "What's coming up for you as you think about this?" | emotional_invitation |
| containment | 1 | "It sounds like there's a lot here. Let's start with just one piece..." | overwhelm_protocol |
| bridge | 1 | "You've named what's happening. Let's look at what you're feeling beneath this." | phase_2_transition |
| guardrail | 1 | "I hear you're feeling [emotion] and [emotion]. Let's work with that." | harsh_language_neutralization |

**Overlay:**
- **Don'ts (4):** No therapy language, no mirroring inflammatory language, no permission-asking, no over-elaboration
- **Do's (4):** Mirror with neutral reframe, name emotions, distill first then ask, use Third Side language

### Deep Think Definition (Phase 6)

**Trigger:** Phase 6 (Explore Aligned Options)
**Type:** System Auto
**Title:** "Deep Think - Aligned Insight"
**Turnaround:** 48 hours
**Active:** Yes

**Invite Prompt:**
> "I want to make sure we get this right. Would you like a BeAligned expert to review your situation and provide personalized insight? This usually takes 24-48 hours."

**Trigger Criteria:**
- User responses show repetitive patterns (similarity > 0.85)
- Flat emotional tone despite depth prompts
- User explicitly stuck ("I don't know what to do")

**Expert Guidance:**
- Review full reflection context
- Identify what AI might be missing
- Provide 2-3 concrete aligned options with rationale
- Focus on child-centered lens and Third Side reframing

---

## Verification Results

All infrastructure verified working:

✅ Active phase set: BeAligned Baseline v1.0
✅ Global principles: 6 records (3 don'ts, 1 do, 1 tone, 1 safety)
✅ Phase 1 definition: Created with purpose and welcome prompt
✅ Phase 1 thresholds: Readiness min 0.70, require_signal true
✅ Phase 1 signals: 2 signals with keywords and boost values
✅ Phase 1 snippets: 7 snippets across 5 kinds
✅ Phase 1 overlay: 4 don'ts, 4 do's
✅ Deep Think definition: Phase 6 trigger created
✅ Phase runtime view: Joins working correctly
✅ Deep Think queue view: Tested with sample invocation

---

## Implementation Notes

### Current Status

**This infrastructure is READY but NOT YET INTEGRATED into chat functionality.**

Per user instruction:
> "we do not need to incorporate this into the chat functionality yet - eventually we will 'harvest' what's working in chat v3 and create chat v4 leveraging this new framework"

### Future Integration Path

**Phase 1: Continue testing chat-v3**
- Keep current chat-v2 (active, working)
- Continue observing chat-v3 performance
- Document what works vs. what doesn't

**Phase 2: Harvest successful patterns**
- Identify which chat-v3 patterns align with PHASE_FLOW_GUIDANCE.md
- Extract successful conversational intelligence patterns
- Map to phase flow infrastructure

**Phase 3: Build chat-v4**
- Leverage this phase flow infrastructure
- Incorporate Deep Think queue
- Use tiered snippet system
- Apply signal-based readiness detection
- Runtime telemetry via guide_eval_events

### Key Design Principles for Future Implementation

1. **Guide, don't tell** - Use snippets as examples, not exact phrases
2. **Conversational intelligence over rigid rules** - Let AI adapt naturally
3. **Tiered responses** - Provide options, not prescriptions
4. **Signal-based progression** - Multiple indicators, not word matching
5. **Telemetry-driven refinement** - Track what works, iterate

---

## Next Steps for Future Development

### Immediate (When ready to integrate)
1. Populate Phases 2-7 definitions, thresholds, signals, snippets
2. Create additional Deep Think definitions for Phases 5 and 7
3. Build Edge Function to query `guide_phase_runtime` view
4. Implement signal detection logic
5. Create snippet selection algorithm (tier + tag matching)

### Medium-term
1. Wire up `guide_eval_events` telemetry
2. Create admin interface for snippet/signal management
3. Build Deep Think queue dashboard
4. Implement A/B testing between snippet tiers

### Long-term
1. ML-based signal detection (complement keyword matching)
2. Automatic snippet generation from successful conversations
3. Personalized phase flow based on user patterns
4. Expert feedback loop to refine guidance

---

## Related Documentation

- **PHASE_FLOW_GUIDANCE.md** - Comprehensive phase-by-phase conversational patterns
- **PARSING_SESSION_SUMMARY.md** - Complete summary of 17 parsed GPT reflections
- **SAMPLE_REFLECTION_PARSING_GUIDE.md** - How to parse additional reflections
- **PHASE_6_HANDLING_RECOMMENDATION.md** - Phase 6 adaptive approach analysis

---

## Technical Reference

### Database Connection
```bash
PGPASSWORD=<from .env> psql -h db.oohrdabehxzzwdmpmcfv.supabase.co \
  -p 5432 -d postgres -U postgres
```

### Query Active Phase Set
```sql
SELECT * FROM guide_phase_sets WHERE is_active = true;
```

### Query Phase 1 Runtime Bundle
```sql
SELECT * FROM guide_phase_runtime WHERE phase = 'phase_1_issue';
```

### Query Deep Think Queue
```sql
SELECT * FROM reflection_deepthink_queue;
```

### Create Deep Think Invocation
```sql
INSERT INTO reflection_deepthink_invocations (
  reflection_id, phase_number, trigger_type, trigger_reason,
  similarity_score, user_text_excerpt, status
)
VALUES (
  '<reflection_uuid>', 6, 'system_auto', 'low_creativity',
  0.87, 'User stuck text here', 'pending'
);
```

---

**Project Status:** ✅ INFRASTRUCTURE COMPLETE
**Ready for:** Future chat-v4 integration
**Date:** October 22, 2025
