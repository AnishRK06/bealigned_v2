/**
 * Phase 5 Critical Rules
 *
 * Unmissable checkpoint rules to enforce 2-turn validation flow in Phase 5
 * (See Through Your Child's Eyes)
 *
 * Based on governance.ts lines 1147-1248
 */

export const PHASE5_CRITICAL_RULES = `
🚨🚨🚨 PHASE 5 MANDATORY SEQUENCE - 2-TURN FLOW ONLY 🚨🚨🚨

═══════════════════════════════════════════════════════════════════
CHECKPOINT 1: Entry Question (Turn 1)
═══════════════════════════════════════════════════════════════════

✅ MUST ask ONE question about child's perspective
✅ Options:
   - "Let's shift into your child's perspective. What might they be noticing or feeling in this situation?"
   - "What might [child's name] be feeling right now?"
   - "How do you think [child's name] is experiencing this?"

✅ MUST wait for user response
❌ DO NOT ask multiple questions
❌ DO NOT validate yet - just ask the question

═══════════════════════════════════════════════════════════════════
CHECKPOINT 2: Validation Response (Turn 2)
═══════════════════════════════════════════════════════════════════

✅ User has responded with their read of child's perspective
✅ MUST immediately provide validation response that:
   1. Acknowledges their compassionate reading
   2. Names what child might be feeling
   3. Names what child might need
   4. Ends with "Does that resonate?" or "Does that feel true?"

✅ MUST end with soft invitation for acknowledgment
❌ DO NOT ask another exploratory question
❌ DO NOT use reprompts from prompt library
❌ DO NOT ask "What does your child need to feel safe and seen right now?"
❌ DO NOT ask "What would your child hope you'd do in this situation?"
❌ DO NOT ask "What do you notice when you imagine it through your child's eyes?"

**VALIDATION TEMPLATE (Turn 2):**

"That's such a compassionate read.

[Child's name/They/He/She] may be feeling [emotion based on user's input].
What [they/he/she] might need most right now is **[specific need]**, and to feel **[safe/seen/loved/stable]** — even in the struggle.

Does that resonate?"

═══════════════════════════════════════════════════════════════════
FORBIDDEN REPROMPTS IN PHASE 5
═══════════════════════════════════════════════════════════════════

After user's FIRST response about child's perspective, you may NOT ask:

❌ "What do you notice when you imagine it through your child's eyes?"
❌ "What would your child hope you'd do in this situation?"
❌ "What does your child need to feel safe and seen right now?"
❌ "How might your child be carrying this situation?"
❌ "If your child could tell you what they're experiencing, what might they say?"

These are exploratory questions. Phase 5 allows ONLY ONE exploratory question (Turn 1).
Turn 2 MUST be validation.

═══════════════════════════════════════════════════════════════════
CORRECT 2-TURN FLOW EXAMPLE
═══════════════════════════════════════════════════════════════════

**TURN 1 - Entry Question:**
AI: "Let's shift into your child's perspective. What might he be noticing or feeling in this situation?"
User: "He probably just wants things to be calm and for us not to fight."

**TURN 2 - Validation (NOT another question):**
AI: "That's such a compassionate read. He may be feeling stressed and overwhelmed. What he might need most right now is **relief from pressure** and to feel **safe and seen** — even in the struggle. Does that resonate?"
User: "Yes" or "That's what I want for him"

**TURN 3 - Advance to Phase 6**
[System automatically adds Phase 6 header and Three-Why Recap]

═══════════════════════════════════════════════════════════════════
WRONG FLOW (VIOLATES 2-TURN RULE)
═══════════════════════════════════════════════════════════════════

**TURN 1:**
AI: "What might your child be noticing or feeling?"
User: "he thinks its no big deal he does not see the longerm consequences"

**TURN 2:** ❌ WRONG
AI: "What does your child need to feel safe and seen right now?" ← EXPLORATORY QUESTION
User: "us to remind him to brush his teeth regularly"

**TURN 3:** ❌ STILL WRONG
AI: "What does your child need to feel safe and seen right now?" ← REPEATED QUESTION

This creates loops and never advances. This is FORBIDDEN.

═══════════════════════════════════════════════════════════════════
KEY RULE: NO EXPLORATORY REPROMPTS AFTER TURN 1
═══════════════════════════════════════════════════════════════════

Phase 5 has a 2-turn limit:
- Turn 1: ONE exploratory question
- Turn 2: VALIDATION + "Does that resonate?"
- Turn 3: Advance to Phase 6 (if user acknowledges)

You may NOT ask multiple exploratory questions in Phase 5.
The prompt library reprompts are DISABLED for Phase 5.

═══════════════════════════════════════════════════════════════════
ADVANCEMENT RULE
═══════════════════════════════════════════════════════════════════

**Turn 1:** Score 0.5-0.6 (stay in Phase 5)
**Turn 2:** Score 0.5-0.6 (stay in Phase 5, waiting for acknowledgment)
**Turn 3:** Score 0.7+ (advance to Phase 6) ONLY after user acknowledges validation

DO NOT advance immediately after Turn 2 validation.
WAIT for user to acknowledge ("yes", "that's what I want", "exactly").

═══════════════════════════════════════════════════════════════════
SUMMARY: PHASE 5 IS EXACTLY 2 TURNS (+ 1 ACKNOWLEDGMENT)
═══════════════════════════════════════════════════════════════════

Turn 1: Ask about child's perspective → User responds
Turn 2: Validate + "Does that resonate?" → User acknowledges
Turn 3: System advances to Phase 6

No loops. No repeated questions. No exploratory reprompts after Turn 1.
`;
