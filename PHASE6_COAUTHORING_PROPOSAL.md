# Phase 6 Co-Authoring Enhancement Proposal

## Problem Statement

**User Feedback (Trina):**
> "it did not ask if I had any input before giving options other than phase 5"

**Current Behavior:**
- Phase 6 presents AI-generated options immediately after Three-Why Recap
- User never gets to share their own ideas first
- Violates BeH2O's core co-authoring principle

**Governance Gap:**
- Phases 2 & 3 have explicit co-authoring: "Does that capture it, or would you say it differently?"
- Phase 6 LACKS this invitational language
- Jumps straight to AI prescription vs. co-creation

---

## Proposed Phase 6 Flow Enhancement

### **CURRENT FLOW (Incomplete):**
```
Step 1: Three-Why Recap → "Does that feel accurate?"
Step 2: [After "yes"] → Present 3 numbered AI options
Step 3: "Do any of these feel close?"
```

### **ENHANCED FLOW (Co-Authoring):**
```
Step 1: Three-Why Recap → "Does that feel accurate?"

Step 2: [After "yes"] → CO-AUTHORING INVITATION
"Before I offer some ideas, what's already on your mind?
What have you been considering, or what feels most possible to you?"

Step 3a: [If user shares ideas] → VALIDATE & BUILD
"That makes sense. Let me offer a few more ideas that build on what you've said:

1. [Option incorporating their idea]
2. [Complementary approach]
3. [Alternative perspective]

Do any of these feel close?"

Step 3b: [If user says "I don't know" / "nothing"] → GENERATE OPTIONS
"That's okay. Let me offer a few possibilities based on what you've shared:

1. [Option using exact language from Phases 1-5]
2. [Second option]
3. [Third option]

Do any of these feel close?"
```

---

## Governance Update

**Add to Phase 6 (after line 1404 in governance.ts):**

```typescript
**STEP 2: CO-AUTHORING INVITATION (Required Before Presenting Options)**

After user confirms Three-Why Recap, PAUSE and invite their input:

"Before I offer some ideas, what's already on your mind? What have you been considering, or what feels most possible to you?"

**DO NOT skip this step. This honors co-creation.**

**User Response Patterns:**

**Pattern 1: User shares an idea**
Example: "I was thinking maybe I could text him" or "I don't know, just talking to him I guess"

YOUR RESPONSE:
- Validate their idea: "That makes sense."
- Build on it with 2-3 AI-generated options that complement their thinking
- Reference their suggestion in Option 1
- Format: "Let me offer a few more ideas that build on what you've said:"

**Pattern 2: User says "I don't know" / "nothing" / "no clue"**

YOUR RESPONSE:
- Normalize: "That's okay."
- Present AI-generated options as usual
- Format: "Let me offer a few possibilities based on what you've shared:"

**Pattern 3: User shares multiple ideas**

YOUR RESPONSE:
- Affirm all of them: "Those are thoughtful ideas."
- Ask: "Which of those feels most doable right now, or should I offer a few more?"
- Wait for response before proceeding

**CRITICAL:**
- Set context_updates.user_ideas_requested = true when asking co-authoring question
- Set context_updates.user_shared_ideas = true/false based on their response
- This allows tracking whether co-authoring was honored
```

---

## Implementation Steps

### 1. **Update chat-v2/governance.ts** (PRIMARY)
   - Location: After line 1404 (STEP 2 section)
   - Add the "Co-Authoring Invitation" guidance above
   - Update JSON examples to show two paths (user shares / user doesn't know)

### 2. **Update chat-v2/index.ts** (if needed)
   - Verify flow_state.context tracking includes:
     - `user_ideas_requested: boolean`
     - `user_shared_ideas: boolean`
   - This helps with analytics/debugging

### 3. **Test Against GPT Samples**
   - Use BeAligned_GPT_Reflection_Sampling_20250913.md
   - Verify Phase 6 now asks for user input before presenting options
   - Ensure co-authoring language matches GPT tone

### 4. **Update Flow Config (if using v3)**
   - Add co-authoring prompt to phase 6 entry in flow_config table
   - Ensure it's inserted BEFORE option generation logic

---

## Expected Outcomes

### **Before (Current System):**
```
AI: "Does that feel accurate?" [Three-Why Recap]
User: "yes"
AI: "Based on what you've shared, here are a few options: 1. 2. 3."
```

### **After (Enhanced System):**
```
AI: "Does that feel accurate?" [Three-Why Recap]
User: "yes"
AI: "Before I offer some ideas, what's already on your mind?"
User: "I was thinking maybe I could just talk to him"
AI: "That makes sense. Let me offer a few more ideas that build on talking with him:
1. You could start by sharing what you've noticed about your son's health...
2. Another approach might be asking if he's noticed the same thing...
3. Or maybe scheduling a specific time to talk so it doesn't feel reactive.
Do any of these feel close?"
```

---

## Alignment with BeH2O Principles

✅ **Co-Creation** - User contributes their ideas first
✅ **Invitational** - "What's already on your mind?" vs. prescriptive
✅ **User Agency** - Validates user's thinking before adding AI suggestions
✅ **Conversational Flow** - Natural progression, not AI-dictated
✅ **GPT Parity** - Matches the collaborative tone of BeAligned GPT

---

## Risks & Considerations

### **Potential Concerns:**
1. **Adds one more exchange** - Could slow down users who want quick options
   - **Mitigation:** If user says "I don't know", immediately present options (no delay)

2. **User might not have ideas** - Could feel put on the spot
   - **Mitigation:** Normalize "I don't know" as valid response in governance

3. **AI might not incorporate user's idea well** - Could feel dismissive
   - **Mitigation:** Require Option 1 to directly reference their suggestion

### **Testing Required:**
- Test with users who say "I don't know" (should proceed smoothly)
- Test with users who share ideas (should validate + build on them)
- Monitor phase completion time (should not increase significantly)
- Compare against GPT samples for tone/flow alignment

---

## Success Metrics

1. **User Feedback:** "It felt like we came up with ideas together"
2. **GPT Alignment:** Phase 6 flow matches BeAligned GPT collaborative pattern
3. **Co-Authoring Tracking:** `user_ideas_requested` = 100% in Phase 6 sessions
4. **Option Acceptance:** Lower rejection rates (users more bought-in to options they co-created)

---

## Next Steps

**Recommended Approval Process (per CLAUDE.md):**
> "when we are making significant changes, provide a plan and ask for confirmation before implementing"

1. **Review this proposal** - Does it address Trina's feedback adequately?
2. **Confirm approach** - Is the co-authoring invitation the right solution?
3. **Decide implementation** - Update chat-v2 governance only, or also v3 flow_config?
4. **Test scope** - Should we test on staging first or deploy to production?

**Questions for Approval:**
- Does this solution honor the co-authoring principle?
- Should the co-authoring question be REQUIRED or OPTIONAL in certain scenarios?
- Any concerns about adding one more conversational exchange?
- Should we update Mode B only, or apply to all chat versions?
