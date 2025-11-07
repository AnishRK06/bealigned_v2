/**
 * OpenAI Responses API Integration (chat-v6)
 *
 * Migrates from Assistants API to new Responses API for:
 * - Better performance (3% quality improvement, 40-80% cache hits)
 * - Lower costs (~50% reduction, no thread storage)
 * - Simpler architecture (single-call responses, no polling)
 * - Stateful context via full conversation history in messages array
 *
 * Uses simple instruction files from assets/master/core:
 * - instructions.md: Core operational instructions
 * - knowledge.md: BeH2O principles & BeAligned mindset
 * - prompts.md: Phase-specific prompts
 * - guide_short.md: Detailed methodology & examples
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { INSTRUCTIONS, KNOWLEDGE, PROMPTS, GUIDE_SHORT, DEEP_THINK } from './instructions.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ChatRequest {
  sessionId: string
  userInput: string
  currentPhase: string
  flowState?: any
  chatVersion?: number
  userId?: string
}

interface ChatResponse {
  response: string
  currentPhase: string
  readiness?: number
  metadata?: any
}

interface AssistantJSONResponse {
  content: string
  currentPhase: string
  readiness: number
}

/**
 * Extract phase number from phase name by looking it up in PROMPTS
 * Dynamically finds "# **Phase N:" pattern in the prompts content
 * Example: "WHAT'S BENEATH THAT" matches "# **Phase 2: What's Beneath That**" → returns 2
 */
function getPhaseNumber(phaseName: string): number {
  const normalizedName = phaseName.trim().toUpperCase()

  // Split PROMPTS into sections and find matching phase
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

  console.log(`⚠️ Could not find phase number for "${phaseName}", defaulting to 1`)
  return 1
}

/**
 * Build system prompt from inlined instruction constants
 * These contain the BeAligned methodology that v5 Assistant uses
 */
function buildSystemPrompt(): string {
  const systemPrompt = `${INSTRUCTIONS}

---

${KNOWLEDGE}

---

${PROMPTS}

---

${GUIDE_SHORT}

---

${DEEP_THINK}

---

CRITICAL INSTRUCTIONS FOR JSON OUTPUT:
You MUST respond with valid JSON matching this exact structure:
{
  "content": "your warm, conversational response to the user",
  "currentPhase": "phase name (e.g., LET'S NAME IT, WHAT'S BENEATH THAT)",
  "readiness": 0.5
}

- content: Your response to the user
- currentPhase: Current phase name in ALL CAPS
- readiness: Number 0-1 indicating phase completion

The JSON structure will be enforced by the API schema validation.`

  console.log(`✅ Built system prompt (${systemPrompt.length} chars)`)
  return systemPrompt
}

/**
 * Get the last assistant message's openai_response_id for continuity
 * Used by Responses API for server-side state management
 */
async function getPreviousResponseId(
  supabaseClient: any,
  sessionId: string
): Promise<string | null> {
  const { data: lastAssistantMessage, error } = await supabaseClient
    .from('reflection_messages')
    .select('openai_response_id')
    .eq('session_id', sessionId)
    .eq('role', 'assistant')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  if (error || !lastAssistantMessage) {
    console.log('ℹ️ No previous response ID (first message in conversation)')
    return null
  }

  const responseId = lastAssistantMessage.openai_response_id
  console.log(`🔗 Previous response ID: ${responseId}`)
  return responseId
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

    const { sessionId, userInput, currentPhase } = await req.json() as ChatRequest

    console.log(`📩 Responses API request for session: ${sessionId}, phase: ${currentPhase}`)

    // Build system prompt from inlined instructions
    const systemPrompt = buildSystemPrompt()

    // Get previous response ID for continuity (server-side state management)
    const previousResponseId = await getPreviousResponseId(supabaseClient, sessionId)

    // Store user message
    await supabaseClient
      .from('reflection_messages')
      .insert({
        session_id: sessionId,
        owner_id: user.id,
        role: 'user',
        content: userInput,
        metadata: { phase: currentPhase }
      })

    // Build request body for Responses API
    const requestBody: any = {
      model: 'gpt-4o-2024-11-20',
      instructions: systemPrompt,  // Separate instructions field
      input: userInput,             // Simple user input
      temperature: 0.7,
      store: true,  // Enable conversation storage for continuity
      text: {
        format: {
          name: 'chat_response',
          type: 'json_schema',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              content: { type: 'string' },
              currentPhase: { type: 'string' },
              readiness: { type: 'number', minimum: 0, maximum: 1 }
            },
            required: ['content', 'currentPhase', 'readiness'],
            additionalProperties: false
          }
        }
      }
    }

    // Add previous_response_id if available (for conversation continuity)
    if (previousResponseId) {
      requestBody.previous_response_id = previousResponseId
    }

    console.log(`🚀 Calling Responses API ${previousResponseId ? `with previous_response_id: ${previousResponseId}` : '(first message)'}`)

    const response = await fetch('https://api.openai.com/v1/responses', {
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

    // Parse Responses API output structure
    let assistantMessage: string
    if (data.output_text) {
      // Use helper method if available
      assistantMessage = data.output_text
    } else {
      // Manual extraction from output array
      const messageItem = data.output?.find((item: any) => item.type === 'message')
      const textContent = messageItem?.content?.find((c: any) => c.type === 'output_text')
      assistantMessage = textContent?.text || ''
    }

    const responseId = data.id  // Format: "resp_..." instead of "chatcmpl_..."

    if (!assistantMessage) {
      throw new Error('No response from OpenAI')
    }

    console.log(`✅ Got response (${assistantMessage.length} chars), response_id: ${responseId}`)

    // Parse JSON response
    let parsedResponse: AssistantJSONResponse
    let finalContent: string
    let finalPhase: string
    let finalReadiness: number

    try {
      parsedResponse = JSON.parse(assistantMessage) as AssistantJSONResponse
      if (parsedResponse.content && parsedResponse.currentPhase !== undefined) {
        finalContent = parsedResponse.content
        finalPhase = parsedResponse.currentPhase
        finalReadiness = parsedResponse.readiness || 0.5
        console.log(`✅ Parsed JSON response: phase=${finalPhase}, readiness=${finalReadiness}`)
      } else {
        throw new Error('Invalid JSON structure')
      }
    } catch (e) {
      console.error('❌ Failed to parse JSON response:', e)
      // Fallback to plain text if JSON parsing fails
      finalContent = assistantMessage
      finalPhase = currentPhase
      finalReadiness = 0.5
    }

    // Update session current_step if phase has progressed
    const phaseNumber = getPhaseNumber(finalPhase)
    let phaseAdvanced = false
    let phaseLabel: string | null = null
    let phaseEmoji: string | null = null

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

        // Fetch phase metadata from phase_prompts table
        const { data: phaseData, error: phaseError } = await supabaseClient
          .from('phase_prompts')
          .select('phase_label, phase_emoji')
          .eq('phase_number', phaseNumber)
          .single()

        if (!phaseError && phaseData) {
          phaseLabel = phaseData.phase_label
          phaseEmoji = phaseData.phase_emoji
          console.log(`✅ Phase advanced: ${sessionData.current_step} → ${phaseNumber} (${phaseLabel})`)
        }

        // Update session current_step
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

    // Store assistant message with openai_response_id
    await supabaseClient
      .from('reflection_messages')
      .insert({
        session_id: sessionId,
        owner_id: user.id,
        role: 'assistant',
        content: finalContent,
        openai_response_id: responseId,  // Store for next turn's continuity
        metadata: {
          source: 'openai_responses_api',
          response_id: responseId,
          phase: finalPhase,
          model: 'gpt-4o',
          raw_response: assistantMessage
        }
      })

    // Return response in expected format (matching v5 format)
    const chatResponse: ChatResponse = {
      response: finalContent,
      currentPhase: finalPhase,
      readiness: finalReadiness,
      metadata: {
        source: 'openai_responses_api',
        response_id: responseId,
        phase: finalPhase,
        phaseNumber: phaseNumber,
        phase_advanced: phaseAdvanced,
        phase_changed: phaseAdvanced,
        phase_label: phaseLabel,
        phase_emoji: phaseEmoji,
        model: 'gpt-4o-2024-11-20'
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
    console.error('❌ Responses API error:', error)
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
