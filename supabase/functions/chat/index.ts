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
import { INSTRUCTIONS, KNOWLEDGE, PROMPTS } from './instructions.ts'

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
): Promise<Array<{ role: string; content: string }>> {
  const { data: messages, error } = await supabaseClient
    .from('reflection_messages')
    .select('role, content, created_at')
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
    content: msg.content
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
 * Detect rejection patterns in user input for Deep Think triggering
 * Returns true if user appears to be rejecting options or stuck
 */
function detectRejectionPattern(userInput: string): boolean {
  const lowerInput = userInput.toLowerCase().trim()

  const rejectionPhrases = [
    "i don't know", "don't know", "idk",
    "none of these", "none of those",
    "still stuck", "not helpful",
    "don't like those", "don't like these",
    "not working", "nothing fits",
    "none work", "doesn't help",
    "tried that", "already tried",
    "won't work", "can't do that"
  ]

  // Standalone dismissive responses (2 words or less)
  if (["no", "nope", "nah"].includes(lowerInput) && lowerInput.split(' ').length <= 2) {
    return true
  }

  // Check for rejection phrases
  for (const phrase of rejectionPhrases) {
    if (lowerInput.includes(phrase)) {
      return true
    }
  }

  return false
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

    // Store user message (only if not first message)
    if (!firstMessage) {
      await supabaseClient
        .from('reflection_messages')
        .insert({
          session_id: sessionId,
          owner_id: user.id,
          role: 'user',
          content: userInput,
          metadata: {}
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

      if (!sessionError && sessionData && sessionData.current_step >= 6) {
        // Initialize rejection tracking if needed
        const rejectionTracking = sessionData.flow_state?.rejection_tracking || {
          count: 0,
          rejection_history: [],
          deep_think_offered: false,
          deep_think_response: null
        }

        // Handle response to Deep Think offer
        if (rejectionTracking.deep_think_offered && !rejectionTracking.deep_think_response) {
          const response = userInput.toLowerCase().trim()

          if (response.includes('deep think')) {
            // User accepted Deep Think - queue the request
            console.log(`🌿 User accepted Deep Think (rejection count: ${rejectionTracking.count})`)

            const { data: deepThinkData, error: deepThinkError } = await supabaseClient.functions.invoke('request-deep-think', {
              body: {
                sessionId,
                trigger: 'auto-detected',
                context: `User rejected ${rejectionTracking.count} options in Phase ${sessionData.current_step}`,
                recentMessages: conversationHistory.slice(-10)
              }
            })

            if (deepThinkError) {
              console.error('❌ Error queuing Deep Think:', deepThinkError)
              throw deepThinkError
            }

            const confirmMessage = "Thank you. I'm passing this to our team for deeper reflection. You'll hear back within 48 hours. 💙"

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

          } else {
            // User declined or ignored Deep Think - reset tracking for persistent escape hatch
            console.log(`💧 User declined/ignored Deep Think - resetting counter`)

            rejectionTracking.deep_think_offered = false
            rejectionTracking.deep_think_response = 'declined'
            rejectionTracking.count = 0  // Reset counter to allow re-offering after 2 more rejections

            await supabaseClient.from('reflection_sessions').update({
              flow_state: {
                ...sessionData.flow_state,
                rejection_tracking: rejectionTracking
              }
            }).eq('id', sessionId)

            // Continue to OpenAI normally
          }
        } else {
          // Check for new rejection
          const isRejection = detectRejectionPattern(userInput)

          if (isRejection) {
            rejectionTracking.count++
            rejectionTracking.rejection_history.push({
              message: userInput,
              timestamp: new Date().toISOString(),
              phase: sessionData.current_step
            })

            console.log(`🚫 Rejection detected (count: ${rejectionTracking.count}) - "${userInput.substring(0, 50)}..."`)

            if (rejectionTracking.count >= 2) {
              // Offer Deep Think
              rejectionTracking.deep_think_offered = true

              await supabaseClient.from('reflection_sessions').update({
                flow_state: {
                  ...sessionData.flow_state,
                  rejection_tracking: rejectionTracking
                }
              }).eq('id', sessionId)

              const offerMessage = `It sounds like this isn't quite landing — and that makes sense.

Some situations deserve more care than we can offer here.

Would you like me to enter **Deep Think Mode** and return with a deeper reflection within 48 hours?

💧 **Continue Here** (keep exploring together)
🌿 **Deep Think Mode** (get expert-reviewed insight)`

              await supabaseClient.from('reflection_messages').insert({
                session_id: sessionId,
                owner_id: user.id,
                role: 'assistant',
                content: offerMessage,
                metadata: {
                  isDeepThinkOffer: true,
                  rejection_count: rejectionTracking.count
                }
              })

              console.log(`✅ Deep Think offered after ${rejectionTracking.count} rejections`)

              return new Response(
                JSON.stringify({
                  response: offerMessage,
                  currentPhase: sessionData.current_step === 6 ? "EXPLORE ALIGNED OPTIONS" : "CHOOSE + COMMUNICATE",
                  readiness: 0.5,
                  metadata: {
                    isDeepThinkOffer: true,
                    rejection_count: rejectionTracking.count
                  }
                }),
                { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
              )
            }

            // Save incremented count (below threshold)
            await supabaseClient.from('reflection_sessions').update({
              flow_state: {
                ...sessionData.flow_state,
                rejection_tracking: rejectionTracking
              }
            }).eq('id', sessionId)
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
