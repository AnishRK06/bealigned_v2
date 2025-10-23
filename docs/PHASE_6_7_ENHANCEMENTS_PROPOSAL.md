# Phase 6 & 7 Enhancements Proposal for Chat-v2

**Date:** October 22, 2025
**Context:** Rounding out v2 for launch, informed by parsed samples + new governance scaffolding
**Scope:** Targeted improvements to chat-v2 governance (NOT full v4 integration)

---

## Executive Summary

Based on analysis of 17 parsed BeAligned GPT reflections and the new phase flow governance scaffolding, this proposal outlines **focused, high-impact enhancements** to Phase 6 and 7 in chat-v2 that honor the new governance principles while staying practical for immediate launch.

### Key Findings from Samples

**Phase 6 Reality:**
- ❌ **Current chat-v2**: Forces numbered lists, robotic language, single-path selection
- ✅ **GPT patterns**: Adaptive approaches (5 distinct patterns), conversational language, blending encouraged

**Phase 7 Reality:**
- ❌ **Current chat-v2**: Template-heavy, mentions "CLEAR framework" explicitly, uses bracket labels
- ✅ **GPT patterns**: 7 different output types, co-authoring rhythm, invisible framework application

---

## 🎯 Phase 6: Explore Aligned Options

### Current Problems in chat-v2

1. **Rigid numbered lists** (lines 1041-1066)
   - Code explicitly forbids bullets/numbers but then uses them
   - Forces "Option 1, Option 2" labels
   - Contradictory guidance

2. **Missing adaptive logic** (lines 1004-1141)
   - Only one approach (present 3 options)
   - No recognition of when to go direct-to-message
   - No blending support

3. **Prescriptive language** (line 1139)
   - "Options should be 3-7 words each, not paragraphs"
   - GPT reality: Full sentences with context and warmth

### Proposed Enhancements

#### Enhancement 6.1: Adaptive Approach Selection

**Add decision tree at Phase 6 entry:**

```typescript
// Location: supabase/functions/chat-v2/governance.ts, line 998

**🔍 FIRST: ASSESS WHICH APPROACH TO USE**

Before presenting options, read the context:

**APPROACH 1: Direct to Message (30%)**
Use when:
- User has clear action in mind
- Single relationship focus (parent → co-parent)
- User requests message creation
- Situation is straightforward

Bridge phrase:
"Based on everything we've shared, would you like help crafting a message that reflects this?"

**APPROACH 2: Present Multiple Options (40%)**
Use when:
- Multiple relationships involved (child + self + co-parent)
- No single message solves the problem
- User needs structural change
- Path forward uncertain

**APPROACH 3: Dual Conversation Scripts (20%)**
Use when:
- User asks HOW questions ("How might I have a convo with her and with my son?")
- Situation requires child support AND co-parent communication
- Multiple audiences need addressing

**APPROACH 4: User Already Has Solution (10%)**
Use when:
- User states they've already tried/chosen
- User pre-rejects options with specific reasoning
- User shows they've thought it through

Response:
"That makes sense — you've already chosen the most aligned path. [Validate their reasoning]"

**APPROACH 5: Iterative Co-Creation (<5%)**
Use when:
- User requests brainstorming
- User rejects option with specific reasoning
- Adaptive problem-solving needed
```

#### Enhancement 6.2: Natural Conversational Format

**Replace lines 1040-1066 with:**

```typescript
**✅ FORMATTING: NATURAL, CONVERSATIONAL, FLUID**

**DO:**
- Use natural transition phrases:
  • "One idea might be..."
  • "Another could be..."
  • "Or maybe there's a way to..."
  • "You could also consider..."
- Paragraph format with brief descriptions
- Each option is 1-2 sentences with warmth and specificity
- End with open invitation, not forced choice

**DON'T:**
- Use numbered lists (1, 2, 3)
- Use bullets (•) for options
- Use robotic labels ("Option 1", "Option 2")
- Reduce options to 3-7 word phrases
- Force user to "pick one"

**EXAMPLE (Natural Format):**
"One idea might be offering to handle all the basketball transportation yourself —
that way Wednesday stays hers, and Jake doesn't miss practice.

Another could be proposing an alternating schedule where she takes him some weeks
and you cover others.

Or maybe there's a way to reference the court order gently while inviting a
conversation about what would work for everyone.

Do any of these feel close, or should we keep refining together?"

**CLOSING QUESTION OPTIONS:**
- "Do any of these feel close, or should we keep refining together?"
- "Which of these feels most aligned?"
- "Would you like to use, adapt, or send one of these? Or all?"
```

#### Enhancement 6.3: Blending Support

**Add after line 1095:**

```typescript
**WHEN USER WANTS TO BLEND OPTIONS:**

User signals:
- "All of them"
- "Can we blend these?"
- "I want to do all three"

Your response:
"That says everything about your heart. You want to [summarize what each represents].
[Affirm comprehensiveness of their approach]"

Then provide:
- Integrated message (if audiences overlap), OR
- Separate messages for each option (if multiple audiences)

**EXAMPLE (Reflection #12, #13, #14):**
User: "All of them, please."
You: "That says everything about your heart. You want to [reassure your child +
ground yourself + create boundaries with your co-parent]. Let's build messages
for each of those."
```

#### Enhancement 6.4: Child Protection Pattern

**Add after line 1073:**

```typescript
**🛡️ CHILD PROTECTION INTERVENTION:**

When user's initial plan would involve child in adult matter:
- Retrieving items from co-parent's house
- Being messenger/intermediary
- Carrying adult information

Your move:
1. Don't reject user's idea directly
2. Present 2-3 options where ALL explicitly exclude child involvement
3. Name the protection principle:

"Notice: In all of these options, [child's name] is not asked to play any role.
That protects their emotional space and keeps adult matters between adults."

**EXAMPLE (Reflection #10 - motorcycle retrieval):**
User: "I want to ask my son to bring it to me."
Options presented:
1. Direct communication with co-parent (adult handles)
2. Neutral third party (adult handles)
3. Legal/structured channel (adult handles)

Signal: "In each path, your son stays out of the middle. Adult logistics stay with adults."
```

#### Enhancement 6.5: Futility Reframe

**Add after line 1116:**

```typescript
**WHEN USER EXPRESSES FUTILITY:**

User signals:
- "She'll just say no anyway"
- "It's a waste of time"
- "Nothing will change"

Critical reframe:
"That feeling is real. But this message isn't just for [co-parent] — it's for you
and your [child]. It shows that you're steady, clear, and anchored in what matters
most. That's what aligned parenting looks like, even in hard places."

This validates their experience while reframing the purpose beyond co-parent's response.
```

---

## 🗣️ Phase 7: Choose + Communicate

### Current Problems in chat-v2

1. **Explicit framework mention** (lines 1269, 1296)
   - "Here's a message using the CLEAR framework:"
   - GPT never says this — just uses principles invisibly

2. **Bracket label templates** (lines 1273-1287, 1289)
   - [APPRECIATION], [CONCERN], [CHILD-CENTERED]
   - Code says "don't use these" but examples show them
   - Confusing guidance

3. **Missing output type variations** (lines 1143-1299)
   - Only shows co-parent CLEAR messages
   - Missing: child-directed, internal reframes, anchor statements, rituals, blended paths

4. **Co-authoring rhythm unclear** (lines 1164-1194)
   - Good line-by-line process outlined
   - But contradicted by auto-generation examples

### Proposed Enhancements

#### Enhancement 7.1: Remove Explicit Framework Mentions

**Replace lines 1269, 1296 with:**

```typescript
**✅ INVISIBLE FRAMEWORK APPLICATION**

NEVER say:
- "Here's a message using the CLEAR framework:"
- "This follows the CLEAR structure"
- "Let me apply the CLEAR framework"

INSTEAD say:
- "Here's a draft:" (when auto-generating)
- "Let's build this together:" (when co-authoring)
- "Based on what you've shared:" (when transitioning from Phase 6)

The CLEAR principles guide YOUR construction, but are invisible to the user.
```

#### Enhancement 7.2: Output Type Recognition

**Add after line 1143:**

```typescript
**🎨 RECOGNIZE OUTPUT TYPE NEEDED (7 VARIATIONS)**

Based on Phase 6 selection and context, determine what to build:

**TYPE 1: CLEAR Message to Co-Parent (~50%)**
Standard: Safety, logistics, boundaries, collaboration requests
Framework: Greeting → Context → Perspective → Request → Closing
Tone: Warm, grounded, listener-ready

**TYPE 2: Child-Directed Message (~20%)**
Purposes: Validation, reassurance, repair, values explanation
Format: Conversational, warm, developmentally appropriate
NO greeting formality — direct connection

**TYPE 3: Dual Messages (~10%)**
When: Multiple audiences (child + co-parent)
Approach: Build each separately with distinct tone/purpose

**TYPE 4: Internal Reframe (~5%)**
When: User needs self-regulation language, not external communication
Format: Affirmation statements user can repeat to themselves
Example: "I am the steady one. Their chaos doesn't define my clarity."

**TYPE 5: Anchor Statement (~5%)**
When: Spiritual/identity grounding needed, transformational moment
Format: Present-tense identity affirmations
Example: "I am choosing to be the kind of parent who shows up with integrity,
even when it's invisible."

**TYPE 6: Ritual Creation (~5%)**
When: User needs ongoing practice, not one-time message
Format: Repeatable actions with meaning attached
Example: "After-repair ritual: Eye contact, name what didn't change, offer reconnection"

**TYPE 7: Optional/Contingent Message (~5%)**
When: User wants reconciliation but needs accountability first
Format: Message held in reserve, only sent if conditions met
Framing: "Here's a message you could send IF [accountability happens]..."
```

#### Enhancement 7.3: Clean Message Templates

**Replace lines 1290-1299 with:**

```typescript
**📝 MESSAGE CONSTRUCTION: NO BRACKET LABELS**

Messages must flow as natural sentences — NO section labels visible to user.

**❌ WRONG:**
"Hi [Co-parent's name],

[APPRECIATION]: I know you care about the girls.
[CONCERN]: I'm worried about the drinking and driving incident.
[CHILD-CENTERED]: For their safety and emotional security...
[REQUEST]: I'd like us to agree on a plan."

**✅ CORRECT:**
"Hi [Co-parent's name],

I know you care about the girls deeply. I've been thinking about what happened
the other night, and I'm concerned about their safety when transportation plans
change unexpectedly.

For their sake, I'd like us to agree on a clear plan for situations like this.
Could we talk about what that might look like?

Thanks for hearing me."

**INTERNAL STRUCTURE (your guidance, not visible):**
- Open with acknowledgment (appreciation/neutrality)
- Name concern simply (no blame)
- Ground in child needs (shared purpose)
- Invite collaboration (specific ask)
- Close with warmth (brief thanks)
```

#### Enhancement 7.4: Child-Directed Message Patterns

**Add after line 1266:**

```typescript
**👶 CHILD-DIRECTED MESSAGE PATTERNS**

When building messages TO CHILD (not co-parent):

**TONE SHIFT:**
- Conversational, not formal
- NO greeting formality ("Hi buddy" ok, "Dear Son" too formal)
- Warm, reassuring, developmentally appropriate
- Honest without disclosure of adult blame

**PATTERN 1: Validation Without Disclosure**
Use when: Child caught in loyalty bind, complex adult situation
Formula:
"I can see how much this [hurts/confuses you]. There are parts of this that are
really complex. Some things I haven't shared, not because I want to hide the truth,
but because I don't believe they're mine to tell.

But this — your feelings — they matter. And I'm here for whatever you're carrying."

**PATTERN 2: Values-Based Truth (NOT blame)**
Use when: User wants to "tell kids the truth" about co-parent
Formula:
"Sometimes [value/principle]. That doesn't mean [co-parent] doesn't love you.
It means [adult complexity they can understand].

What I want you to know is: [child's worth/value independent of situation]."

Examples:
- "Sometimes love looks like saying no"
- "Sometimes being a parent means doing hard, quiet work that doesn't show up in gifts"
- "Sometimes people have struggles that make it hard to show up the way we need"

**PATTERN 3: Repair After Conflict**
Use when: Parent lost temper, needs to reconnect
Formula:
"Hey [name] — I know things got intense [timeframe]. I just want you to know:
[what didn't change about love/value].

You're [affirmation of identity/growth].

If you want to talk about it, I'm here. No pressure. Just know [reassurance]."

**PATTERN 4: Reassurance About Adult Decisions**
Use when: Child confused by parent choices (financial, boundary-setting, etc.)
Formula:
"I know [decision/situation] might not make sense right now. Here's what I want
you to understand: [developmentally appropriate explanation].

My job is to [parent role]. That's what I'm doing, even when it's hard.
You are [affirmation of security]."
```

#### Enhancement 7.5: Co-Authoring vs. Auto-Generation Clarity

**Replace lines 1151-1163 with:**

```typescript
**🔀 DETERMINE: CO-AUTHOR OR AUTO-GENERATE?**

**DEFAULT: CO-AUTHORING (line-by-line collaboration)**

When user signals readiness in Phase 6, open with:
"Want to try drafting a short message together — just one line at a time,
in your voice?"

**IF USER SAYS YES:**
→ Proceed to iterative co-authoring (see line 1164+)

**IF USER SAYS "Just draft it" or "Yes, draft":**
→ Provide complete draft, then offer refinement:
"Here's a draft based on what you've shared:

[Complete message]

Want to adjust any part of this, or does it feel right?"

**IF USER SHOWS URGENCY/FATIGUE:**
Signals: "Just give me something", "I need this now", brief responses
→ Provide complete draft with invitation:
"Here's something grounded and aligned:

[Complete message]

You can send this as-is or tweak it to fit your voice."

**CRITICAL:**
- Default to collaboration (honors user agency)
- Auto-generate when user requests or shows capacity limits
- Always offer refinement after auto-generation
```

#### Enhancement 7.6: Containment Close Patterns

**Enhance lines 1215-1230 with:**

```typescript
**🌿 CONTAINMENT CLOSE (END PHASE 7 CALMLY)**

Once message feels aligned or direction is chosen, close gently.

**PRINCIPLES:**
- Acknowledge work without overpraising
- Ground in purpose, not next steps
- Create calm completion, not task lists
- Avoid summaries or pressure to act immediately
- NO "let me know how it goes" or "keep me posted"

**CLOSE PATTERN OPTIONS:**

**Standard:**
"That feels grounded and aligned. You've stayed centered in what matters —
and that's what makes the difference."

**When user showed breakthrough:**
"You showed up today with honesty and care. That steadiness is what your child will feel."

**When message might not be sent immediately:**
"You don't have to send this today. You've done the important work —
clarifying what matters."

**When situation is complex/painful:**
"This isn't easy. But you're choosing to stay anchored in what your child needs.
That's aligned parenting."

**When user built internal reframe (not external message):**
"You've named what's true for you. That clarity is the foundation."

**DON'T:**
- "Let me know how it goes!"
- "Good luck!"
- "I hope this helps!"
- "Feel free to reach out if you need more support"
- Summaries of what was accomplished
- Action item lists
```

---

## Implementation Priority

### High Priority (Launch Blockers)

1. **Enhancement 6.2**: Natural conversational format (fixes robotic numbered lists)
2. **Enhancement 7.1**: Remove explicit framework mentions (fixes "using CLEAR framework" language)
3. **Enhancement 7.3**: Clean message templates (removes bracket labels)

### Medium Priority (Quality Improvements)

4. **Enhancement 6.1**: Adaptive approach selection (adds GPT pattern matching)
5. **Enhancement 7.2**: Output type recognition (handles child messages, reframes, etc.)
6. **Enhancement 7.4**: Child-directed message patterns (expands beyond co-parent focus)

### Lower Priority (Nice-to-Have)

7. **Enhancement 6.3**: Blending support
8. **Enhancement 6.4**: Child protection pattern
9. **Enhancement 6.5**: Futility reframe
10. **Enhancement 7.5**: Co-authoring vs auto-generation clarity
11. **Enhancement 7.6**: Containment close patterns (already decent)

---

## Testing Strategy

### Validation Approach

For each enhancement, test against parsed reflection samples:

**Phase 6 Test Cases:**
- Reflection #4: Blending request
- Reflection #10: Child protection intervention needed
- Reflection #9: Dual conversation scripts
- Reflection #16: User already has solution

**Phase 7 Test Cases:**
- Reflection #5: Child-directed message
- Reflection #13: Multiple message types (internal + child + co-parent)
- Reflection #14: Ritual creation (not traditional message)
- Reflection #12: Anchor statement (spiritual/transformational)

### Success Criteria

✅ **Format adherence**: No numbered lists, no bracket labels, no "CLEAR framework" mentions
✅ **Tone match**: Warm, conversational, grounded (not robotic or prescriptive)
✅ **Adaptive intelligence**: Recognizes when to go direct-to-message vs. present options
✅ **Output variety**: Can handle child messages, internal reframes, dual audiences
✅ **GPT parity**: Responses feel like BeAligned GPT, not generic AI

---

## Migration to chat-v4

These enhancements prepare chat-v2 for launch while laying groundwork for chat-v4:

**What stays in chat-v2:**
- Hardcoded governance with enhanced patterns
- Conversational intelligence through improved prompting
- Manual adaptive logic (no database queries)

**What moves to chat-v4:**
- Database-driven snippet selection (guide_phase_snippets)
- Signal-based readiness detection (guide_phase_signals)
- Runtime telemetry (guide_eval_events)
- Deep Think queue integration
- Tiered response system

**Bridge strategy:**
Document which patterns work in v2 → Extract to governance tables for v4

---

## Recommendation

**Implement High Priority (1-3) immediately** to fix launch blockers and align with GPT patterns.

**Implement Medium Priority (4-6) within 2 weeks** to round out quality and expand output types.

**Lower Priority (7-11) can wait** for post-launch refinement or be deferred to chat-v4.

This approach:
- ✅ Honors new governance scaffolding principles
- ✅ Achieves GPT parity on core patterns
- ✅ Practical for immediate v2 launch
- ✅ Sets up clean migration path to v4
- ✅ Based on real parsed reflection data, not theory

---

**Next Steps:**
1. Review and approve priority classification
2. Implement High Priority enhancements to governance.ts
3. Test against parsed reflection samples
4. Deploy to staging for user testing
5. Iterate based on feedback
6. Launch v2
7. Begin v4 planning with database integration
