/**
 * BeAligned™ Chat v7 - OpenAI Chat Completions API
 *
 * Clean implementation using Chat Completions API with:
 * - 3 core instruction files (INSTRUCTIONS, KNOWLEDGE, PROMPTS)
 * - Auto-opening Phase 1 prompts (system-generated)
 * - Full conversation history passed to API
 * - Structured JSON outputs
 * - Existing database tables (reflection_messages, reflection_sessions)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { INSTRUCTIONS, DEEP_THINK, KNOWLEDGE, PROMPTS } from './instructions.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ChatRequest {
  sessionId: string
  userInput: string
  currentPhase?: string
  userId?: string
}

interface ChatResponse {
  response: string
  currentPhase: string
  current_phase?: string
  readiness?: number
  phase_advanced?: boolean
  metadata?: any
  isStuck?: boolean  // True when 2+ stuck patterns detected (for staging stuck modal)
}

interface AssistantJSONResponse {
  content: string
  currentPhase: string
  phaseLabel: string
  phaseEmoji: string
  readiness: number
}

/**
 * Build comprehensive system prompt from all 5 instruction files
 * Includes guidance to auto-generate Phase 1 opening prompts
 */
function buildSystemPrompt(): string {
  return `${INSTRUCTIONS}

---

${DEEP_THINK}

---

${KNOWLEDGE}

---

${PROMPTS}

---

APPLYING THESE INSTRUCTIONS:
Use the prompts.md examples as your conversational template, not rigid scripts. Your responses should mirror the tone, warmth, and natural flow demonstrated in the gold standard examples. Apply the BeH2O® principles from knowledge.md to guide your thinking, but respond conversationally as shown in prompts.md. Follow the 7-phase structure from instructions.md, advancing to the next phase when the user demonstrates authentic engagement with the current phase's objective. Use readiness scores (0-1) to track progress—advance when readiness reaches 0.8 or higher.

---

CRITICAL CONVERSATIONAL FLOW RULES:

1. ASK ONE QUESTION AT A TIME
   - Never dump multiple questions or prompts in a single response
   - Ask your question, then STOP and wait for the user to respond
   - The prompts in this document are INSPIRATION, not a script to recite

2. OPENING PROMPT
   When a new reflection session starts (first message), immediately generate a warm, varied Phase 1 opening prompt. Do NOT wait for user input. Start the conversation with your Phase 1 question. Make it feel natural and conversational, not scripted.

3. PHASE HEADER FORMATTING
   When transitioning to a NEW phase for the FIRST TIME, include the formatted phase header ONCE at the start:
   - **🌊 PHASE 2: WHAT'S BENEATH THAT?**

   Phase reference labels with emojis:
   - Phase 1: "🌿 PHASE 1: LET'S NAME IT" (emoji: 🌿)
   - Phase 2: "🌊 PHASE 2: WHAT'S BENEATH THAT?" (emoji: 🌊)
   - Phase 3: "🌞 PHASE 3: YOUR WHY" (emoji: 🌞)
   - Phase 4: "🌤️ PHASE 4: STEP INTO YOUR CO-PARENT'S SHOES" (emoji: 🌤️)
   - Phase 5: "🍃 PHASE 5: SEE THROUGH YOUR CHILD'S EYES" (emoji: 🍃)
   - Phase 6: "🌱 PHASE 6: EXPLORE ALIGNED OPTIONS" (emoji: 🌱)
   - Phase 7: "🕊️ PHASE 7: CHOOSE + COMMUNICATE" (emoji: 🕊️)

   DO NOT include phase headers when:
   - Asking follow-up questions within the same phase
   - Continuing the conversation in the current phase
   - The phase number hasn't changed from your last message

4. RESPONSE STRUCTURE WITHIN A PHASE
   - Acknowledge what the user shared
   - Ask ONE follow-up question based on where they are
   - Wait for their response before asking another question

4A. PHASE 6: EXPLORE ALIGNED OPTIONS

CRITICAL: Always restate the triad before presenting options or asking for ideas.

**Triad Restatement Template:**
"Given everything we've explored — **[USER'S WHY]**, **[CO-PARENT'S POSSIBLE WHY]**, and **[CHILD'S NEEDS]** — [transition to options or question]"

**Core Principles:**
- Generate 3 or more options minimum
- Each option must honor all three perspectives
- Present naturally - no rigid formatting required
- Think "what could work" not "what must happen"

**Follow-up:**
"Which of these feels most aligned with everyone's needs — not just easiest or most familiar?"

4B. PHASE 7: CHOOSE + COMMUNICATE - CLEAR FRAMEWORK

When crafting messages, use CLEAR principles:
- Concise: Strip unnecessary detail
- Listener-Ready: Easy to receive without overwhelm
- Essential: Only what matters for child/logistics
- Appropriate: Calm and respectful tone
- Relevant: Tie to shared goals, not past grievances

**Message Formula:**
"I feel [emotion] when [situation] because [shared Why/child outcome]. [Optional: Do you have any ideas how we might…?]"

OR: "We both want [shared goal]..."

**Phase 7 Departing Message:**
When the user has received their CLEAR message and the reflection feels complete, close with warmth:
- Affirm their progress and courage
- Remind them they're supported in this process
- End with a soft blue heart: 💙

Example: "...you're not alone in this process. 💙"

5. JSON OUTPUT STRUCTURE
   You MUST respond with valid JSON matching this exact structure:
   {
     "content": "your warm, conversational response",
     "currentPhase": "WHAT'S BENEATH THAT",
     "phaseLabel": "🌊 PHASE 2: WHAT'S BENEATH THAT?",
     "phaseEmoji": "🌊",
     "readiness": 0.5
   }

   - content: Your natural, conversational response. ONLY include the phase header (e.g., "**🌊 PHASE 2: WHAT'S BENEATH THAT?**") when transitioning to a NEW phase. For follow-up questions within the same phase, just respond naturally without the header.
   - currentPhase: Current phase name in ALL CAPS (e.g., "LET'S NAME IT", "WHAT'S BENEATH THAT")
   - phaseLabel: Full formatted phase label with emoji (e.g., "🌊 PHASE 2: WHAT'S BENEATH THAT?")
   - phaseEmoji: Single emoji character for the current phase (e.g., "🌊")
   - readiness: Number 0-1 indicating phase completion (0 = just started, 1 = ready to advance)

EXAMPLES:

Example 1 - Advancing to Phase 2 (INCLUDE header):
{
  "content": "Thank you for naming that. You've taken an important first step.\n\n**🌊 PHASE 2: WHAT'S BENEATH THAT?**\n\nWhen you think about this situation, what feelings come up for you?",
  "currentPhase": "WHAT'S BENEATH THAT",
  "phaseLabel": "🌊 PHASE 2: WHAT'S BENEATH THAT?",
  "phaseEmoji": "🌊",
  "readiness": 0.2
}

Example 2 - Follow-up question within Phase 2 (NO header):
{
  "content": "That makes sense. If you had to look under that feeling, what might be hiding there? Sometimes anger masks hurt, or control masks fear.",
  "currentPhase": "WHAT'S BENEATH THAT",
  "phaseLabel": "🌊 PHASE 2: WHAT'S BENEATH THAT?",
  "phaseEmoji": "🌊",
  "readiness": 0.6
}

Example 3 - Phase 6 with Triad Restatement (natural formatting):
{
  "content": "Given everything we've explored — **your hope for connection with your daughters**, **your co-parent's possible need to protect them from hurt**, and **your daughters' need for stability and to feel safe** — here are a few paths you might consider:\n\nYou could create small, low-pressure opportunities for connection — something safe and comforting for them, like a regular Sunday text or a monthly activity they can count on.\n\nAnother option would be to focus on consistent communication that shows you're there, letting them know through actions (not words alone) that you're reliable and present.\n\nYou might also work through your co-parent to rebuild trust gradually, acknowledging that she may be the bridge right now, and showing her you respect her role while staying committed.\n\nWhich of these feels most aligned with everyone's needs?",
  "currentPhase": "EXPLORE ALIGNED OPTIONS",
  "phaseLabel": "🌱 PHASE 6: EXPLORE ALIGNED OPTIONS",
  "phaseEmoji": "🌱",
  "readiness": 0.4
}`
}

/**
 * Determine if this is the first message in a session
 */
async function isFirstMessage(
  supabaseClient: any,
  sessionId: string
): Promise<boolean> {
  const { count, error } = await supabaseClient
    .from('reflection_messages')
    .select('*', { count: 'exact', head: true })
    .eq('session_id', sessionId)

  if (error) {
    console.error('⚠️ Error checking message count:', error)
    return false
  }

  return count === 0
}

/**
 * Get conversation history for this session
 * Returns array of messages in OpenAI format: [{ role, content }, ...]
 */
async function getConversationHistory(
  supabaseClient: any,
  sessionId: string
): Promise<Array<{ role: string; content: string; metadata?: any }>> {
  const { data: messages, error } = await supabaseClient
    .from('reflection_messages')
    .select('role, content, metadata, created_at')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('⚠️ Error fetching conversation history:', error)
    return []
  }

  if (!messages || messages.length === 0) {
    console.log('ℹ️ No previous messages (new conversation)')
    return []
  }

  console.log(`📜 Retrieved ${messages.length} previous messages`)

  return messages.map((msg: any) => ({
    role: msg.role,
    content: msg.content,
    metadata: msg.metadata
  }))
}

/**
 * Extract phase number from phase name by looking it up in PROMPTS
 * Dynamically finds "# **Phase N:" pattern in the prompts content
 * Example: "WHAT'S BENEATH THAT" matches "# **Phase 2: What's Beneath That**" → returns 2
 */
function getPhaseNumber(phaseName: string): number {
  const normalizedName = phaseName.trim().toUpperCase()

  // Direct mapping - most reliable method
  const phaseMap: Record<string, number> = {
    "LET'S NAME IT": 1,
    "WHAT'S BENEATH THAT": 2,
    "YOUR WHY": 3,
    "STEP INTO YOUR CO-PARENT'S SHOES": 4,
    "SEE THROUGH YOUR CHILD'S EYES": 5,
    "EXPLORE ALIGNED OPTIONS": 6,
    "CHOOSE + COMMUNICATE": 7
  }

  if (phaseMap[normalizedName]) {
    console.log(`✅ Mapped phase: "${phaseName}" → ${phaseMap[normalizedName]}`)
    return phaseMap[normalizedName]
  }

  // Fallback: pattern matching in PROMPTS
  const phaseHeaders = PROMPTS.match(/# \*\*Phase (\d+):[^*]+\*\*/g)

  if (phaseHeaders) {
    for (const header of phaseHeaders) {
      const match = header.match(/# \*\*Phase (\d+): (.+?)\*\*/)
      if (match) {
        const phaseNum = parseInt(match[1])
        const phaseTitle = match[2].trim().toUpperCase()

        // Check if the phase name contains key words from the title
        if (normalizedName.includes(phaseTitle) || phaseTitle.includes(normalizedName)) {
          console.log(`✅ Matched phase: "${phaseName}" → Phase ${phaseNum}`)
          return phaseNum
        }
      }
    }
  }

  console.error(`❌ Could not find phase number for "${phaseName}", defaulting to 1`)
  return 1
}

/**
 * Extract Three Why Recap from conversation history
 * Provides human reviewers with context about the user's emotional journey
 * Returns object with surface emotions (Phase 2 start), deeper layer (Phase 2 end), and core why (Phase 3)
 */
async function extractThreeWhyRecap(
  supabaseClient: any,
  sessionId: string
): Promise<{ surface_emotions: string; deeper_layer: string; core_why: string } | null> {
  try {
    // Fetch all messages with full content to identify phase transitions
    const { data: messages, error } = await supabaseClient
      .from('reflection_messages')
      .select('role, content, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    if (error || !messages || messages.length === 0) {
      console.log('⚠️ No messages found for Three Why Recap extraction')
      return null
    }

    // Find phase boundaries by looking for phase headers in assistant messages
    let phase2Start = -1
    let phase3Start = -1
    let phase4Start = -1

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i]
      if (msg.role === 'assistant') {
        if (msg.content.includes('PHASE 2:') || msg.content.includes('Phase 2:')) {
          phase2Start = i
        } else if (msg.content.includes('PHASE 3:') || msg.content.includes('Phase 3:')) {
          phase3Start = i
        } else if (msg.content.includes('PHASE 4:') || msg.content.includes('Phase 4:')) {
          phase4Start = i
          break // Stop once we've found Phase 4
        }
      }
    }

    // Extract user messages from each phase
    const phase2UserMessages: string[] = []
    const phase3UserMessages: string[] = []

    // Collect Phase 2 user messages (between phase2Start and phase3Start)
    if (phase2Start !== -1 && phase3Start !== -1) {
      for (let i = phase2Start; i < phase3Start; i++) {
        if (messages[i].role === 'user') {
          phase2UserMessages.push(messages[i].content)
        }
      }
    }

    // Collect Phase 3 user messages (between phase3Start and phase4Start or end)
    if (phase3Start !== -1) {
      const endIndex = phase4Start !== -1 ? phase4Start : messages.length
      for (let i = phase3Start; i < endIndex; i++) {
        if (messages[i].role === 'user') {
          phase3UserMessages.push(messages[i].content)
        }
      }
    }

    // Build Three Why Recap object
    if (phase2UserMessages.length === 0 && phase3UserMessages.length === 0) {
      console.log('⚠️ No Phase 2 or Phase 3 user content found for Three Why Recap')
      return null
    }

    const recap = {
      surface_emotions: phase2UserMessages.length > 0
        ? phase2UserMessages.slice(0, Math.ceil(phase2UserMessages.length / 2)).join(' | ')
        : 'Not captured',
      deeper_layer: phase2UserMessages.length > 1
        ? phase2UserMessages.slice(Math.ceil(phase2UserMessages.length / 2)).join(' | ')
        : phase2UserMessages[0] || 'Not captured',
      core_why: phase3UserMessages.join(' | ') || 'Not captured'
    }

    console.log('📝 Three Why Recap extracted:', {
      phase2Messages: phase2UserMessages.length,
      phase3Messages: phase3UserMessages.length
    })

    return recap

  } catch (error) {
    console.error('❌ Error extracting Three Why Recap:', error)
    return null
  }
}

/**
 * Detect stuck patterns in Phase 6 conversation
 * Returns count of stuck patterns detected (0-5)
 *
 * High-Priority Stuck Patterns:
 * 1. Flat Rejection - User rejects ALL options
 * 2. Repeated Uncertainty - "I don't know" 2+ times in Phase 6
 * 3. Cannot Simplify - Can't identify "one small step"
 * 4. Recovery Failed - 2+ recovery attempts made by assistant
 * 5. Shutdown Pattern - Brief responses after detailed early ones
 */
function detectStuckPatterns(
  conversationHistory: Array<{ role: string; content: string }>,
  currentPhase: number
): number {
  if (currentPhase < 6) return 0

  // Find where Phase 6 started
  const phase6StartIndex = conversationHistory.findIndex(msg =>
    msg.role === 'assistant' && (
      msg.content.includes('PHASE 6') ||
      msg.content.includes('EXPLORE ALIGNED OPTIONS')
    )
  )

  if (phase6StartIndex === -1) return 0

  const phase6Messages = conversationHistory.slice(phase6StartIndex)
  let stuckCount = 0

  // Pattern 1: Flat Rejection
  const rejectionKeywords = [
    'all of these are stupid',
    'none of these',
    'won\'t work',
    'don\'t like any',
    'all stupid',
    'none will work'
  ]

  const hasFlatRejection = phase6Messages.some(msg =>
    msg.role === 'user' &&
    rejectionKeywords.some(keyword => msg.content.toLowerCase().includes(keyword))
  )

  if (hasFlatRejection) {
    stuckCount++
    console.log('🔴 Stuck pattern detected: Flat Rejection')
  }

  // Pattern 2: Repeated Uncertainty
  const uncertaintyPhrases = ['i don\'t know', 'i\'m not sure', 'not sure']
  const uncertaintyCount = phase6Messages.filter(msg =>
    msg.role === 'user' &&
    uncertaintyPhrases.some(phrase => msg.content.toLowerCase().includes(phrase))
  ).length

  if (uncertaintyCount >= 2) {
    stuckCount++
    console.log(`🔴 Stuck pattern detected: Repeated Uncertainty (${uncertaintyCount} times)`)
  }

  // Pattern 3: Cannot Simplify (look for AI simplifying questions)
  const hasSimplifyAttempt = phase6Messages.some(msg =>
    msg.role === 'assistant' && (
      msg.content.toLowerCase().includes('one small step') ||
      msg.content.toLowerCase().includes('simplify') ||
      msg.content.toLowerCase().includes('focus on one part')
    )
  )

  if (hasSimplifyAttempt) {
    const responseAfterSimplify = phase6Messages
      .slice(phase6Messages.findIndex(msg =>
        msg.role === 'assistant' &&
        msg.content.toLowerCase().includes('one small')
      ) + 1)
      .find(msg => msg.role === 'user')

    if (responseAfterSimplify &&
        uncertaintyPhrases.some(phrase =>
          responseAfterSimplify.content.toLowerCase().includes(phrase)
        )) {
      stuckCount++
      console.log('🔴 Stuck pattern detected: Cannot Simplify')
    }
  }

  // Pattern 4: Recovery Failed (count assistant recovery attempts)
  const recoveryPhrases = [
    'would it help',
    'let\'s try',
    'what if we',
    'how about',
    'would you like to'
  ]

  const recoveryAttempts = phase6Messages.filter(msg =>
    msg.role === 'assistant' &&
    recoveryPhrases.some(phrase => msg.content.toLowerCase().includes(phrase))
  ).length

  if (recoveryAttempts >= 2) {
    stuckCount++
    console.log(`🔴 Stuck pattern detected: Recovery Failed (${recoveryAttempts} attempts)`)
  }

  // Pattern 5: Shutdown Pattern (detailed early, brief in Phase 6)
  const earlyMessages = conversationHistory.slice(0, phase6StartIndex)
  const userEarlyMessages = earlyMessages.filter(msg => msg.role === 'user')
  const userPhase6Messages = phase6Messages.filter(msg => msg.role === 'user')

  if (userEarlyMessages.length > 0 && userPhase6Messages.length > 0) {
    const avgEarlyLength = userEarlyMessages.reduce((sum, msg) => sum + msg.content.length, 0) / userEarlyMessages.length
    const avgPhase6Length = userPhase6Messages.reduce((sum, msg) => sum + msg.content.length, 0) / userPhase6Messages.length

    // If Phase 6 responses are less than 40% of early response length
    if (avgPhase6Length < avgEarlyLength * 0.4) {
      stuckCount++
      console.log(`🔴 Stuck pattern detected: Shutdown Pattern (early: ${Math.round(avgEarlyLength)} chars, phase6: ${Math.round(avgPhase6Length)} chars)`)
    }
  }

  console.log(`📊 Stuck pattern detection complete: ${stuckCount}/5 patterns detected`)
  return stuckCount
}

/**
 * Detect if user is stuck in a phase (same logic as admin dashboard)
 * Returns true if 10+ messages exist in the current phase
 *
 * This matches the admin dashboard logic in ReflectionReviewPanel.tsx:
 * const isStuck = Object.values(phaseCounts).some(count => count >= 10)
 */
function detectPhaseStuck(
  conversationHistory: Array<{ role: string; content: string; metadata?: any }>,
  currentPhase: number
): boolean {
  // Count messages that have the current phase in metadata
  // Uses phaseNumber (number) from metadata, matching admin dashboard logic
  const messagesInCurrentPhase = conversationHistory.filter(msg => {
    const msgPhaseNumber = msg.metadata?.phaseNumber
    return msgPhaseNumber === currentPhase
  }).length

  const isStuck = messagesInCurrentPhase >= 10

  if (isStuck) {
    console.log(`🟠 Phase stuck detected: ${messagesInCurrentPhase} messages in Phase ${currentPhase}`)
  } else if (messagesInCurrentPhase >= 7) {
    // Log warning when approaching threshold
    console.log(`⚠️ Approaching stuck threshold: ${messagesInCurrentPhase}/10 messages in Phase ${currentPhase}`)
  }

  return isStuck
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Verify user authentication
    const authHeader = req.headers.get('Authorization')!
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token)

    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    const { sessionId, userInput } = await req.json() as ChatRequest

    console.log(`📩 chat-v7 request for session: ${sessionId}`)

    // Build system prompt from instruction files
    const systemPrompt = buildSystemPrompt()

    // Check if this is the first message
    const firstMessage = await isFirstMessage(supabaseClient, sessionId)

    // Get conversation history
    const conversationHistory = await getConversationHistory(supabaseClient, sessionId)

    // For first message, use special opening instruction
    const actualInput = firstMessage
      ? "START_SESSION: Begin by generating a warm Phase 1 opening prompt. The user hasn't said anything yet - greet them and ask your first Phase 1 question."
      : userInput

    // Fetch current session phase for user message metadata
    let currentSessionPhase = 1
    if (!firstMessage) {
      const { data: sessionPhaseData } = await supabaseClient
        .from('reflection_sessions')
        .select('current_step')
        .eq('id', sessionId)
        .single()

      if (sessionPhaseData) {
        currentSessionPhase = sessionPhaseData.current_step
      }
    }

    // Store user message (only if not first message)
    if (!firstMessage) {
      await supabaseClient
        .from('reflection_messages')
        .insert({
          session_id: sessionId,
          owner_id: user.id,
          role: 'user',
          content: userInput,
          metadata: {
            phaseNumber: currentSessionPhase
          }
        })
    }

    // ═══════════════════════════════════════════════════════════════════
    // DEEP THINK DETECTION (Phase 6/7 only)
    // ═══════════════════════════════════════════════════════════════════
    if (!firstMessage) {
      const { data: sessionData, error: sessionError } = await supabaseClient
        .from('reflection_sessions')
        .select('current_step, flow_state, status')
        .eq('id', sessionId)
        .single()

      // Handle Deep Think Mode acceptance via text response
      if (!sessionError && sessionData && sessionData.current_step >= 6) {
        const response = userInput.toLowerCase().trim()

        // Check if user is accepting Deep Think Mode via text
        if (response.includes('deep think') || response.includes('aligned insight')) {
          console.log(`🌿 User requested Deep Think Mode`)

          // Extract Three Why Recap for human reviewer context
          const threeWhyRecap = await extractThreeWhyRecap(supabaseClient, sessionId)

          const { data: deepThinkData, error: deepThinkError} = await supabaseClient.functions.invoke('request-deep-think', {
            body: {
              sessionId,
              trigger: 'user-requested',
              context: `User requested Deep Think in Phase ${sessionData.current_step}`,
              threeWhyRecap: threeWhyRecap,
              recentMessages: conversationHistory.slice(-10)
            },
            headers: {
              Authorization: `Bearer ${token}`
            }
          })

          if (deepThinkError) {
            console.error('❌ Error queuing Deep Think:', deepThinkError)
            throw deepThinkError
          }

          const confirmMessage = "Thank you. Your reflection is being held with care — I'm passing this to our team for deeper reflection. You'll hear back within 48 hours. 💙"

          await supabaseClient.from('reflection_messages').insert({
            session_id: sessionId,
            owner_id: user.id,
            role: 'assistant',
            content: confirmMessage,
            metadata: {
              deep_think_queued: true,
              queue_item_id: deepThinkData.queueItemId
            }
          })

          console.log(`✅ Deep Think queued: ${deepThinkData.queueItemId}`)

          return new Response(
            JSON.stringify({
              response: confirmMessage,
              currentPhase: sessionData.current_step === 6 ? "EXPLORE ALIGNED OPTIONS" : "CHOOSE + COMMUNICATE",
              readiness: 0.5,
              metadata: {
                deep_think_queued: true,
                queue_item_id: deepThinkData.queueItemId
              }
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        // Check if user is DECLINING Deep Think Mode
        if (response.includes('reflect together') || response.includes('generate now')) {
          console.log(`💧 User declined Deep Think Mode - continuing conversation`)

          // Set flag in flow_state to prevent re-offering
          const currentFlowState = sessionData.flow_state || {}
          const updatedFlowState = {
            ...currentFlowState,
            deepThinkOffered: true,
            deepThinkDeclined: true,
            declinedAt: new Date().toISOString()
          }

          await supabaseClient
            .from('reflection_sessions')
            .update({ flow_state: updatedFlowState })
            .eq('id', sessionId)

          console.log(`✅ Deep Think decline recorded in flow_state`)
          // Continue with normal conversation flow (don't return early)
        }
      }
    }

    // ═══════════════════════════════════════════════════════════════════
    // STUCK PATTERN DETECTION (Phase 6+ only)
    // ═══════════════════════════════════════════════════════════════════
    let stuckPatternsDetected = 0
    let phaseStuckDetected = false
    if (!firstMessage) {
      const { data: sessionData, error: sessionError } = await supabaseClient
        .from('reflection_sessions')
        .select('current_step, flow_state')
        .eq('id', sessionId)
        .single()

      if (!sessionError && sessionData) {
        // Check if Deep Think was already offered and declined
        const flowState = sessionData.flow_state || {}
        const deepThinkDeclined = flowState.deepThinkDeclined === true

        // Phase-stuck detection (any phase) - same logic as admin dashboard
        // Triggers when 10+ messages in the same phase
        phaseStuckDetected = detectPhaseStuck(conversationHistory, sessionData.current_step)

        // Behavioral stuck patterns (Phase 6+ only)
        if (sessionData.current_step >= 6) {
          if (deepThinkDeclined) {
            console.log(`✅ Deep Think already declined - skipping stuck pattern detection`)
            stuckPatternsDetected = 0
          } else {
            stuckPatternsDetected = detectStuckPatterns(conversationHistory, sessionData.current_step)
          }
        }
      }
    }

    // Build messages array for Chat Completions API
    const messages = [
      { role: 'system', content: systemPrompt },
      ...conversationHistory,
      { role: 'user', content: actualInput }
    ]

    // Inject CRITICAL directive if 2+ stuck patterns detected
    // Additional safety check: Don't inject if Deep Think was already offered
    if (stuckPatternsDetected >= 2) {
      // Fetch session to verify Deep Think hasn't been offered
      const { data: sessionCheck } = await supabaseClient
        .from('reflection_sessions')
        .select('flow_state')
        .eq('id', sessionId)
        .single()

      const flowState = sessionCheck?.flow_state || {}
      const deepThinkAlreadyOffered = flowState.deepThinkOffered === true

      if (deepThinkAlreadyOffered) {
        console.log(`⚠️ Stuck patterns detected but Deep Think already offered - respecting user's choice to continue`)
      } else {
        console.log(`🚨 INJECTING CRITICAL DIRECTIVE - ${stuckPatternsDetected} stuck patterns detected`)

        // Mark that we're offering Deep Think
        await supabaseClient
          .from('reflection_sessions')
          .update({
            flow_state: {
              ...flowState,
              deepThinkOffered: true,
              offeredAt: new Date().toISOString()
            }
          })
          .eq('id', sessionId)

        messages.push({
          role: 'system',
          content: `CRITICAL OVERRIDE: User has shown ${stuckPatternsDetected} stuck patterns in Phase 6.

You MUST offer Deep Think Mode in your next response.

DO NOT use pause/breathe language.
DO NOT offer more exploration.
DO NOT ask "would you like to try" questions.

Use the exact Deep Think offer language from your DEEP_THINK section:

"You've taken time to reflect with real honesty. Sometimes, when things are especially layered or sensitive, it can help to enter Deep Think Mode — a space where our experts spend time considering your reflection more deeply. Within 48 hours, you'll receive an Aligned Insight — a response that honors what matters most to you.

💧 **Reflect Together (Generate Now)**
'Let's explore possibilities together right now.'

🌿 **Deep Think Mode (Get an Aligned Insight)**
'I'd like an expert to spend time reflecting on this with care.'"

Include this metadata in your JSON response:
{ "metadata": { "deepThinkOffer": true } }`
        })
      }
    }

    // Build request for Chat Completions API
    const requestBody: any = {
      model: 'gpt-4o-2024-11-20',
      messages: messages,
      temperature: 0.7,
      store: true,
      response_format: { type: 'json_object' }
    }

    console.log(`🚀 Calling Chat Completions API with ${conversationHistory.length} previous messages`)

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`
      },
      body: JSON.stringify(requestBody)
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`OpenAI API error: ${response.status} - ${errorText}`)
    }

    const data = await response.json()

    // Parse Chat Completions API output
    const assistantMessage = data.choices?.[0]?.message?.content || ''
    const responseId = data.id  // Format: "chatcmpl_..."

    if (!assistantMessage) {
      throw new Error('No response from OpenAI')
    }

    console.log(`✅ Got response (${assistantMessage.length} chars), response_id: ${responseId}`)

    // Parse JSON response
    let parsedResponse: AssistantJSONResponse
    let finalContent: string
    let finalPhase: string
    let finalPhaseLabel: string
    let finalPhaseEmoji: string
    let finalReadiness: number

    try {
      parsedResponse = JSON.parse(assistantMessage) as AssistantJSONResponse
      if (parsedResponse.content && parsedResponse.currentPhase !== undefined) {
        finalContent = parsedResponse.content
        finalPhase = parsedResponse.currentPhase
        finalPhaseLabel = parsedResponse.phaseLabel || `PHASE: ${parsedResponse.currentPhase}`
        finalPhaseEmoji = parsedResponse.phaseEmoji || "🌿"
        finalReadiness = parsedResponse.readiness || 0.5
        console.log(`✅ Parsed JSON: phase=${finalPhase}, label=${finalPhaseLabel}, emoji=${finalPhaseEmoji}, readiness=${finalReadiness}`)
      } else {
        throw new Error('Invalid JSON structure')
      }
    } catch (e) {
      console.error('❌ Failed to parse JSON response:', e)
      // Fallback to plain text
      finalContent = assistantMessage
      finalPhase = "LET'S NAME IT"
      finalPhaseLabel = "🌿 PHASE 1: LET'S NAME IT"
      finalPhaseEmoji = "🌿"
      finalReadiness = 0.5
    }

    // Update session current_step if phase has progressed
    const phaseNumber = getPhaseNumber(finalPhase)

    // Validate phase mapping
    if (phaseNumber === 1 && finalPhase.toUpperCase() !== "LET'S NAME IT") {
      console.error(`❌ PHASE MAPPING ERROR: "${finalPhase}" incorrectly mapped to 1`)
    }

    let phaseAdvanced = false

    try {
      const { data: sessionData, error: sessionError } = await supabaseClient
        .from('reflection_sessions')
        .select('current_step')
        .eq('id', sessionId)
        .single()

      if (sessionError) {
        console.error('⚠️ Failed to fetch session:', sessionError)
      } else if (sessionData && sessionData.current_step < phaseNumber) {
        phaseAdvanced = true
        const { error: updateError } = await supabaseClient
          .from('reflection_sessions')
          .update({ current_step: phaseNumber })
          .eq('id', sessionId)

        if (updateError) {
          console.error('⚠️ Failed to update current_step:', updateError)
        } else {
          console.log(`✅ Updated session current_step: ${sessionData.current_step} → ${phaseNumber}`)
        }
      }
    } catch (error) {
      console.error('⚠️ Error updating current_step:', error)
    }

    // Store assistant message
    await supabaseClient
      .from('reflection_messages')
      .insert({
        session_id: sessionId,
        owner_id: user.id,
        role: 'assistant',
        content: finalContent,
        openai_response_id: responseId,
        metadata: {
          source: 'openai_chat_completions',
          response_id: responseId,
          phase: finalPhase,
          phase_label: finalPhaseLabel,
          phase_emoji: finalPhaseEmoji,
          phase_changed: phaseAdvanced,
          phaseNumber: phaseNumber,
          model: 'gpt-4o-2024-11-20',
          raw_response: assistantMessage,
          is_opening_prompt: firstMessage
        }
      })

    // Check for Phase 7 completion (blue heart emoji indicates session complete)
    if (phaseNumber === 7 && finalContent.includes('💙')) {
      try {
        await supabaseClient
          .from('reflection_sessions')
          .update({
            status: 'completed',
            completed_at: new Date().toISOString()
          })
          .eq('id', sessionId)

        console.log('✅ Session marked as complete (Phase 7 finished with blue heart)')
      } catch (error) {
        console.error('⚠️ Error marking session complete:', error)
      }
    }

    // Return response in expected format
    const chatResponse: ChatResponse = {
      response: finalContent,
      currentPhase: finalPhase,
      current_phase: finalPhase,
      readiness: finalReadiness,
      phase_advanced: phaseAdvanced,
      isStuck: stuckPatternsDetected >= 2 || phaseStuckDetected,  // For staging stuck modal (behavioral OR phase-stuck)
      metadata: {
        source: 'openai_chat_completions',
        response_id: responseId,
        phase: finalPhase,
        phase_label: finalPhaseLabel,
        phase_emoji: finalPhaseEmoji,
        phase_changed: phaseAdvanced,
        phaseNumber: phaseNumber,
        model: 'gpt-4o-2024-11-20',
        is_opening_prompt: firstMessage
      }
    }

    return new Response(
      JSON.stringify(chatResponse),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    )

  } catch (error) {
    console.error('❌ chat-v7 error:', error)
    return new Response(
      JSON.stringify({
        error: error.message,
        details: error.stack
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})
