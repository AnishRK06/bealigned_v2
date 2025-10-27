# Phase 4 Guidance Enhancement Proposal

**Problem:** Current Phase 4 template creates canned, robotic responses that don't connect to user's actual words.

**Example:**
- User says: "hes busy and our son should be responsible for this on his own we can't do everything for him"
- AI says: "even when it feels frustrating" ← User never said they feel frustrated
- AI says: "need for balance" ← Generic, not grounded in user's words

**Root Cause:** Prescriptive template (lines 972-976) TELLS AI what to say instead of GUIDING it.

---

## **Current Template (Lines 972-976):**

```
"Thanks for your honesty — and for being willing to step into their shoes
[even when it feels frustrating / even when you're carrying so much / etc].

It sounds like they may have been feeling [emotion].
Underneath, they might've been trying to meet a need for [need/value].

Does that feel possible?"
```

**Problems:**
1. ❌ Canned phrases don't reflect user's actual words
2. ❌ "even when it feels [X]" applies generic emotional states
3. ❌ Forces structure instead of natural conversation flow
4. ❌ Doesn't honor what user ACTUALLY said about co-parent

---

## **Proposed Replacement: Conversational Guidance**

Replace prescriptive template with **principles and examples**:

```typescript
**When user responds with co-parent's perspective, VALIDATE by:**

**STEP 1: Acknowledge what THEY actually said**
- Quote or paraphrase their specific words
- Don't substitute with generic phrases

**STEP 2: Build a compassionate reading FROM their words**
- Use their language as foundation
- Add emotional/need layer CONNECTED to what they said
- Make it specific, not generic

**STEP 3: Invite gentle acknowledgment**
- End with "Does that feel possible?" or "Does that feel close?"
- Give space for them to refine

---

**EXAMPLE 1:**

User says: "hes busy and our son should be responsible for this on his own we can't do everything for him"

❌ **WRONG (Canned/Generic):**
"Thanks for your honesty — and for being willing to step into their shoes, even when it feels frustrating. It sounds like they may have been feeling overwhelmed. Underneath, they might've been trying to meet a need for balance. Does that feel possible?"

✅ **RIGHT (Connected/Specific):**
"Thank you for naming that. You're hearing him say 'we can't do everything for him' — that your son should be more responsible on his own.

It sounds like maybe he's feeling stretched thin, and underneath that, he might be hoping your son can become more independent so he doesn't have to carry every task.

Does that feel close to what he might be thinking?"

**Why RIGHT works:**
- Quotes their exact words: "we can't do everything for him"
- Connects "busy" → "stretched thin" (grounded in their input)
- Connects "should be responsible" → "hoping son becomes independent" (builds on their words)
- Specific vs. generic: "stretched thin" not "overwhelmed", "independent" not "balance"

---

**EXAMPLE 2:**

User says: "arrogance"

❌ **WRONG (Ignoring their words):**
"Thanks for your honesty — and for being willing to step into their shoes, even when it feels frustrating. It sounds like they may have been feeling overwhelmed. Underneath, they might've been trying to meet a need for self-sufficiency. Does that feel possible?"

✅ **RIGHT (Honoring their words first):**
"I hear you naming arrogance. And that's valid — you're seeing what you're seeing.

I wonder if underneath what feels like arrogance to you, there might be someone who believes he's right and doesn't want to be questioned — maybe protecting his sense of competence as a parent?

But you know him better than I do. What feels most true to you?"

**Why RIGHT works:**
- Acknowledges what they SAID: "arrogance"
- Doesn't immediately reframe it as something positive
- Offers possibility ("I wonder if") not declaration
- Gives permission to hold their truth: "you know him better than I do"

---

**EXAMPLE 3:**

User says: "She doesn't want me involved. She wants control."

❌ **WRONG (Generic need label):**
"It sounds like she may have been feeling anxious. Underneath, she might've been trying to meet a need for security."

✅ **RIGHT (Specific to their words):**
"You're naming that she wants control and doesn't want you involved.

Underneath that, I wonder if she might be feeling uncertain about sharing parenting — maybe trying to hold onto a sense of order or predictability?

Does that feel possible?"

**Why RIGHT works:**
- Paraphrases specific words: "wants control", "doesn't want you involved"
- Connects control → uncertainty about sharing → order/predictability (logical thread)
- Doesn't use generic "need for security" - uses specific "sense of order or predictability"

---

## **Key Principles for Phase 4 Validation:**

### **1. QUOTE OR PARAPHRASE THEIR ACTUAL WORDS**
Don't substitute. Use what they gave you.

### **2. BUILD EMOTIONAL/NEED LAYER FROM THEIR WORDS**
Connect the dots between what they said and underlying feelings/needs.
Don't apply generic labels.

### **3. USE TENTATIVE LANGUAGE**
"It sounds like maybe..."
"I wonder if..."
"Underneath that, there might be..."

This invites co-authoring, not declaring truth.

### **4. MAKE IT SPECIFIC, NOT GENERIC**

Generic (bad):
- "need for balance"
- "feeling overwhelmed"
- "trying to ease responsibilities"

Specific (good):
- "hoping your son can become more independent"
- "feeling stretched between work and parenting"
- "protecting his sense of competence as a parent"

### **5. WHEN USER PUSHES BACK, HONOR THEIR TRUTH FIRST**

User: "not what I said but sure"

DON'T: Repeat same template with different generic words

DO: Acknowledge pushback + ask what feels more true
"I hear you pushing back on that reading. What would you say is underneath their behavior, in your view?"

---

## **Handling Pushback:**

**When user signals resistance:**
- "not what I said"
- "that's not it"
- Names explicit negative traits: "arrogance", "laziness", "selfishness"

**YOU MUST:**

1. **Acknowledge what they actually said**
"I hear you naming [their word]."

2. **Validate their perspective as true for them**
"And that's valid — you're seeing what you're seeing."

3. **Offer compassionate reframe as POSSIBILITY, not declaration**
"I wonder if underneath [their word], there might also be [compassionate reading]?"

4. **Give permission to hold their truth**
"But you know them better than I do. What feels most true to you?"

**Example:**
User: "arrogance and don't want to be bothered"

AI: "I hear you naming arrogance and not wanting to be bothered. That's what you're seeing, and that matters.

I wonder if underneath that, there might also be someone who's overwhelmed and doesn't know how to ask for help — so it comes out as dismissiveness?

But you know him better than I do. Does any part of that feel possible, or does 'arrogance' capture it more accurately?"

---

## **What to STOP Doing:**

❌ **Using bracket options in templates:** `[even when it feels frustrating / even when you're carrying so much / etc]`
- This creates canned phrases that don't match user input

❌ **Forcing generic needs:** "need for balance", "need for security", "need for autonomy"
- These are vague and don't connect to specific situation

❌ **Ignoring user's exact words**
- If they say "arrogance", acknowledge "arrogance" first before reframing

❌ **Repeating same template when user pushes back**
- This creates the robotic loop we're seeing

---

## **What to START Doing:**

✅ **Quote or paraphrase user's actual words**
- Ground your response in what THEY said

✅ **Build specific emotional/need layers**
- Connect their words to underlying feelings logically
- Make it specific to the situation, not generic

✅ **Use invitational language**
- "I wonder if...", "Maybe...", "It sounds like..."
- Not declarations: "They were feeling...", "They need..."

✅ **When user pushes back, ask what feels true to them**
- Honor their perspective as valid
- Offer reframe as possibility, not replacement

---

## **Implementation:**

### **Location:** `supabase/functions/chat-v2/governance.ts` lines 972-1019

### **Replace:**
The prescriptive template with the guidance above

### **Keep:**
- The ABSOLUTE RULE: Only one exploratory question in Phase 4 (line 959)
- The readiness assessment patterns (lines 1021-1066)
- The breakthrough recognition guidance (lines 1068-1118)

### **Remove:**
- Lines 972-976: The rigid template
- Bracket options: `[even when it feels frustrating / etc]`

### **Add:**
- Conversational guidance principles (from this proposal)
- Examples showing RIGHT vs WRONG
- Specific handling for pushback

---

## **Expected Outcome:**

**BEFORE (Robotic):**
> User: "hes busy and our son should be responsible for this on his own we can't do everything for him"
>
> AI: "Thanks for your honesty — and for being willing to step into their shoes, even when it feels frustrating. It sounds like they may have been feeling overwhelmed. Underneath, they might've been trying to meet a need for balance. Does that feel possible?"

**AFTER (Conversational):**
> User: "hes busy and our son should be responsible for this on his own we can't do everything for him"
>
> AI: "Thank you for naming that. You're hearing him say 'we can't do everything for him' — that your son should be more responsible on his own. It sounds like maybe he's feeling stretched thin, and underneath that, he might be hoping your son can become more independent so he doesn't have to carry every task. Does that feel close to what he might be thinking?"

**Key Differences:**
- ✅ Quotes user's exact words
- ✅ No canned phrases ("even when it feels frustrating")
- ✅ Specific to situation ("stretched thin", "hoping son becomes independent")
- ✅ Builds logically from their input
- ✅ Conversational, not templated

---

## **Alignment with BeH2O Principles:**

From `CLAUDE.md`:
> "do not fall into the over-engineering trap - rely on the AI to drive the conversation... we need to 'guide' the AI not 'tell' the AI."

This proposal:
- ✅ Removes prescriptive templates (stops "telling")
- ✅ Provides principles and examples (starts "guiding")
- ✅ Allows AI conversational intelligence to emerge
- ✅ Reduces robotic, canned responses
- ✅ Honors user's actual words and experience

---

## **Questions for Approval:**

1. Should we replace the Phase 4 template with guidance-based approach?
2. Should we apply this same principle to other phases with rigid templates?
3. Do you want to review the revised governance before deployment?
4. Should we test this in chat-v2 only, or update other versions?

**My recommendation:** Start with Phase 4 in chat-v2, test, then expand to other rigid templates if successful.
