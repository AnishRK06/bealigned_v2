# Proposal: Hybrid AI + Database Governance Model

## Current Problem

**The system has TWO governance sources that are not working together:**

1. **`phase_prompts` table** - Precise phase objectives, prompts, validation keywords, transition rules
2. **`v3_vector.flows` snippets** - BeH2O-tone content fragments (acks, prompts, bridges)

**Current behavior:**
- Data-driven path: Uses ONLY `v3_vector.flows` snippets → loses precise phase governance
- AI fallback path: Uses ONLY OpenAI + system prompt → loses BeH2O tone patterns

**Result:** Repetitive prompts, no depth progression, unclear advancement criteria

---

## Proposed Solution: Hybrid Model

### Architecture: AI as Composer, Database as Influence + Governance

```
┌─────────────────────────────────────────────────────────────┐
│                    RESPONSE GENERATION                       │
│                                                              │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────┐  │
│  │ phase_prompts│──────▶│   OpenAI     │◀─────│v3_vector.│  │
│  │              │       │   (GPT-4o)   │      │  flows   │  │
│  │ Governance   │       │              │      │          │  │
│  │ - Objectives │       │ Generates    │      │ Influence│  │
│  │ - Prompts    │       │ contextual   │      │ - Tone   │  │
│  │ - Keywords   │       │ response     │      │ - Examples│ │
│  │ - Thresholds │       │              │      │ - Patterns│ │
│  └──────────────┘       └──────────────┘      └──────────┘  │
│        │                        │                    │       │
│        │                        ▼                    │       │
│        │              ┌──────────────────┐           │       │
│        └──────────────▶│ Readiness Scorer │◀──────────┘       │
│                       │  (Rule-based)    │                   │
│                       └──────────────────┘                   │
│                                 │                            │
│                                 ▼                            │
│                       ┌──────────────────┐                   │
│                       │ Phase Advancement│                   │
│                       │   Decision       │                   │
│                       └──────────────────┘                   │
└─────────────────────────────────────────────────────────────┘
```

---

## Layer 1: System Prompt Composition (Governance + Influence)

### Current System Prompt (from `systemPrompt.ts`)
The system prompt is currently hardcoded BeH2O principles. We need to **inject phase-specific governance**.

### NEW: Dynamic System Prompt Builder

```typescript
function composeSystemPrompt(
  phaseConfig: PhaseCfg,          // From phase_prompts table
  retrievedFlows: FlowSnippet[],   // From v3_vector.flows
  context: ConversationContext
): string {
  return `
# BeH2O® Reflection Engine

You are a warm, grounded reflection partner helping a co-parent navigate conflict.

## Current Phase: ${phaseConfig.phase_label}

### Phase Objective
${phaseConfig.reflection_goal}

### Expected User Intent
${phaseConfig.expected_intent}

### Response Approach
${phaseConfig.response_guidance}

### Primary Prompt (if user needs invitation)
${phaseConfig.primary_prompt}

### Follow-up Prompts (if user needs deepening)
${phaseConfig.followup_prompts.join('\n')}

## BeH2O Tone Examples (from approved flows)
${retrievedFlows.slice(0, 5).map(f => `- ${f.content}`).join('\n')}

## Depth Progression
${context.turnCountInPhase === 0 ? 'This is the opening turn - invite gently.' : ''}
${context.turnCountInPhase >= 1 ? 'User has engaged - deepen with follow-up questions.' : ''}
${context.turnCountInPhase >= 3 ? 'User has shared substantively - explore implications or prepare for transition.' : ''}

## Validation Criteria
To advance to next phase, look for user expressing:
${phaseConfig.validation_keywords.map(kw => `- "${kw}"`).join('\n')}

## Critical Rules
1. **Generate conversational responses** - Do not copy-paste snippets verbatim
2. **Be influenced by the tone examples** - Match warmth, brevity, groundedness
3. **Follow phase objective precisely** - Stay focused on current phase goal
4. **Track depth** - Use primary prompt for opening, follow-ups for deepening
5. **Return JSON** with readiness score (0-1) based on validation criteria

## Response Format
{
  "content": "Your warm, contextual response here",
  "readiness": 0.0-1.0,
  "signals": {
    "validation_keywords_detected": ["keyword1", "keyword2"],
    "depth_level": "opening|shallow|deep",
    "user_engagement": "minimal|moderate|substantive"
  }
}
`;
}
```

---

## Layer 2: Depth Progression Tracking

### Add `depth_score` to conversation state

Track progression within each phase using a **numeric depth score (0-1)**:

- **0.0-0.3** = Opening (user just entered phase, needs primary prompt)
- **0.3-0.6** = Shallow (user responded, needs follow-up deepening)
- **0.6-0.9** = Deep (user explored substantively, check readiness)
- **0.9-1.0** = Ready (validation criteria met, can advance)

### Depth Scoring Algorithm

```typescript
function calculateDepthScore(
  userInput: string,
  conversationHistory: any[],
  phaseConfig: PhaseCfg,
  currentPhase: string
): number {
  let depth = 0.0;

  // Turn count boost (shallow progression)
  const turnCountInPhase = conversationHistory.filter(
    m => m.role === 'user' && m.phase === currentPhase
  ).length;

  depth += Math.min(0.3, turnCountInPhase * 0.1);  // Cap at 0.3 for turns alone

  // Message length signal (engagement)
  const messageLength = userInput.trim().length;
  if (messageLength > 30) depth += 0.1;
  if (messageLength > 100) depth += 0.1;
  if (messageLength > 200) depth += 0.1;

  // Validation keywords detected (phase-specific depth)
  const validationKeywords = phaseConfig.validation_keywords || [];
  const lowerInput = userInput.toLowerCase();

  let keywordMatches = 0;
  for (const keyword of validationKeywords) {
    if (lowerInput.includes(keyword.toLowerCase())) {
      keywordMatches++;
    }
  }

  // Each keyword match adds 0.2 (max 0.4 for 2+ keywords)
  depth += Math.min(0.4, keywordMatches * 0.2);

  // Emotional language signal (meaningful reflection)
  const emotionalWords = [
    'feel', 'feeling', 'hurt', 'scared', 'angry', 'worried',
    'hope', 'want', 'need', 'care about', 'important'
  ];

  let emotionCount = 0;
  for (const word of emotionalWords) {
    if (lowerInput.includes(word)) {
      emotionCount++;
    }
  }

  depth += Math.min(0.2, emotionCount * 0.05);

  return Math.min(1.0, depth);  // Cap at 1.0
}
```

---

## Layer 3: Prompt Selection Strategy (Phase-Aware)

Instead of random snippet selection, use **phase-aware prompt routing**:

```typescript
function selectPromptStrategy(
  depthScore: number,
  phaseConfig: PhaseCfg,
  retrievedFlows: FlowSnippet[]
): {
  usePhasePrompt: boolean;
  promptSource: 'primary' | 'followup' | 'ai_generated';
  influenceSnippets: FlowSnippet[];
} {
  // Opening depth (0-0.3): Use primary prompt from phase_prompts
  if (depthScore < 0.3) {
    return {
      usePhasePrompt: true,
      promptSource: 'primary',
      influenceSnippets: retrievedFlows.filter(f =>
        f.tags?.includes('opening') || f.tags?.includes('invite')
      ).slice(0, 3)
    };
  }

  // Shallow depth (0.3-0.6): Use follow-up prompts from phase_prompts
  if (depthScore < 0.6) {
    return {
      usePhasePrompt: true,
      promptSource: 'followup',
      influenceSnippets: retrievedFlows.filter(f =>
        f.tags?.includes('deepening') || f.tags?.includes('follow_up')
      ).slice(0, 3)
    };
  }

  // Deep depth (0.6+): Let AI generate contextual response influenced by snippets
  return {
    usePhasePrompt: false,
    promptSource: 'ai_generated',
    influenceSnippets: retrievedFlows.filter(f =>
      f.tags?.includes('exploration') || f.tags?.includes('depth')
    ).slice(0, 5)
  };
}
```

---

## Layer 4: Readiness Calculation (Validation Keywords + Depth)

**Replace simple readiness calculation with validation-based scoring:**

```typescript
function calculateReadiness(
  userInput: string,
  depthScore: number,
  phaseConfig: PhaseCfg,
  aiSignals: any
): number {
  let readiness = depthScore;  // Start with depth score (0-1)

  // Boost for validation keywords (phase-specific criteria)
  const validationKeywords = phaseConfig.validation_keywords || [];
  const keywordsDetected = aiSignals.validation_keywords_detected || [];

  if (keywordsDetected.length >= 2) {
    readiness += 0.3;  // Strong signal of phase completion
  } else if (keywordsDetected.length === 1) {
    readiness += 0.15;
  }

  // Phase-specific boosts
  if (phaseConfig.phase_number === 1) {
    // Phase 1: Issue named if user describes situation
    if (userInput.length > 50 && keywordsDetected.length > 0) {
      readiness += 0.2;
    }
  }

  if (phaseConfig.phase_number === 2) {
    // Phase 2: Feelings named if emotion words present
    if (aiSignals.depth_level === 'deep') {
      readiness += 0.2;
    }
  }

  if (phaseConfig.phase_number === 3) {
    // Phase 3: Why clarified if purpose/value statement
    if (keywordsDetected.includes('I want') || keywordsDetected.includes('I care about')) {
      readiness += 0.25;
    }
  }

  // Cap at 1.0
  return Math.min(1.0, readiness);
}
```

---

## Layer 5: Response Generation Flow

### NEW: Blended AI + DB Response Generation

```typescript
async function generateResponse(
  userInput: string,
  phaseConfig: PhaseCfg,
  flowState: any,
  retrievedFlows: FlowSnippet[]
): Promise<Response> {
  // 1. Calculate depth score
  const depthScore = calculateDepthScore(
    userInput,
    flowState.conversationHistory,
    phaseConfig,
    flowState.phase
  );

  // 2. Select prompt strategy
  const strategy = selectPromptStrategy(depthScore, phaseConfig, retrievedFlows);

  // 3. Compose system prompt with phase governance + snippet influence
  const systemPrompt = composeSystemPrompt(phaseConfig, strategy.influenceSnippets, {
    turnCountInPhase: flowState.conversationHistory.filter(
      m => m.role === 'user' && m.phase === flowState.phase
    ).length,
    depthScore,
    promptStrategy: strategy
  });

  // 4. Call OpenAI with enhanced system prompt
  const aiResponse = await callOpenAI(systemPrompt, flowState.conversationHistory, userInput);

  // 5. Calculate readiness using validation keywords + depth
  const readiness = calculateReadiness(
    userInput,
    depthScore,
    phaseConfig,
    aiResponse.signals
  );

  // 6. Determine if phase should advance
  const shouldAdvance = readiness >= phaseConfig.min_readiness_to_advance;

  return {
    content: aiResponse.content,
    readiness,
    depth_score: depthScore,
    phase_advanced: shouldAdvance,
    signals: {
      ...aiResponse.signals,
      depth_score: depthScore,
      prompt_source: strategy.promptSource,
      snippets_influenced: strategy.influenceSnippets.length
    }
  };
}
```

---

## Layer 6: Example Flow (Phase 1 → Phase 2)

### Turn 1: Opening (depth = 0.1)
```
Strategy: Use primary_prompt from phase_prompts
Influence: 3 opening snippets from v3_vector.flows

System Prompt:
  Phase Objective: Help the user name one issue that's been on their mind.
  Primary Prompt: What's been on your mind lately that we should start with?
  Tone Examples:
    - You showed up—that matters.
    - What's asking for your attention today?
    - Where should we start?

AI Response: "You showed up—that matters. What's been on your mind lately?"
Depth: 0.1 | Readiness: 0.1 | Advance: No
```

### Turn 2: User responds (depth = 0.4)
```
User: I feel like I should have full custody of my kid. My coparent doesn't even do anything.

Strategy: Use followup_prompt from phase_prompts
Influence: 3 deepening snippets from v3_vector.flows

System Prompt:
  Phase Objective: Help the user name one issue that's been on their mind.
  Follow-up Prompts:
    - Can you describe the situation in a sentence or two?
    - What's something that's been sticking with you lately?
  Tone Examples:
    - What's sticking with you about this?
    - Say more about that.
    - What else is there?
  Validation Criteria:
    - "struggling", "situation", "issue", "what's been on my mind"

AI Response: "You've named something important. What's sticking with you most about this?"
Depth: 0.4 | Readiness: 0.5 | Advance: No
Keywords Detected: ["situation"]
```

### Turn 3: User deepens (depth = 0.7)
```
User: It's just frustrating. They let their new spouse do everything. I worry my kid thinks I don't care.

Strategy: AI-generated (deep exploration)
Influence: 5 depth/exploration snippets

System Prompt:
  Phase Objective: Help the user name one issue that's been on their mind.
  User has engaged substantively - explore implications or prepare for transition.
  Tone Examples:
    - You just named something real.
    - That's honest. And hard.
    - What's beneath that?
  Validation Criteria:
    - "struggling", "situation", "issue", "what's been on my mind"

AI Response: "You just named something real—that worry about how your child sees you. That's what matters. When you think about that worry, what feelings come up?"
[BRIDGE TO PHASE 2]
Depth: 0.7 | Readiness: 0.85 | Advance: YES
Keywords Detected: ["situation", "issue", "what's been on my mind"]
```

---

## Implementation Checklist

### Code Changes

1. ✅ **Update `composeSystemPrompt()` in `shared/governance/systemPrompt.ts`**
   - Inject `phaseConfig` (from phase_prompts)
   - Include `retrievedFlows` as tone examples
   - Add depth progression context
   - Include validation criteria

2. ✅ **Add `calculateDepthScore()` to `shared/flow/context.ts`**
   - Turn count boost
   - Message length signal
   - Validation keyword detection
   - Emotional language detection

3. ✅ **Add `selectPromptStrategy()` to `shared/flow/composer.ts`**
   - Route based on depth score
   - Return prompt source (primary/followup/ai)
   - Filter influence snippets by tags

4. ✅ **Update `calculateReadiness()` in `chat-v3/index.ts`**
   - Use validation keywords from phase_prompts
   - Boost based on AI signals
   - Phase-specific criteria

5. ✅ **Update main response generation in `chat-v3/index.ts`**
   - Calculate depth score before AI call
   - Select prompt strategy
   - Compose enhanced system prompt
   - Pass depth_score to response

### Database Changes

1. ✅ **Ensure `phase_prompts.ai_guidance` is populated**
   - Currently NULL - needs phase-specific AI instructions
   - Example: "Guide user to name issue without offering solutions"

2. ✅ **Add depth-aware tags to `v3_vector.flows`**
   - `opening` (depth 0-0.3)
   - `deepening` / `follow_up` (depth 0.3-0.6)
   - `exploration` / `depth` (depth 0.6+)

3. ✅ **Add 4-5 more deepening prompts** (per earlier proposal)

---

## Expected Behavior After Implementation

### ✅ Precise Phase Governance
- Each phase follows its defined objective from `phase_prompts`
- Primary prompts used for opening turns
- Follow-up prompts used for deepening
- Advancement based on validation keywords + depth

### ✅ Natural Conversational Flow
- AI generates contextual responses (not templated)
- Influenced by BeH2O tone from v3_vector.flows
- Varies responses (no repetition)
- Adapts to user's language and engagement level

### ✅ Depth Progression
- Numeric scoring tracks shallow → deep progression
- Opening prompts at depth 0-0.3
- Deepening prompts at depth 0.3-0.6
- Exploration/transition at depth 0.6+

### ✅ Clear Advancement Criteria
- Readiness based on validation keywords + depth score
- No advancement until phase objective met
- Max reprompts enforced (from `phase_prompts.max_reprompts`)

---

## Summary: Why This Works

**1. Honors precise phase governance** (from `phase_prompts`)
**2. Maintains conversational intelligence** (AI-generated, not templated)
**3. Influenced by BeH2O tone** (from `v3_vector.flows` snippets)
**4. Tracks depth progression** (numeric scoring within phases)
**5. Clear advancement criteria** (validation keywords + thresholds)
**6. Follows CLAUDE.md principle:** "Guide the AI, don't tell the AI"

---

**Ready to implement?** This is a comprehensive architectural shift from "data-driven snippet composition" to "AI-generated responses influenced by DB governance + tone examples."
