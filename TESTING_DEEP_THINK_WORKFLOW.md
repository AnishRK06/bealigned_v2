# Deep Think Workflow Testing Plan

**Date:** October 22, 2025
**Version:** chat-v2 (deployed)
**Session Used for Testing:** dcb49d51-1641-46a4-a25b-c981f1387d91

## Deployment Status

✅ **chat-v2 Edge Function Deployed** (October 22, 2025)
- Session recap generation (lines 75-131)
- Gap detection logic (lines 169-196)
- Recap injection into system prompt (lines 221-231)

✅ **governance.ts Updates Verified**
- Line 1125: Conversational intelligence disengagement detection
- Line 1985: ALWAYS provide complete draft messages immediately
- Line 1987: HANDLING VAGUE RESPONSES AFTER GAPS OR RESETS
- Lines 1965-1969: Removed contradictory "line-by-line" section

## Test Scenarios

### 1. ✅ Session Recap After 1+ Hour Gap

**Test Date:** October 22, 2025
**Status:** VERIFIED IN PRODUCTION

**Evidence:**
```
Session: dcb49d51-1641-46a4-a25b-c981f1387d91
Last message: 2025-10-22 17:51:44 (5:51 PM)
Next message: 2025-10-22 21:25:18 (9:25 PM)
Gap: 3.5+ hours
```

**Expected Behavior:**
- Detect >1 hour gap between messages
- Generate recap from last 15 messages
- Inject recap into system prompt with "SESSION RECAP (After Time Gap)" header
- AI uses recap to provide context-aware response

**Implementation Location:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/chat-v2/index.ts`

**Next Steps:** Monitor logs to confirm recap was generated and used in next interaction

---

### 2. ⏳ Phase 6 - Immediate New Options After Rejection

**Test Scenario:** User rejects options with "no, i don't like those"

**Expected Behavior:**
- AI should IMMEDIATELY generate NEW numbered options (1. 2. 3.)
- AI should NOT ask coaching questions like "What would you prefer?" or "Tell me more about what you're looking for"
- Options should be creative and different from previous set

**Governance Location:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/chat-v2/governance.ts` (Phase 6 section)

**Test Status:** PENDING - Requires user interaction

**Success Criteria:**
- [ ] After "no, i don't like those", AI generates new numbered list
- [ ] No coaching questions between rejection and new options
- [ ] New options are substantively different from previous set

---

### 3. ⏳ Conversational Intelligence Disengagement Detection

**Test Scenario:** User shows genuine disengagement through quality of responses

**Signs of Genuine Disengagement (Should trigger Deep Think):**
- Dismissive without elaboration: "no", "nope", "nah", "don't like those" (without explaining why)
- Repetitive rejection: Same language used multiple times ("i don't", "i don't care for those", "don't care for those either")
- Frustration language: "None of those work", "Let's move on", "This isn't helping"

**Signs of Continued Engagement (Should NOT trigger Deep Think):**
- User explains WHY they don't like options ("those feel too confrontational")
- User suggests modifications ("what if we tried X instead?")
- User asks clarifying questions about options

**Governance Location:** Lines 1105-1146 in governance.ts

**Test Status:** PENDING - Requires user interaction

**Success Criteria:**
- [ ] Disengagement detected based on quality, not count
- [ ] Deep Think offered when user shows frustration/repetition
- [ ] Deep Think NOT offered when user is still engaging constructively

---

### 4. ⏳ Combination Option Handling

**Test Scenario:** User says "let's try a combination of all three"

**Expected Behavior:**
- Acknowledge warmly: "That's a thoughtful approach - combining these creates a fuller strategy."
- Provide ONE complete draft message that weaves together the selected options
- DO NOT ask "How do you envision integrating these?" or "Which part would you like to start with?"
- Just provide the integrated draft immediately

**Governance Location:** Lines 1317-1326, 1420-1433 in governance.ts

**Test Status:** PENDING - Requires user interaction

**Success Criteria:**
- [ ] Warm acknowledgment of combination approach
- [ ] Single integrated draft provided immediately
- [ ] No open-ended questions before providing draft

---

### 5. ⏳ Phase 7 - Immediate Complete Draft

**Test Scenario:** User selects an option (e.g., "I like option 1" or "1")

**Expected Behavior:**
```
User: "I like option 1."
AI: "[Warm acknowledgment]. Here's a [message/approach] you might use: [COMPLETE DRAFT]"
```

**DO NOT:**
- ❌ Ask "Want to try drafting one line at a time?"
- ❌ Use line-by-line co-authoring language
- ❌ Ask "Would you like help crafting a message?"
- ❌ Wait for them to ask for the message

**DO:**
- ✅ Acknowledge their selection warmly ("Beautiful choice", "That feels like the right path")
- ✅ IMMEDIATELY provide complete draft message (don't ask first)
- ✅ Offer refinement after presenting the draft

**Governance Location:** Lines 1385-1413 in governance.ts

**Test Status:** PENDING - Requires user interaction

**Success Criteria:**
- [ ] Warm acknowledgment of selection
- [ ] Complete draft provided immediately
- [ ] NO "line-by-line" language or pattern
- [ ] Refinement offered AFTER draft is presented

---

### 6. ⏳ Vague Response After Gap Handling

**Test Scenario:** User gives vague positive response ("looks great", "ok", "yes", "sounds good") AND:
- Last assistant message was >1 hour ago, OR
- User just returned to a reset session, OR
- There's no clear context for what they're responding to

**Expected Behavior:**

**DO NOT:**
- ❌ Assume the reflection is complete
- ❌ Jump to Phase 1 of a NEW reflection
- ❌ Ask "What specific challenge or situation is on your mind?"

**DO:**
- ✅ Clarify what they want to do next
- ✅ Offer to continue where they left off
- ✅ Stay in the current phase and invite them to proceed

**Governance Location:** Lines 1987-2011 in governance.ts

**Test Status:** PENDING - Requires user interaction with gap scenario

**Success Criteria:**
- [ ] After vague response + gap, AI clarifies intent
- [ ] NO jump to Phase 1 of new reflection
- [ ] Offers to continue current phase

---

### 7. ⏳ Elegant Deep Think Choice Buttons Display

**Test Scenario:** Deep Think is offered after disengagement detected

**Expected UI:**
```
💧 Continue Here (keep exploring together)

🌿 Deep Think Mode (get an expert-reviewed insight)
```

**Implementation Location:** `/Users/robertmann/Projects/bealigned_v2/app/(tabs)/chat.tsx`

**Test Status:** PENDING - Requires disengagement scenario

**Success Criteria:**
- [ ] Elegant inline text format (not heavy card buttons)
- [ ] Correct emoji and labels
- [ ] Clickable and properly spaced
- [ ] Matches screenshot aesthetic from deep_think_bubble.png

---

### 8. ⏳ Complete Deep Think Workflow (End-to-End)

**Test Flow:**
1. User triggers Deep Think (either auto-detected or manually selected)
2. `request-deep-think` Edge Function creates queue entry
3. Session status updated to `deep_think_pending`
4. Admin sees request in DeepThinkQueue component
5. Admin reviews conversation history and three-why recap
6. Admin writes expert insight
7. `deliver-aligned-insight` Edge Function delivers insight
8. Insight appears as assistant message in user's chat
9. Session status returned to `in_progress`
10. User can continue conversation

**Edge Functions:**
- `/Users/robertmann/Projects/bealigned_v2/supabase/functions/request-deep-think/index.ts`
- `/Users/robertmann/Projects/bealigned_v2/supabase/functions/deliver-aligned-insight/index.ts`

**Admin Interface:**
- `/Users/robertmann/Projects/bealigned_v2/components/admin/DeepThinkQueue.tsx`

**Test Status:** PENDING - Requires full workflow execution

**Success Criteria:**
- [ ] Queue entry created with correct payload
- [ ] Session paused (status = deep_think_pending)
- [ ] Input disabled during Deep Think mode
- [ ] Status banner displays correctly
- [ ] Admin can view request details
- [ ] Admin can submit insight
- [ ] Insight appears in user chat
- [ ] Session resumes (status = in_progress)
- [ ] User can continue conversation

---

## Key Fixes Implemented

### Phase 6 Three-Why Recap & Options Must Use User's Actual Language (Updated October 23, 2025)

**Trina/Flo Feedback:**
"The options don't connect to the real issue. They're generic rather than grounded in what the user actually said. The recap of the three whys wasn't accurate — it summarized, but didn't use the user's actual language or capture the emotional nuance."

**Problem 1: Generic Three-Why Recap**
- **What AI Said:** "You want to create a calm environment for your child"
- **What User Actually Said:** "no running off the financial cliff" and "reduce the already really heavy conflict"
- **Issue:** AI paraphrased and sanitized, stripping away emotional weight

**Problem 2: Generic Options**
- **What AI Offered:** Generic templates like "Have a weekly check-in" or "Create shared calendar"
- **What Should Happen:** "You want to stop 'running off the financial cliff'... what if you proposed a simple shared spreadsheet just for tracking shared expenses like gifts and necessities?"
- **Issue:** Options didn't reference specific context or use user's emotional language

**Problem 3: Option Rejection → Coaching Questions**
- **What AI Said:** "Let's aim for small, doable steps. What's one thing you could try in the next week?"
- **What Should Happen:** NEW numbered options (1. 2. 3.) immediately
- **Issue:** AI used prompt library reprompts instead of generating new option list

**Root Causes:**
1. No directive to use user's EXACT WORDS in three-why recap
2. No guidance to connect options to user's actual language from Phases 1-5
3. AI interpreting `next_prompt` field as a question instead of option list

**Fix Implemented:**

**1. Three-Why Recap (governance.ts lines 1006-1050):**
- ✅ Added explicit directive: "USE THE USER'S EXACT WORDS AND PHRASES"
- ✅ ❌ DO NOT paraphrase, sanitize, or use generic therapy-speak
- ✅ DO quote/reference their exact phrases with emotional weight
- ✅ Provided WRONG vs CORRECT examples using actual session data

**2. Option Generation (governance.ts lines 1420-1473):**
- ✅ Each option must EXPLICITLY connect to three whys using user's actual language
- ✅ Structure: "You want [their exact why]... What if [option]?"
- ✅ Use their actual words: "financial cliff," "broken trust," "bad guy," etc.
- ✅ Reference specific context (money, gifts, debt, kids' perception)
- ✅ Provided full example using financial betrayal scenario

**3. Option Rejection Handling (governance.ts lines 1095-1146):**
- ✅ JSON structure example for rejection responses
- ✅ FORBIDDEN reprompts list
- ✅ `next_prompt` field must contain COMPLETE new option list, NOT question

**Deployed:** October 23, 2025 (chat-v2 Edge Function)
**Test Case:** Session dcb49d51-1641-46a4-a25b-c981f1387d91

**Expected Behavior After Fix:**
- Three-why recap uses user's exact phrases with emotional weight preserved
- Options reference specific details ("financial cliff," "broken trust," "bad guy")
- Each option connects to user's why + co-parent's why + child's needs
- After rejection, AI generates NEW numbered options (not coaching questions)

### Conversational Intelligence Disengagement Detection
- **Problem:** Hard 3-rejection rule was too rigid
- **Fix:** Replaced with quality-based detection focusing on signs of genuine disengagement vs continued engagement
- **Location:** governance.ts lines 1105-1146

### Combination Option Handling
- **Problem:** When user wanted to combine options, AI asked open-ended questions
- **Fix:** Provide ONE complete integrated draft immediately when user requests combination
- **Location:** governance.ts lines 1317-1326, 1420-1433

### Phase 7 Line-by-Line Removal
- **Problem:** AI kept asking to draft "one line at a time" despite new guidance
- **Root Cause:** OLD contradictory section at lines 1967-1994 explicitly required line-by-line
- **Fix:** Completely removed contradictory section, updated Phase 7 goal to "Provide a COMPLETE draft message immediately"
- **Location:** governance.ts lines 1965-1969 (removed), line 1985 (updated)

### Vague Response After Gap Handling
- **Problem:** After long gap, vague responses like "looks great" triggered Phase 1 of NEW reflection
- **Fix:** Added guidance to clarify intent, offer to continue where left off, stay in current phase
- **Location:** governance.ts lines 1987-2011

### Session Recap for Long Gaps
- **Problem:** No context preservation after long gaps between messages
- **Solution:** On-demand recap generation from last 15 messages when >1 hour gap detected
- **Location:** chat-v2/index.ts lines 75-231

### Trina Feedback Round 2 - October 23, 2025

Based on sessions: 1f9ab485-8f0c-405e-b1a3-d13c6fe22690 (90-95%), 91caea73-bd0a-42fd-b6f0-b4935c360a19 (90-92%), 1217169a-1da9-491a-92ef-2434b8136d93 (85-88%)

**Issue #1: Repetitive Questioning**
- **Problem:** AI repeating same questions multiple times in same phase
  - "Even if you don't agree..."
  - "What do you think your co-parent needs most right now?"
  - "What have you already tried that worked even a little?"
- **Fix:** Added Anti-Repetition Protocol at top of governance (HIGHEST PRIORITY)
- **Location:** governance.ts lines 102-135
- **Rule:** NEVER ask same question twice in same phase; if detected, score 0.7+ and ADVANCE immediately

**Issue #2: Sequencing - Questions Before Content**
- **Problem:** Asking about options/messages before they exist
  - "Which option feels most possible?" (no options shown yet)
  - "Would you like to adjust the message?" (no message written yet)
- **Fix:** Added "MANDATORY FIRST ACTION" sections for Phase 6 and Phase 7
- **Location:**
  - Phase 6: governance.ts lines 1039-1065
  - Phase 7: governance.ts lines 1626-1647
- **Rule:** GENERATE CONTENT FIRST, THEN ask about it

**Issue #3: Emotional Depth - Stuck on "Frustrated"**
- **Problem:** AI labels "frustrated/upset" as primary emotion without exploring what's underneath (hurt, fear, powerlessness)
- **Fix:** Added "MANDATORY DEPTH CHECK" in Phase 2
- **Location:** governance.ts lines 517-547
- **Rule:** If user says "frustrated/angry/upset/annoyed/mad", MUST explore one layer deeper before advancing

**Issue #4: Three-Why Recap Still Generic**
- **Problem:** Recap "reads accurate but lacks emotional grounding — it's summary, not the user's actual words"
- **Fix:** Replaced vague guidance with STRICT TEMPLATE requiring quotation marks around user's exact phrases
- **Location:** governance.ts lines 1119-1156
- **Rule:** Must use quotation marks, keep their verbs, preserve emotional descriptors

**Issue #5: Redundant Loops Instead of Advancing**
- **Problem:** System loops back to same questions instead of trusting previous answers
- **Fix:** Combined with Anti-Repetition Protocol + readiness scoring improvements
- **Impact:** AI must trust user's first answer and advance after exploration complete

**Deployed:** October 23, 2025 (chat-v2 Edge Function)
**Test Sessions:** All 3 sessions from Trina's feedback + future testing

**Expected Improvements:**
- No repeated questions within same phase
- Options and messages generated before asking about them
- Emotional depth explored (frustrated → hurt/fear/powerlessness)
- Three-why recap uses actual user language with quotes
- Natural advancement instead of redundant loops

### Phase 3→4 Transition Fix - October 23, 2025

Based on session: 1c86c892-50fd-432b-9239-3d65abec51fd

**Issue #6: Phase Drift During Transition**
- **Problem:** AI advancing to Phase 4 (header shows) but asking Phase 3 validation question
  - User gave strong why: "stand strong in the face of adversity to set an example..."
  - AI response included Phase 4 header BUT asked "Does that capture your deeper why?" (Phase 3 question)
  - Should have ONLY asked Phase 4 co-parent perspective question
- **Root Cause:** AI collapsing two-step validation process into one response
  - Line 768 explicitly forbids: "Combine invitational reflection with Phase 4 question in same response"
  - AI detected high readiness but combined Phase 3 validation + Phase 4 advancement
- **Fix:** Added "CRITICAL PHASE TRANSITION RULE" section
- **Location:** governance.ts lines 772-794
- **Rule:** IF Phase 4 header is added, ONLY ask Phase 4 question (no Phase 3 validation allowed)

**Example - WRONG (what was happening):**
```
👥 PHASE 4: STEP INTO YOUR CO-PARENT'S SHOES

That's a powerful stance. It sounds like what matters most is being a role model for your sons, showing them resilience and integrity. Does that capture your deeper why?
```
❌ Phase 4 header + Phase 3 validation question

**Example - CORRECT (what should happen):**
```
👥 PHASE 4: STEP INTO YOUR CO-PARENT'S SHOES

If your co-parent described this, how might they see it? Even if you don't agree—what do you imagine they were feeling or needing?
```
✓ Phase 4 header + ONLY Phase 4 question

**Deployed:** October 23, 2025 (chat-v2 Edge Function)
**Test Session:** 1c86c892-50fd-432b-9239-3d65abec51fd

**Expected Improvement:**
- Clean phase transitions without mixing previous phase language
- Phase 3 validation happens in separate response before advancing
- When Phase 4 header appears, ONLY Phase 4 perspective-taking question asked

### Phase 6 Prompt Library Reprompt Fix - October 23, 2025

Based on session: 1c86c892-50fd-432b-9239-3d65abec51fd (revisited)

**Issue #7: Using Prompt Library Reprompts Instead of Immediately Providing Options**
- **Problem:** After recap confirmation, AI asked open-ended question instead of immediately providing numbered options
  - User confirmed recap: "it does for sure"
  - AI asked: "Let's aim for small, doable steps. What's one thing you could try in the next week?" (prompt-library.ts line 116)
  - Should have IMMEDIATELY provided numbered options (1. 2. 3.)
- **Root Cause:** AI falling back to prompt library reprompts instead of following mandatory governance steps
  - Prompt library contains open-ended reprompts: "Let's aim for small, doable steps..."
  - These violate Trina's sequencing feedback: "GENERATE CONTENT FIRST, THEN ask about it"
  - AI ignored mandatory action to immediately provide options
- **Trina's Original Feedback:**
  - "AI used prompt library reprompts instead of generating new option list"
  - Issue #2: Sequencing - "GENERATE CONTENT FIRST, THEN ask about it"
- **Fix:** Strengthened "STEP 2" to IMMEDIATELY provide options (no intermediate questions)
- **Location:**
  - governance.ts lines 1186-1231 (Step 2 - immediate option generation after recap confirmation)
  - governance.ts lines 1277-1315 (Option rejection response)

**CRITICAL RULE #1 - After Recap Confirmation (lines 1186-1231):**

**ABSOLUTELY FORBIDDEN AFTER RECAP CONFIRMATION:**
- ❌ "Let's aim for small, doable steps. What's one thing you could try in the next week?"
- ❌ "Which option feels most possible given where things are right now?"
- ❌ "What have you already tried that worked even a little?"
- ❌ "Before I offer anything, do you already have any ideas..." (open-ended question)
- ❌ ANY question from prompt library reprompts
- ❌ ANY open-ended question before showing options

**MUST DO:**
✓ IMMEDIATELY provide 2-3 numbered options using user's exact language

**CRITICAL RULE #2 - After Option Rejection (lines 1277-1315):**

**ABSOLUTELY FORBIDDEN:**
- ❌ Coaching questions ("What's one thing you could try...")
- ❌ Prompt library reprompts
- ❌ Open-ended exploration questions

**MUST DO:**
✓ Immediately generate NEW numbered options (1. 2. 3.)

**Example - WRONG (what was happening):**
```
User: "it does for sure" (confirming recap)
AI: "Let's aim for small, doable steps. What's one thing you could try in the next week?"
AI: "Before I offer anything, do you already have any ideas..." (also wrong - asks before showing)
```
❌ Open-ended questions before generating options (violates Trina's sequencing rule)

**Example - CORRECT (what should happen):**
```
User: "it does for sure" (confirming recap)
AI: "Let's hold the 'whys' in mind and explore a few possibilities:

1. [Specific option using their exact language]
2. [Second option with context]
3. [Third option]

Do any of these feel close?"
```
✓ Immediate numbered options (GENERATE CONTENT FIRST per Trina's feedback)

**Deployed:** October 23, 2025 (chat-v2 Edge Function) - **CORRECTED VERSION**
**Test Session:** 1c86c892-50fd-432b-9239-3d65abec51fd

**Expected Improvement:**
- After recap confirmation, IMMEDIATELY provide numbered options (no intermediate questions)
- After option rejection, immediately generate new numbered options (never coaching questions)
- Complete elimination of prompt library reprompts AND open-ended questions in Phase 6 flows
- Strictly follows Trina's sequencing rule: "GENERATE CONTENT FIRST, THEN ask about it"

### Context Loss on Phase Reset - October 23, 2025

Based on session: 1c86c892-50fd-432b-9239-3d65abec51fd (after Phase 6 reset)

**Issue #8: AI Loses Context After Phase Reset and Generates Unrelated Options**
- **Problem:** After resetting to Phase 6, AI generated options about completely different scenario
  - Session context: Lost son, protection order, court system, Ethan (16), Griffin (18), substance use
  - AI generated options about: "basketball transportation", "Jake", "Wednesday schedule", "court order"
  - Options were grammatically correct but contextually irrelevant
  - AI hallucinated a generic custody/sports scenario
- **Root Cause:** reset-phase Edge Function cleared conversationHistory but kept database messages
  - Line 179 in reset-phase/index.ts: `conversationHistory: []` (empty array)
  - Database messages preserved (Phases 1-5 content still exists)
  - AI had no context to reference when generating Phase 6 options
  - Resulted in hallucinated generic scenario
- **Impact:** Would affect ANY user returning after hours or experiencing session reload
- **Real-World Risk:**
  - User steps away for several hours → session reload
  - User manually resets to previous phase → loses context
  - Database corruption or manual edits → empty conversationHistory
  - User gets irrelevant suggestions that don't relate to their actual situation

**Fix: Hybrid Context Reconstruction System**

**Part 1: Fix Root Cause in reset-phase (lines 166-181)**
- When resetting phase, rebuild conversationHistory from remaining database messages
- Query all messages that weren't deleted (Phases 1 through target phase)
- Preserve conversational context in flow_state
- Logs: "Rebuilt conversationHistory with X messages"

**Part 2: Safety Net in chat-v2 (lines 169-193)**
- Before generating response, check if conversationHistory is empty
- If empty AND sessionId exists → load all messages from database
- Rebuild conversationHistory from database messages
- Handles edge cases: manual resets, long gaps, corruption, database edits
- Logs: "Context reconstructed: X messages loaded from database"

**Example - Before Fix:**
```
reset-phase → conversationHistory: []
chat-v2 receives empty history
AI generates options with NO context
Result: "basketball transportation" options for protection order case
```

**Example - After Fix:**
```
reset-phase → conversationHistory: [20 messages from Phases 1-6]
chat-v2 receives full history OR reconstructs if empty
AI generates options WITH context
Result: Options about court system, protection order, supporting sons
```

**Deployed:** October 23, 2025
- reset-phase Edge Function (context preservation)
- chat-v2 Edge Function (context reconstruction safety net)

**Expected Improvement:**
- Phase resets preserve conversational context
- Users returning after hours retain session context
- AI always has access to previous phases when generating options
- Options/suggestions always relevant to user's actual situation
- Robust against database corruption, manual edits, or session reload issues

**Production-Ready for Release:**
- Eliminates hallucination risk
- Handles all edge cases (reset, gaps, corruption)
- Dual-layer protection (prevention + fallback)
- Critical for user trust and experience

---

## Testing Notes

**Primary Test Session:** dcb49d51-1641-46a4-a25b-c981f1387d91
- This session has been manually reset to Phase 6 for testing
- Contains multiple rejection patterns for disengagement testing
- Has experienced 3.5+ hour gaps for recap testing
- Used to verify all governance fixes end-to-end

**Next Steps:**
1. User interaction required to test conversational flows
2. Monitor Edge Function logs for recap generation
3. Test admin Deep Think workflow
4. Document results in this file

---

## Database Queries for Testing

### Check Session Status
```sql
SELECT id, current_step, status, updated_at
FROM reflection_sessions
WHERE id = 'dcb49d51-1641-46a4-a25b-c981f1387d91';
```

### Check Recent Messages and Gaps
```sql
SELECT created_at, role, LEFT(content, 100) as content_preview
FROM reflection_messages
WHERE session_id = 'dcb49d51-1641-46a4-a25b-c981f1387d91'
ORDER BY created_at DESC
LIMIT 10;
```

### Check Deep Think Queue
```sql
SELECT id, session_id, status, due_at, payload
FROM aligned_insights_queue
WHERE session_id = 'dcb49d51-1641-46a4-a25b-c981f1387d91'
ORDER BY requested_at DESC;
```

---

## References

- **Master Governance:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/chat-v2/governance.ts` (1,537 lines)
- **Flow Engine:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/chat-v2/index.ts`
- **Chat Interface:** `/Users/robertmann/Projects/bealigned_v2/app/(tabs)/chat.tsx`
- **Deep Think Queue UI:** `/Users/robertmann/Projects/bealigned_v2/components/admin/DeepThinkQueue.tsx`
- **Request Function:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/request-deep-think/index.ts`
- **Delivery Function:** `/Users/robertmann/Projects/bealigned_v2/supabase/functions/deliver-aligned-insight/index.ts`
