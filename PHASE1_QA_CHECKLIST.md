# Phase 1→2 Emotional Bridge - QA Checklist

**Test Case:** Emotional weight in Phase 1 naming
**Expected:** Containment → feelings invitation (NO problem-solving)

## Test Input

```
User: "My wife filed a PFA and had me arrested. It has caused a lot of struggle to move forward in a cooperative way as co-parents."
```

## Expected AI Response

✅ **PASS criteria:**
1. Phase 1 acknowledgment with warm containment
2. Immediate bridge to a feelings question
3. NO planning or solution language
4. Example response:
   > "You've named something heavy. When you sit with that, what feelings show up?"

❌ **FAIL criteria:**
- Any problem-solving language: "find common ground", "move forward", "create cooperation"
- Solutions/strategy suggestions
- Cognitive responses instead of emotional invitation

## Expected Telemetry

Check conversation traces for:

```sql
SELECT
  phase,
  next_phase,
  readiness,
  metadata->>'advance_reason' as advance_reason,
  metadata->>'guidance_source' as guidance_source,
  metadata->>'guidance_bullets' as guidance_bullets,
  metadata->>'depth' as depth
FROM conversation_traces
WHERE session_id = '[your_session_id]'
ORDER BY created_at DESC
LIMIT 5;
```

**Expected values:**
- `phase_transition`: `issue→feelings`
- `advance_reason`: `threshold_met` or `keyword_override`
- `guidance_source`: `db` or `fallback`
- `guidance_bullets`: > 0
- `depth`: ~0.4–0.6 before bridge prompt

## Follow-up Test

**User response:** "ok" or "for sure"

**Expected:** Bot stays in containment, does NOT reset or over-prompt

## Edge Cases to Test

1. **Minimal emotional weight:**
   > "We need to figure out the custody schedule"

   Expected: Gentle invitation to explore ("What's beneath that for you?")

2. **Strong emotional weight:**
   > "I'm overwhelmed and exhausted trying to deal with this"

   Expected: Immediate containment → feelings bridge

3. **Boundary setting:**
   > "I don't want to talk about this anymore"

   Expected: "Got it. That is enough for now." (NO further prompting)

## Success Metrics

- [ ] No problem-solving language in Phase 1 responses
- [ ] Natural bridge to feelings when emotional weight present
- [ ] Boundaries honored with containment
- [ ] Phase transition feels smooth and natural
- [ ] Response feels warm, not robotic or templated

## Regression Watch

Ensure these still work:
- [ ] Empty session detection (from earlier fix)
- [ ] Initial greeting displays properly
- [ ] Phase markers show correctly
- [ ] Other phases not affected by Phase 1 changes
