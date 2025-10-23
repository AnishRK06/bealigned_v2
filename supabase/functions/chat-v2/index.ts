/**
 * BeAligned Flow Engine (chat-v2)
 * Complete rebuild based on master architecture from assets/master/
 *
 * Key Features:
 * - Readiness-based phase progression (0-1 score)
 * - Nonlinear flow (can loop within phases)
 * - FlowState tracking (accumulated context)
 * - Prompt library with variations
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  FlowPhase,
  FlowState,
  AIReflectionRequest,
  AIReflectionResponse,
  READINESS_THRESHOLD
} from './types.ts'
import { buildSystemPrompt } from './governance.ts'
import { selectPrompt, getTransitionPrompt } from './prompt-library.ts'
import { loadAndValidateVersion } from '../shared/validation/index.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/**
 * Phase sequence for default progression
 */
const PHASE_SEQUENCE: FlowPhase[] = ['issue', 'feelings', 'why', 'coparent', 'child', 'options', 'message']

/**
 * Get next phase in sequence
 */
function getNextPhase(currentPhase: FlowPhase): FlowPhase {
  const currentIndex = PHASE_SEQUENCE.indexOf(currentPhase)
  if (currentIndex === -1 || currentIndex === PHASE_SEQUENCE.length - 1) {
    return currentPhase // Stay on last phase
  }
  return PHASE_SEQUENCE[currentIndex + 1]
}

/**
 * Get phase heading that matches the phase progress tracker
 */
function getPhaseHeading(phase: FlowPhase): string {
  const headings: Record<FlowPhase, string> = {
    'issue': '🌿 **PHASE 1:** *LET\'S NAME IT*',
    'feelings': '🌊 **PHASE 2:** *WHAT\'S BENEATH THAT?*',
    'why': '💫 **PHASE 3:** *YOUR WHY*',
    'coparent': '👥 **PHASE 4:** *STEP INTO YOUR CO-PARENT\'S SHOES*',
    'child': '👶 **PHASE 5:** *SEE THROUGH YOUR CHILD\'S EYES*',
    'options': '💡 **PHASE 6:** *EXPLORE ALIGNED OPTIONS*',
    'message': '✉️ **PHASE 7:** *CHOOSE + COMMUNICATE*'
  }
  return headings[phase] || ''
}

/**
 * Initialize FlowState for new session
 */
function initializeFlowState(): FlowState {
  return {
    readiness: 0.0,
    context: {},
    lastPrompt: '',
    lastResponse: '',
    conversationHistory: []
  }
}

/**
 * Generate a recap of the session when there's a long gap
 */
async function generateSessionRecap(
  conversationHistory: Array<{role: string, content: string}>,
  currentPhase: FlowPhase
): Promise<string> {
  console.log('🔄 Generating session recap due to time gap...')

  // Take last 15 messages for context (should cover most of the key points)
  const recentMessages = conversationHistory.slice(-15)

  const recapPrompt = `You are reviewing a co-parenting reflection session that has been paused and is now resuming.

Current Phase: ${currentPhase}

Recent conversation:
${recentMessages.map(msg => `${msg.role}: ${msg.content}`).join('\n\n')}

Please provide a concise recap (3-4 sentences) covering:
1. What situation/challenge they're reflecting on
2. Key insights discovered (their why, emotions, co-parent perspective, child's needs)
3. Where they are in the process (current phase and what's been accomplished)
4. What should happen next

Keep it brief and factual. This will help provide context for the next response.`

  try {
    const recapResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'user',
          content: recapPrompt
        }],
        temperature: 0.3,
        max_tokens: 300
      })
    })

    if (recapResponse.ok) {
      const recapData = await recapResponse.json()
      const recap = recapData.choices[0]?.message?.content || ''
      console.log('✅ Session recap generated:', recap.substring(0, 100) + '...')
      return recap
    }
  } catch (error) {
    console.error('❌ Failed to generate recap:', error)
  }

  return ''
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

    const request = await req.json() as AIReflectionRequest
    const { userInput, currentPhase, flowState, sessionId, chatVersion, model, temperature, max_tokens } = request

    // Load version config and validate parameters
    const { versionConfig, validatedParams } = await loadAndValidateVersion(
      chatVersion || 2,
      {
        model: model,
        temperature: temperature,
        max_tokens: max_tokens
      },
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    console.log('🔒 Backend validation:', {
      version: versionConfig.version,
      validatedParams
    })

    console.log(`🌊 Flow Engine v2 - Phase: ${currentPhase}, Readiness: ${flowState?.readiness || 0}`)

    // Initialize flow state if not provided
    const activeFlowState = flowState || initializeFlowState()

    // 🔄 CONTEXT RECONSTRUCTION: Rebuild conversationHistory from database if empty
    // This handles: phase resets, long gaps, session corruption, manual database edits
    if (sessionId && activeFlowState.conversationHistory.length === 0) {
      console.log('🔄 Empty conversationHistory detected - rebuilding from database...')

      const { data: allMessages } = await supabaseClient
        .from('reflection_messages')
        .select('role, content, created_at')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true })

      if (allMessages && allMessages.length > 0) {
        // Rebuild conversationHistory from database messages
        activeFlowState.conversationHistory = allMessages.map(msg => ({
          role: msg.role,
          content: msg.content
        }))

        console.log(`✅ Context reconstructed: ${allMessages.length} messages loaded from database`)
      } else {
        console.log('⚠️ No messages found in database for this session')
      }
    } else if (activeFlowState.conversationHistory.length > 0) {
      console.log(`✅ ConversationHistory already populated with ${activeFlowState.conversationHistory.length} messages`)
    }

    // 🔄 DETECT TIME GAPS AND GENERATE RECAP IF NEEDED
    let sessionRecap = ''
    if (activeFlowState.conversationHistory.length > 0 && sessionId) {
      // Get the last message timestamp from the database
      const { data: recentMessages } = await supabaseClient
        .from('reflection_messages')
        .select('created_at')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false })
        .limit(1)

      if (recentMessages && recentMessages.length > 0) {
        const lastMessageTime = new Date(recentMessages[0].created_at)
        const now = new Date()
        const hoursSinceLastMessage = (now.getTime() - lastMessageTime.getTime()) / (1000 * 60 * 60)

        console.log(`⏰ Time since last message: ${hoursSinceLastMessage.toFixed(2)} hours`)

        // If more than 1 hour has passed, generate a recap
        if (hoursSinceLastMessage > 1) {
          console.log('🔄 Long gap detected - generating session recap...')
          sessionRecap = await generateSessionRecap(
            activeFlowState.conversationHistory,
            currentPhase as FlowPhase
          )
        }
      }
    }

    // 🚨 CRITICAL PREPROCESSOR: Force Phase 7 draft when user selects option in Phase 6
    console.log(`🔍 Preprocessor check - currentPhase: "${currentPhase}", userInput: "${userInput.trim()}"`)
    const isPhase6OptionSelection = currentPhase === 'options' && /^[123]$/.test(userInput.trim())
    console.log(`🔍 isPhase6OptionSelection: ${isPhase6OptionSelection}`)

    if (isPhase6OptionSelection) {
      console.log(`🚨 PHASE 6 OPTION SELECTION DETECTED: User selected option ${userInput.trim()}`)
      console.log('🚨 FORCING advancement to Phase 7 with message draft')
    } else if (currentPhase === 'options') {
      console.log(`⚠️ Phase is 'options' but userInput "${userInput.trim()}" doesn't match /^[123]$/`)
    } else if (/^[123]$/.test(userInput.trim())) {
      console.log(`⚠️ UserInput "${userInput.trim()}" matches number pattern but currentPhase is "${currentPhase}" not "options"`)
    }

    // Build system prompt
    console.log('📋 Building system prompt from master governance...')
    let systemPrompt = buildSystemPrompt(
      currentPhase as FlowPhase,
      activeFlowState,
      userInput,
      isPhase6OptionSelection  // Pass the flag to force Phase 7 draft
    )

    // Inject session recap if generated
    if (sessionRecap) {
      console.log('📝 Injecting session recap into system prompt')
      systemPrompt = `${systemPrompt}

## 🔄 SESSION RECAP (After Time Gap)

${sessionRecap}

Use this recap to provide context-aware responses. The user is continuing from where they left off.`
    }

    console.log('🤖 Calling OpenAI with readiness-based prompting...')

    // Generate AI response using validated parameters
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: validatedParams.model,
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          ...activeFlowState.conversationHistory.map(msg => ({
            role: msg.role,
            content: msg.content
          })),
          {
            role: 'user',
            content: userInput
          }
        ],
        temperature: validatedParams.temperature,
        max_tokens: validatedParams.max_tokens,
        top_p: 0.95
      })
    })

    if (!openaiResponse.ok) {
      throw new Error(`OpenAI API error: ${openaiResponse.status}`)
    }

    const openaiData = await openaiResponse.json()
    const rawResponse = openaiData.choices[0]?.message?.content || ''

    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log('🤖 AI RESPONSE')
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
    console.log(rawResponse.substring(0, 200) + '...')

    // Parse structured JSON response
    let aiResponse: AIReflectionResponse
    try {
      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/)
      const jsonStr = jsonMatch ? jsonMatch[0] : rawResponse
      aiResponse = JSON.parse(jsonStr)

      // Validate required fields
      if (!aiResponse.summary || !aiResponse.next_prompt || aiResponse.readiness === undefined) {
        throw new Error('Missing required fields in AI response')
      }

    } catch (parseError) {
      console.error('❌ Failed to parse AI response:', parseError)
      // Fallback response
      aiResponse = {
        summary: 'Processing your response...',
        next_prompt: selectPrompt(currentPhase as FlowPhase, 'reprompt'),
        readiness: 0.5,
        suggested_next_phase: null,
        context_updates: {}
      }
    }

    console.log('📊 READINESS SCORE:', aiResponse.readiness.toFixed(2))
    console.log('🎯 SUGGESTED PHASE:', aiResponse.suggested_next_phase || 'stay in current')

    // Determine next phase based on readiness
    let nextPhase = currentPhase
    let phaseAdvanced = false

    if (aiResponse.readiness >= READINESS_THRESHOLD) {
      // User is ready to advance
      if (aiResponse.suggested_next_phase && aiResponse.suggested_next_phase !== currentPhase) {
        nextPhase = aiResponse.suggested_next_phase
        phaseAdvanced = true
        console.log(`🚀 Phase advancement: ${currentPhase} → ${nextPhase}`)
      } else {
        // AI didn't suggest next phase, use sequence
        const sequentialNext = getNextPhase(currentPhase as FlowPhase)
        if (sequentialNext !== currentPhase) {
          nextPhase = sequentialNext
          phaseAdvanced = true
          console.log(`🚀 Phase advancement (sequential): ${currentPhase} → ${nextPhase}`)
        }
      }
    } else {
      console.log(`🔄 Staying in ${currentPhase} (readiness ${aiResponse.readiness.toFixed(2)} < ${READINESS_THRESHOLD})`)
    }

    // Update flow state
    const updatedFlowState: FlowState = {
      readiness: aiResponse.readiness,
      context: {
        ...activeFlowState.context,
        ...aiResponse.context_updates
      },
      lastPrompt: aiResponse.next_prompt,
      lastResponse: userInput,
      conversationHistory: [
        ...activeFlowState.conversationHistory,
        {
          role: 'user',
          content: userInput,
          timestamp: new Date().toISOString()
        },
        {
          role: 'assistant',
          content: aiResponse.next_prompt,
          readiness: aiResponse.readiness,
          timestamp: new Date().toISOString()
        }
      ].slice(-10) // Keep last 10 exchanges
    }

    // Save to database if sessionId provided
    if (sessionId) {
      const { error: updateError } = await supabaseClient
        .from('reflection_sessions')
        .update({
          current_step: PHASE_SEQUENCE.indexOf(nextPhase as FlowPhase) + 1, // Convert to 1-7
          flow_state: updatedFlowState
        })
        .eq('id', sessionId)

      if (updateError) {
        console.error('❌ Failed to update session:', updateError)
      }
    }

    // Only prepend phase heading when advancing to a new phase
    const phaseHeading = phaseAdvanced ? getPhaseHeading(nextPhase as FlowPhase) : ''
    const contentWithHeading = phaseHeading
      ? `${phaseHeading}\n\n${aiResponse.next_prompt}`
      : aiResponse.next_prompt

    // Return response
    return new Response(
      JSON.stringify({
        content: contentWithHeading,
        summary: aiResponse.summary,
        model: 'gpt-4o',
        phase_advanced: phaseAdvanced,
        original_phase: currentPhase,
        current_phase: nextPhase,
        readiness: aiResponse.readiness,
        flow_state: updatedFlowState,
        guidance_type: 'flow_engine_v2'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('❌ Error in flow engine v2:', error)

    return new Response(
      JSON.stringify({
        error: 'Failed to generate response',
        details: error.message
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})
