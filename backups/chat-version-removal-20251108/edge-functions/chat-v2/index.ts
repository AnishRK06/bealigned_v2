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
import { validatePhase7Prerequisites } from './phase7-validator.ts'
import { generateForcedPhase7Action, isInPhase7 } from './phase7-forced-actions.ts'
import { validatePhase6Prerequisites, detectForbiddenPhrases, detectCoauthoringRepetition, logPhase6Violation } from './phase6-validator.ts'
import { generateForcedPhase6Action, isInPhase6Options } from './phase6-forced-actions.ts'
import { validatePhase5Prerequisites, detectForbiddenPhase5Reprompts, logPhase5Violation, detectPhase5Acknowledgment } from './phase5-validator.ts'
import { generateForcedPhase5Action, isInPhase5 } from './phase5-forced-actions.ts'
import { validatePhase4Prerequisites, detectForbiddenPhase4Reprompts, logPhase4Violation, detectPhase4Acknowledgment } from './phase4-validator.ts'
import { generateForcedPhase4Action, isInPhase4 } from './phase4-forced-actions.ts'
import { validatePhase3Prerequisites } from './phase3-validator.ts'
import { executeForcedAction as executePhase3ForcedAction } from './phase3-forced-actions.ts'
import { validatePhase2Prerequisites } from './phase2-validator.ts'
import { executeForcedAction as executePhase2ForcedAction } from './phase2-forced-actions.ts'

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
    context: {
      // Phase 4 milestones for 2-turn validation flow
      phase4_entry_question_asked: false,
      phase4_user_provided_perspective: false,
      phase4_validation_given: false,
      coparent_perspective_captured: null,
      // Phase 5 milestones for 2-turn validation flow
      entry_question_asked: false,
      user_first_response_given: false,
      validation_given: false,
      child_perspective_captured: null,
      // Phase 6 milestones for checkpoint tracking
      three_why_recap_shown: false,
      three_why_recap_confirmed: false,
      user_ideas_requested: false,
      user_shared_ideas: null,
      options_presented: false
    },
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

    // 🔄 PHASE 7 CONTEXT BOOST: Load recent + key messages from database
    // Phase 7 needs complete narrative but loading ALL messages can overwhelm the AI
    // Strategy: Load last 10 messages to avoid token limit issues with verbose Phase 7 governance
    if (sessionId && currentPhase === 'message') {
      console.log('🔄 Phase 7 detected - loading recent conversationHistory from database for message drafting context...')

      const { data: allMessages } = await supabaseClient
        .from('reflection_messages')
        .select('role, content, created_at')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true })

      if (allMessages && allMessages.length > 0) {
        // Take last 10 messages (Phases 5-7 context) - reduced from 15 to prevent JSON parsing failures
        const recentMessages = allMessages.slice(-10)

        activeFlowState.conversationHistory = recentMessages.map(msg => ({
          role: msg.role,
          content: msg.content
        }))

        console.log(`✅ Phase 7 context boost: ${recentMessages.length} recent messages loaded (from total ${allMessages.length}) - limited to 10 to prevent token overflow`)
      } else {
        console.log('⚠️ No messages found in database for Phase 7 context')
      }
    }

    // 🚨 CRITICAL PREPROCESSOR: Force Phase 7 draft when user selects option in Phase 6
    // Match: "1", "2", "3", "option 1", "1 sounds great", "I like 2", etc.
    console.log(`🔍 Preprocessor check - currentPhase: "${currentPhase}", userInput: "${userInput.trim()}"`)
    const isPhase6OptionSelection = currentPhase === 'options' && (
      /^[123]$/.test(userInput.trim()) ||  // Exact: "1", "2", "3"
      /^option [123]/i.test(userInput.trim()) ||  // "option 1", "Option 2"
      /^[123] (sounds?|is|looks?|feels?) (great|good|perfect|right|close)/i.test(userInput.trim()) ||  // "3 sounds great", "1 is good"
      /(first|second|third) (one|option)/i.test(userInput.trim()) ||  // "first one", "second option"
      /^(yes|yeah|yep|sure|ok|okay|that one|this one)/i.test(userInput.trim())  // "yes", "that one"
    )
    console.log(`🔍 isPhase6OptionSelection: ${isPhase6OptionSelection}`)

    // 🚨 CRITICAL PREPROCESSOR: Detect closure language in Phase 3
    // Pattern: User says "no" when asked if there's another layer
    const isPhase3ClosureLanguage = currentPhase === 'why' &&
      /^(no|nope|not really|that's it|that's all|nothing else)$/i.test(userInput.trim()) &&
      activeFlowState.conversationHistory.length > 0 &&
      (activeFlowState.conversationHistory[activeFlowState.conversationHistory.length - 1]?.content?.includes('another layer') ||
       activeFlowState.conversationHistory[activeFlowState.conversationHistory.length - 1]?.content?.includes('underneath'))

    console.log(`🔍 isPhase3ClosureLanguage: ${isPhase3ClosureLanguage}`)

    // 🚨 CRITICAL PREPROCESSOR: Detect validation acknowledgment in Phase 4 and force advancement
    // Pattern: Last AI message asked "Does that feel possible?" and user says "yes"
    // This takes PRIORITY over validation enforcement
    const isPhase4ValidationAcknowledgment = currentPhase === 'coparent' &&
      /^(yes|yeah|yep|sure|ok|okay|i think so|maybe|i suppose)$/i.test(userInput.trim()) &&
      activeFlowState.conversationHistory.length > 0 &&
      activeFlowState.conversationHistory[activeFlowState.conversationHistory.length - 1]?.content?.includes('Does that feel possible?')

    console.log(`🔍 isPhase4ValidationAcknowledgment: ${isPhase4ValidationAcknowledgment}`)

    // 🚨 CRITICAL PREPROCESSOR: Detect if Phase 4 has already had user response (force validation)
    // Count user turns in Phase 4 - if >= 1, we must force validation instead of exploration
    // BUT: Don't trigger if user is acknowledging validation (responding to "Does that feel possible?")
    const phase4UserTurns = currentPhase === 'coparent'
      ? activeFlowState.conversationHistory.filter(msg => msg.role === 'user').length
      : 0

    const forcePhase4Validation = currentPhase === 'coparent' &&
      phase4UserTurns >= 1 &&
      !isPhase4ValidationAcknowledgment  // Don't force validation if user is acknowledging

    console.log(`🔍 Phase 4 user turns: ${phase4UserTurns}, forcePhase4Validation: ${forcePhase4Validation}`)

    if (isPhase6OptionSelection) {
      console.log(`🚨 PHASE 6 OPTION SELECTION DETECTED: User selected option ${userInput.trim()}`)
      console.log('🚨 FORCING advancement to Phase 7 with message draft')
    } else if (isPhase3ClosureLanguage) {
      console.log(`🚨 PHASE 3 CLOSURE LANGUAGE DETECTED: User said "${userInput.trim()}" when asked about deeper layers`)
      console.log('🚨 FORCING distillation and validation instead of more exploration')
    } else if (forcePhase4Validation) {
      console.log(`🚨 PHASE 4 SECOND TURN DETECTED: User has already responded once in Phase 4 (${phase4UserTurns} user turns)`)
      console.log('🚨 FORCING VALIDATION RESPONSE - NO EXPLORATORY QUESTIONS ALLOWED')
    } else if (isPhase4ValidationAcknowledgment) {
      console.log(`🚨 PHASE 4 VALIDATION ACKNOWLEDGMENT DETECTED: User said "${userInput.trim()}" after validation`)
      console.log('🚨 FORCING advancement to Phase 5 to prevent repetition loop')
    } else if (currentPhase === 'options') {
      console.log(`⚠️ Phase is 'options' but userInput "${userInput.trim()}" doesn't match /^[123]$/`)
    } else if (/^[123]$/.test(userInput.trim())) {
      console.log(`⚠️ UserInput "${userInput.trim()}" matches number pattern but currentPhase is "${currentPhase}" not "options"`)
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🚨 PHASE 2 CHECKPOINT VALIDATION
    // ═══════════════════════════════════════════════════════════════════
    // Enforce 3-step structure and prevent silly questions after confirmation
    // Ensures emotional layering follows: NAME IT → LAYER IT → CONNECT IT

    if (currentPhase === 'feelings') {
      console.log('🔍 Phase 2 detected - validating emotional layering structure...')

      // Increment Phase 2 turn count
      const currentTurnCount = activeFlowState.context.phase2_turn_count || 0
      activeFlowState.context.phase2_turn_count = currentTurnCount + 1
      console.log(`🔢 Phase 2 turn count: ${activeFlowState.context.phase2_turn_count}`)

      // Track emotions on turn 1 (when user first names them)
      if (activeFlowState.context.phase2_turn_count === 1 && !activeFlowState.context.emotions) {
        activeFlowState.context.emotions = userInput
        console.log(`💭 Tracking emotions from turn 1: ${userInput}`)
      }

      const validation = validatePhase2Prerequisites(activeFlowState.context, userInput)

      if (!validation.shouldGenerate) {
        console.log(`🚨 Phase 2 gate BLOCKED: ${validation.reason}`)
        console.log(`🚨 Forcing action: ${validation.forceAction}`)

        // Generate forced response based on validation
        const forcedResponse = executePhase2ForcedAction(
          validation.forceAction!,
          validation,
          activeFlowState.context,
          userInput
        )

        if (forcedResponse) {
          // Update context with checkpoint flags
          const updatedContext = {
            ...activeFlowState.context,
            ...forcedResponse.metadata,
          }

          // Handle multi-message responses (separate bubbles)
          if (forcedResponse.messages && Array.isArray(forcedResponse.messages)) {
            console.log(`✅ Phase 2 forced action executed successfully (${forcedResponse.messages.length} messages)`)

            // Build conversation history with all messages
            const updatedHistory = [
              ...activeFlowState.conversationHistory,
              { role: 'user', content: userInput }
            ]

            // Add each AI message to history
            for (const msg of forcedResponse.messages) {
              updatedHistory.push({ role: 'assistant', content: msg.content })
            }

            // Return multi-message response
            return new Response(
              JSON.stringify({
                success: true,
                messages: forcedResponse.messages,
                current_phase: forcedResponse.suggested_next_phase || currentPhase,
                next_phase: forcedResponse.suggested_next_phase || currentPhase,
                phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
                readiness: forcedResponse.readiness,
                forced_action: validation.forceAction,
                flow_state: {
                  ...activeFlowState,
                  context: updatedContext,
                  readiness: forcedResponse.readiness,
                  currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                  lastPrompt: forcedResponse.messages[forcedResponse.messages.length - 1].content,
                  lastResponse: userInput,
                  conversationHistory: updatedHistory
                }
              }),
              {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              }
            )
          }

          // Legacy single message format (backwards compatibility)
          const updatedHistory = [
            ...activeFlowState.conversationHistory,
            { role: 'user', content: userInput },
            { role: 'assistant', content: forcedResponse.next_prompt }
          ]

          console.log('✅ Phase 2 forced action executed successfully')
          console.log('✅ Response:', forcedResponse.next_prompt)

          return new Response(
            JSON.stringify({
              success: true,
              response: forcedResponse.next_prompt,
              current_phase: forcedResponse.suggested_next_phase || currentPhase,
              next_phase: forcedResponse.suggested_next_phase || currentPhase,
              phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
              readiness: forcedResponse.readiness,
              forced_action: validation.forceAction,
              flow_state: {
                ...activeFlowState,
                context: updatedContext,
                readiness: forcedResponse.readiness,
                currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                lastPrompt: forcedResponse.next_prompt,
                lastResponse: userInput,
                conversationHistory: updatedHistory
              }
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }
      }

      console.log('✅ Phase 2 validation passed - proceeding with AI generation')
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🚨 PHASE 3 CHECKPOINT VALIDATION
    // ═══════════════════════════════════════════════════════════════════
    // Enforce closure honor and love framing before Phase 4
    // Prevents exploratory loops after user shows closure

    if (currentPhase === 'why') {
      console.log('🔍 Phase 3 detected - validating closure signals and love framing...')

      // Increment Phase 3 turn count
      const currentTurnCount = activeFlowState.context.phase3_turn_count || 0
      activeFlowState.context.phase3_turn_count = currentTurnCount + 1
      console.log(`🔢 Phase 3 turn count: ${activeFlowState.context.phase3_turn_count}`)

      // Track 'why' on turn 1 (when user first states it)
      if (activeFlowState.context.phase3_turn_count === 1 && !activeFlowState.context.why) {
        activeFlowState.context.why = userInput
        console.log(`💭 Tracking why from turn 1: ${userInput}`)
      }

      const validation = validatePhase3Prerequisites(activeFlowState.context, userInput)

      if (!validation.shouldGenerate) {
        console.log(`🚨 Phase 3 gate BLOCKED: ${validation.reason}`)
        console.log(`🚨 Forcing action: ${validation.forceAction}`)

        // Generate forced response based on validation
        const forcedResponse = executePhase3ForcedAction(
          validation.forceAction!,
          validation,
          activeFlowState.context,
          userInput
        )

        if (forcedResponse) {
          // Update context with checkpoint flags
          const updatedContext = {
            ...activeFlowState.context,
            ...forcedResponse.metadata,
          }

          // Handle multi-message responses (separate bubbles)
          if (forcedResponse.messages && Array.isArray(forcedResponse.messages)) {
            console.log(`✅ Phase 3 forced action executed successfully (${forcedResponse.messages.length} messages)`)

            // Build conversation history with all messages
            const updatedHistory = [
              ...activeFlowState.conversationHistory,
              { role: 'user', content: userInput }
            ]

            // Add each AI message to history
            for (const msg of forcedResponse.messages) {
              updatedHistory.push({ role: 'assistant', content: msg.content })
            }

            // Return multi-message response
            return new Response(
              JSON.stringify({
                success: true,
                messages: forcedResponse.messages,
                current_phase: forcedResponse.suggested_next_phase || currentPhase,
                next_phase: forcedResponse.suggested_next_phase || currentPhase,
                phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
                readiness: forcedResponse.readiness,
                forced_action: validation.forceAction,
                flow_state: {
                  ...activeFlowState,
                  context: updatedContext,
                  readiness: forcedResponse.readiness,
                  currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                  lastPrompt: forcedResponse.messages[forcedResponse.messages.length - 1].content,
                  lastResponse: userInput,
                  conversationHistory: updatedHistory
                }
              }),
              {
                headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              }
            )
          }

          // Legacy single message format (backwards compatibility)
          const updatedHistory = [
            ...activeFlowState.conversationHistory,
            { role: 'user', content: userInput },
            { role: 'assistant', content: forcedResponse.next_prompt }
          ]

          console.log('✅ Phase 3 forced action executed successfully')
          console.log('✅ Response:', forcedResponse.next_prompt)

          return new Response(
            JSON.stringify({
              success: true,
              response: forcedResponse.next_prompt,
              current_phase: forcedResponse.suggested_next_phase || currentPhase,
              next_phase: forcedResponse.suggested_next_phase || currentPhase,
              phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
              readiness: forcedResponse.readiness,
              forced_action: validation.forceAction,
              flow_state: {
                ...activeFlowState,
                context: updatedContext,
                readiness: forcedResponse.readiness,
                currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                lastPrompt: forcedResponse.next_prompt,
                lastResponse: userInput,
                conversationHistory: updatedHistory
              }
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }
      }

      console.log('✅ Phase 3 validation passed - proceeding with AI generation')
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🚨 PHASE 4 CHECKPOINT VALIDATION
    // ═══════════════════════════════════════════════════════════════════
    // Guide the flow: Limit to 2-3 turns maximum

    if (currentPhase === 'coparent') {
      console.log('🔍 Phase 4 detected - validating turn-based flow...')

      // Increment Phase 4 turn count
      const currentTurnCount = activeFlowState.context.phase4_turn_count || 0
      activeFlowState.context.phase4_turn_count = currentTurnCount + 1
      console.log(`🔢 Phase 4 turn count: ${activeFlowState.context.phase4_turn_count}`)

      // Track co-parent perspective on turn 1
      if (activeFlowState.context.phase4_turn_count === 1 && !activeFlowState.context.coparent_perspective) {
        activeFlowState.context.coparent_perspective = userInput
        console.log(`💭 Tracking co-parent perspective from turn 1: ${userInput}`)
      }

      const validation = validatePhase4Prerequisites(activeFlowState.context, userInput)

      if (!validation.shouldGenerate) {
        console.log(`🚨 Phase 4 gate BLOCKED: ${validation.reason}`)
        console.log(`🚨 Forcing action: ${validation.forceAction}`)

        // Generate forced response
        const forcedResponse = generateForcedPhase4Action(
          validation.forceAction!,
          activeFlowState.context,
          userInput
        )

        if (forcedResponse) {
          // Update context with forced action metadata
          const updatedContext = {
            ...activeFlowState.context,
            ...forcedResponse.context_updates,
          }

          // Handle multi-message responses (separate bubbles)
          if (forcedResponse.messages && Array.isArray(forcedResponse.messages)) {
            console.log(`✅ Phase 4 forced action executed successfully (${forcedResponse.messages.length} messages)`)

            const updatedHistory = [
              ...activeFlowState.conversationHistory,
              { role: 'user', content: userInput }
            ]

            for (const msg of forcedResponse.messages) {
              updatedHistory.push({ role: 'assistant', content: msg.content })
            }

            return new Response(
              JSON.stringify({
                success: true,
                messages: forcedResponse.messages,
                current_phase: forcedResponse.suggested_next_phase || currentPhase,
                next_phase: forcedResponse.suggested_next_phase || currentPhase,
                phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
                readiness: forcedResponse.readiness,
                forced_action: validation.forceAction,
                flow_state: {
                  ...activeFlowState,
                  context: updatedContext,
                  readiness: forcedResponse.readiness,
                  currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                  lastPrompt: forcedResponse.messages[forcedResponse.messages.length - 1].content,
                  lastResponse: userInput,
                  conversationHistory: updatedHistory
                }
              }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            )
          }

          // Legacy single message format
          const updatedHistory = [
            ...activeFlowState.conversationHistory,
            { role: 'user', content: userInput },
            { role: 'assistant', content: forcedResponse.next_prompt }
          ]

          console.log('✅ Phase 4 forced action executed successfully')

          return new Response(
            JSON.stringify({
              success: true,
              response: forcedResponse.next_prompt,
              current_phase: forcedResponse.suggested_next_phase || currentPhase,
              next_phase: forcedResponse.suggested_next_phase || currentPhase,
              phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
              readiness: forcedResponse.readiness,
              forced_action: validation.forceAction,
              flow_state: {
                ...activeFlowState,
                context: updatedContext,
                readiness: forcedResponse.readiness,
                currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                lastPrompt: forcedResponse.next_prompt,
                lastResponse: userInput,
                conversationHistory: updatedHistory
              }
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }
      }

      console.log('✅ Phase 4 validation passed - proceeding with AI generation')
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🚨 PHASE 5 CHECKPOINT VALIDATION
    // ═══════════════════════════════════════════════════════════════════
    // Enforce 2-turn validation flow: Entry Question → Validation → Advance
    // This prevents AI from asking multiple exploratory questions

    if (isInPhase5(currentPhase)) {
      console.log('🔍 Phase 5 detected - validating 2-turn flow...')

      // Detect if user is responding to entry question (Track user_first_response_given)
      if (activeFlowState.context.entry_question_asked && !activeFlowState.context.user_first_response_given) {
        console.log('📥 User provided first response to Phase 5 entry question')
        activeFlowState.context.user_first_response_given = true
      }

      // Detect if user is acknowledging validation (for advancement)
      if (activeFlowState.context.validation_given && detectPhase5Acknowledgment(userInput)) {
        console.log('✅ User acknowledged Phase 5 validation - ready for Phase 6')
        // Allow natural advancement - AI will score this appropriately
      }

      const validation = validatePhase5Prerequisites(activeFlowState.context, userInput)

      if (!validation.shouldGenerate) {
        console.log(`🚨 Phase 5 gate BLOCKED: ${validation.reason}`)
        console.log(`🚨 Forcing action: ${validation.forceAction}`)

        // Generate forced response based on validation
        const forcedResponse = generateForcedPhase5Action(
          validation.forceAction!,
          activeFlowState.context,
          userInput
        )

        if (forcedResponse) {
          // Update context with checkpoint flags
          const updatedContext = {
            ...activeFlowState.context,
            ...forcedResponse.context_updates
          }

          // Update conversation history
          const updatedHistory = [
            ...activeFlowState.conversationHistory,
            { role: 'user', content: userInput },
            { role: 'assistant', content: forcedResponse.next_prompt }
          ]

          console.log('✅ Returning forced Phase 5 validation response')

          // Return forced response immediately (bypass AI call)
          return new Response(
            JSON.stringify({
              success: true,
              response: forcedResponse.next_prompt,
              current_phase: forcedResponse.suggested_next_phase || currentPhase,
              next_phase: forcedResponse.suggested_next_phase || currentPhase,
              phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
              readiness: forcedResponse.readiness,
              forced_action: validation.forceAction,
              flow_state: {
                ...activeFlowState,
                context: updatedContext,
                readiness: forcedResponse.readiness,
                currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                lastPrompt: forcedResponse.next_prompt,
                lastResponse: userInput,
                conversationHistory: updatedHistory
              }
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }
      }

      console.log('✅ Phase 5 validation passed - proceeding with AI generation')
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🚨 PHASE 6 CHECKPOINT VALIDATION
    // ═══════════════════════════════════════════════════════════════════
    // Enforce mandatory sequence: Three-Why Recap → Co-Authoring → Options
    // This prevents AI from skipping checkpoints or using forbidden phrases

    if (isInPhase6Options(currentPhase)) {
      console.log('🔍 Phase 6 detected - validating checkpoints...')

      const validation = validatePhase6Prerequisites(activeFlowState.context, userInput)

      if (!validation.shouldGenerate) {
        console.log(`🚨 Phase 6 gate BLOCKED: ${validation.reason}`)
        console.log(`🚨 Forcing action: ${validation.forceAction}`)

        // Generate forced response based on validation
        const forcedResponse = generateForcedPhase6Action(
          validation.forceAction!,
          activeFlowState.context
        )

        if (forcedResponse) {
          // Update context with checkpoint flags
          const updatedContext = {
            ...activeFlowState.context,
            ...forcedResponse.context_updates
          }

          // Update conversation history
          const updatedHistory = [
            ...activeFlowState.conversationHistory,
            { role: 'user', content: userInput },
            { role: 'assistant', content: forcedResponse.next_prompt }
          ]

          console.log('✅ Returning forced Phase 6 checkpoint response')

          // Return forced response immediately (bypass AI call)
          return new Response(
            JSON.stringify({
              success: true,
              response: forcedResponse.next_prompt,
              current_phase: forcedResponse.suggested_next_phase || currentPhase,
              next_phase: forcedResponse.suggested_next_phase || currentPhase,
              phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
              readiness: forcedResponse.readiness,
              forced_action: validation.forceAction,
              flow_state: {
                ...activeFlowState,
                context: updatedContext,
                readiness: forcedResponse.readiness,
                currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                lastPrompt: forcedResponse.next_prompt,
                lastResponse: userInput,
                conversationHistory: updatedHistory
              }
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }
      }

      // Merge context updates from validation (if any)
      if (validation.contextUpdates && Object.keys(validation.contextUpdates).length > 0) {
        console.log('🔄 Merging Phase 6 context updates:', validation.contextUpdates)
        activeFlowState.context = {
          ...activeFlowState.context,
          ...validation.contextUpdates
        }
      }

      console.log('✅ Phase 6 checkpoints passed - proceeding with AI generation')
    }

    // ═══════════════════════════════════════════════════════════════════
    // 🚨 PHASE 7 VALIDATION: Entry Choice (Trauma-Informed)
    // ═══════════════════════════════════════════════════════════════════
    // Per Trina's feedback: Ask user choice BEFORE auto-drafting
    // Options: Draft message, pause to reflect, or identify next steps

    if (isInPhase7(currentPhase)) {
      console.log('🔍 Phase 7 detected - validating entry choice...')

      const validation = validatePhase7Prerequisites(activeFlowState.context, userInput)

      if (!validation.shouldGenerate) {
        console.log(`🚨 Phase 7 gate BLOCKED: ${validation.reason}`)
        console.log(`🚨 Forcing action: ${validation.forceAction}`)

        // Generate forced response based on validation
        const forcedResponse = generateForcedPhase7Action(
          validation.forceAction!,
          activeFlowState.context
        )

        if (forcedResponse) {
          // Update context with checkpoint flags
          const updatedContext = {
            ...activeFlowState.context,
            ...forcedResponse.context_updates
          }

          // Update conversation history
          const updatedHistory = [
            ...activeFlowState.conversationHistory,
            { role: 'user', content: userInput },
            { role: 'assistant', content: forcedResponse.next_prompt }
          ]

          console.log('✅ Returning forced Phase 7 entry choice response')

          // Return forced response immediately (bypass AI call)
          return new Response(
            JSON.stringify({
              success: true,
              response: forcedResponse.next_prompt,
              current_phase: forcedResponse.suggested_next_phase || currentPhase,
              next_phase: forcedResponse.suggested_next_phase || currentPhase,
              phase_advanced: forcedResponse.suggested_next_phase !== currentPhase,
              readiness: forcedResponse.readiness,
              forced_action: validation.forceAction,
              flow_state: {
                ...activeFlowState,
                context: updatedContext,
                readiness: forcedResponse.readiness,
                currentPhase: forcedResponse.suggested_next_phase || currentPhase,
                lastPrompt: forcedResponse.next_prompt,
                lastResponse: userInput,
                conversationHistory: updatedHistory
              }
            }),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            }
          )
        }
      }

      // Merge context updates from validation (if any)
      if (validation.contextUpdates && Object.keys(validation.contextUpdates).length > 0) {
        console.log('🔄 Merging Phase 7 context updates:', validation.contextUpdates)
        activeFlowState.context = {
          ...activeFlowState.context,
          ...validation.contextUpdates
        }
      }

      console.log('✅ Phase 7 entry choice confirmed - proceeding with AI generation')
    }

    // Build system prompt
    console.log('📋 Building system prompt from master governance...')
    let systemPrompt = buildSystemPrompt(
      currentPhase as FlowPhase,
      activeFlowState,
      userInput,
      isPhase6OptionSelection,  // Pass the flag to force Phase 7 draft
      isPhase4ValidationAcknowledgment,  // Pass the flag to force Phase 5 advancement
      isPhase3ClosureLanguage,  // Pass the flag to force Phase 3 distillation
      forcePhase4Validation  // Pass the flag to force Phase 4 validation instead of exploration
    )

    // Inject session recap if generated
    if (sessionRecap) {
      console.log('📝 Injecting session recap into system prompt')
      systemPrompt = `${systemPrompt}

## 🔄 SESSION RECAP (After Time Gap)

${sessionRecap}

Use this recap to provide context-aware responses. The user is continuing from where they left off.`
    }

    // Phase 7 needs extra output tokens for complete draft generation
    const maxTokensForPhase = currentPhase === 'message' ? 2000 : validatedParams.max_tokens

    console.log('🤖 Calling OpenAI with readiness-based prompting...')
    console.log(`📊 Token config - Phase: ${currentPhase}, Max tokens: ${maxTokensForPhase}`)

    // 🚨 CRITICAL: Check for repeated AI messages in conversation history
    // If the last 2 assistant messages are identical, force advancement to prevent loops
    const conversationHistory = activeFlowState.conversationHistory || []
    const lastTwoAssistantMessages = conversationHistory
      .filter(msg => msg.role === 'assistant')
      .slice(-2)
      .map(msg => msg.content?.trim())

    const hasRepeatedMessage = lastTwoAssistantMessages.length === 2 &&
                              lastTwoAssistantMessages[0] === lastTwoAssistantMessages[1]

    if (hasRepeatedMessage) {
      console.warn('🚨 REPETITION DETECTED: Last two assistant messages are identical!')
      console.warn(`🚨 Repeated message: "${lastTwoAssistantMessages[0]?.substring(0, 100)}..."`)
      console.warn('🚨 Adding strong anti-repetition override to system prompt')

      systemPrompt = `🚨🚨🚨 CRITICAL EMERGENCY - REPETITION DETECTED 🚨🚨🚨

YOU JUST ASKED THE EXACT SAME QUESTION TWICE IN A ROW.

The user already answered with: "${userInput}"

YOU MUST NOT ASK THIS QUESTION AGAIN.

**YOU MUST:**
1. ACCEPT their answer as valid (even if brief like "not sure")
2. Set readiness: 0.8
3. Set suggested_next_phase to the next sequential phase
4. Move forward with the next phase question

DO NOT:
- Re-ask the same question
- Ask for more clarification
- Loop back to previous questions

🚨🚨🚨 END CRITICAL EMERGENCY 🚨🚨🚨

${systemPrompt}`
    }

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
        max_tokens: maxTokensForPhase,
        top_p: 0.95,
        response_format: { "type": "json_object" }
      })
    })

    if (!openaiResponse.ok) {
      const errorBody = await openaiResponse.text()
      console.error(`❌ OpenAI API error: ${openaiResponse.status}`, errorBody)
      throw new Error(`OpenAI API error: ${openaiResponse.status} - ${errorBody}`)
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

      // ═══════════════════════════════════════════════════════════════════
      // 🚨 PHASE 5 FORBIDDEN REPROMPT DETECTION
      // ═══════════════════════════════════════════════════════════════════
      // Detect if AI used exploratory reprompts in Phase 5 Turn 2

      if (isInPhase5(currentPhase)) {
        const repromptDetection = detectForbiddenPhase5Reprompts(
          aiResponse.next_prompt,
          activeFlowState.context
        )

        if (repromptDetection.violated) {
          console.error('🚨 PHASE 5 VIOLATION: Forbidden reprompts detected!')
          console.error('🚨 Violated phrases:', repromptDetection.phrases)
          console.error('🚨 Full response:', aiResponse.next_prompt)

          // Log violation to database for monitoring
          if (sessionId) {
            await logPhase5Violation(
              sessionId,
              'forbidden_reprompt',
              aiResponse.next_prompt,
              activeFlowState.context
            )
          }

          // Could implement regeneration here, but for now just log
          console.error('⚠️ Allowing response to proceed but violation has been logged')
        }
      }

      // ═══════════════════════════════════════════════════════════════════
      // 🚨 PHASE 6 FORBIDDEN PHRASE DETECTION
      // ═══════════════════════════════════════════════════════════════════
      // Detect if AI used forbidden coaching questions in Phase 6

      if (isInPhase6Options(currentPhase)) {
        const phraseDection = detectForbiddenPhrases(aiResponse.next_prompt, currentPhase)

        if (phraseDection.violated) {
          console.error('🚨 PHASE 6 VIOLATION: Forbidden phrases detected!')
          console.error('🚨 Violated phrases:', phraseDection.phrases)
          console.error('🚨 Full response:', aiResponse.next_prompt)

          // Log violation to database for monitoring
          if (sessionId) {
            await logPhase6Violation(supabaseClient, {
              session_id: sessionId,
              violation_type: 'forbidden_phrase',
              phrases: phraseDection.phrases,
              full_response: aiResponse.next_prompt,
              context: activeFlowState.context
            })
          }

          // Could implement regeneration here, but for now just log
          console.error('⚠️ Allowing response to proceed but violation has been logged')
        }
      }

      // ═══════════════════════════════════════════════════════════════════
      // 🚨 CO-AUTHORING REPETITION DETECTION & OVERRIDE (ALL PHASES)
      // ═══════════════════════════════════════════════════════════════════
      // CRITICAL: This check runs regardless of phase because the co-authoring
      // question is Phase 6-specific and should NEVER appear in other phases.
      // If it appears in Phase 7, it's a violation that must be caught.
      //
      // Pass conversation history for more robust detection
      console.log('📋 Fetching conversation history for co-authoring detection...');
      let conversationHistory = ''
      if (sessionId) {
        const { data: recentMessages, error: historyError } = await supabaseClient
          .from('reflection_messages')
          .select('content, role')
          .eq('session_id', sessionId)
          .order('created_at', { ascending: false })
          .limit(10)  // Increased from 5 to 10 to catch earlier co-authoring questions

        if (historyError) {
          console.error('❌ Error fetching conversation history:', historyError);
        } else if (recentMessages && recentMessages.length > 0) {
          conversationHistory = recentMessages
            .map(m => `${m.role}: ${m.content}`)
            .join('\n')
          console.log(`✅ Fetched ${recentMessages.length} recent messages`);
        } else {
          console.log('⚠️ No recent messages found');
        }
      }

      console.log('🔍 Running co-authoring repetition detection...');
      console.log(`   Current phase: ${currentPhase}`);
      const coauthoringCheck = detectCoauthoringRepetition(
        aiResponse.next_prompt,
        activeFlowState.context,
        conversationHistory
      )

      if (coauthoringCheck.violated) {
        console.error('🚨 CO-AUTHORING REPETITION VIOLATION - OVERRIDING RESPONSE!')
        console.error('🚨 Phase:', currentPhase)
        console.error('🚨 Reason:', coauthoringCheck.reason)
        console.error('🚨 Original response:', aiResponse.next_prompt)
        console.error('🚨 Override response:', coauthoringCheck.overrideResponse)

        // Log violation
        if (sessionId) {
          await logPhase6Violation(supabaseClient, {
            session_id: sessionId,
            violation_type: 'coauthoring_repetition',
            phrases: ['Before I offer some ideas'],
            full_response: aiResponse.next_prompt,
            context: activeFlowState.context
          })
        }

        // OVERRIDE: Replace AI's response with correct affirmation
        aiResponse.next_prompt = coauthoringCheck.overrideResponse!
        aiResponse.summary = 'User affirmed options - asking about drafting help (auto-corrected)'

        // Set context flag to prevent future violations
        if (!aiResponse.metadata) {
          aiResponse.metadata = {}
        }
        aiResponse.metadata.option_affirmed = true
        aiResponse.metadata.awaiting_drafting_decision = true

        console.log('✅ Response overridden successfully')
      }

      // ═══════════════════════════════════════════════════════════════════
      // 🚨 PHASE 7 DRAFT DETECTION (Set draft_provided flag)
      // ═══════════════════════════════════════════════════════════════════
      if (isInPhase7(currentPhase)) {
        // Detect if AI provided a draft message (contains "Hi [" or "Dear [" followed by message content)
        const hasDraftMessage = /Hi \[|Dear \[/.test(aiResponse.next_prompt) && aiResponse.next_prompt.length > 200;

        if (hasDraftMessage && !activeFlowState.context.phase7_draft_provided) {
          console.log('📝 Draft message detected - setting phase7_draft_provided flag');
          if (!aiResponse.metadata) {
            aiResponse.metadata = {};
          }
          aiResponse.metadata.phase7_draft_provided = true;
        }
      }

      // 🚨 POST-GENERATION REPETITION CHECK
      // Get last assistant message from database for accurate comparison
      let lastAssistantMessage = ''
      if (sessionId) {
        const { data: lastMessage } = await supabaseClient
          .from('reflection_messages')
          .select('content')
          .eq('session_id', sessionId)
          .eq('role', 'assistant')
          .order('created_at', { ascending: false })
          .limit(1)
          .single()

        lastAssistantMessage = lastMessage?.content?.trim() || ''
      }

      if (lastAssistantMessage && aiResponse.next_prompt.trim() === lastAssistantMessage) {
        console.warn('🚨 POST-GENERATION REPETITION DETECTED!')
        console.warn(`🚨 AI generated same message as last time: "${aiResponse.next_prompt.substring(0, 100)}..."`)
        console.warn('🚨 FORCING readiness to 0.8 and advancing to next phase')

        // Force advancement
        aiResponse.readiness = 0.8
        const nextPhaseInSequence = getNextPhase(currentPhase as FlowPhase)
        aiResponse.suggested_next_phase = nextPhaseInSequence

        // Generate appropriate next phase question based on current phase
        if (currentPhase === 'coparent') {
          // Phase 4 → Phase 5: Ask about child's perspective
          aiResponse.next_prompt = "Let's shift now — into your child's perspective. What might they be noticing or feeling in this situation?"
          aiResponse.context_updates = {
            coparent_why: "Feeling overwhelmed and in need of support or stability"
          }
        } else if (currentPhase === 'child') {
          // Phase 5 → Phase 6: Present options
          aiResponse.next_prompt = "Thanks for sitting with all of that. Based on what you've shared — your why, your co-parent's possible why, and your child's needs — here are a few options that might reflect all those perspectives:\n\n1. [Create a structured conversation about expectations]\n\n2. [Propose a specific compromise or boundary]\n\n3. [Seek external support or mediation]\n\nDo any of these feel close?"
          aiResponse.context_updates = {
            child_need: "To be cared for and feel supported by both parents"
          }
        }

        console.warn('✅ Repetition override applied - will advance to next phase')
      }

    } catch (parseError) {
      console.error('❌ Failed to parse AI response:', parseError)
      console.error('❌ Raw response that failed:', rawResponse)
      console.error('❌ Error details:', parseError.message)

      // Phase 7-specific fallback: Use raw response as message draft
      // This happens when AI generates good content but fails to wrap it in JSON
      if (currentPhase === 'message') {
        console.log('🔧 Phase 7 JSON parse failure - using raw response as draft')

        // Extract the actual draft message from raw response
        // The AI likely generated a good draft, just not in JSON format
        let draftMessage = rawResponse

        // Clean up common JSON artifacts that might be in the response
        draftMessage = draftMessage
          .replace(/^```json\s*/i, '')
          .replace(/\s*```$/, '')
          .replace(/^[\s\n]*\{[\s\S]*"next_prompt":\s*"/i, '')
          .replace(/"\s*,?\s*"readiness"[\s\S]*\}[\s\n]*$/i, '')
          .trim()

        // If the cleaned response is too short, it's likely not a draft
        if (draftMessage.length < 50) {
          draftMessage = "I'd like to help you integrate these options into a message. Based on what you've shared:\n\n" +
            "- Creating consistent routines for stability\n" +
            "- Supporting each other's healing while prioritizing the children\n" +
            "- Seeking external support like family therapy\n\n" +
            "Would you like me to draft a message to your co-parent that addresses these together?"
        }

        aiResponse = {
          summary: 'Generated Phase 7 draft from raw response',
          next_prompt: draftMessage,
          readiness: 0.8,
          suggested_next_phase: null,
          context_updates: { recovered_from_parse_error: true }
        }
      } else {
        // Standard fallback for other phases
        aiResponse = {
          summary: 'Processing your response...',
          next_prompt: selectPrompt(currentPhase as FlowPhase, 'reprompt'),
          readiness: 0.5,
          suggested_next_phase: null,
          context_updates: {}
        }
      }
    }

    console.log('📊 READINESS SCORE:', aiResponse.readiness.toFixed(2))
    console.log('🎯 SUGGESTED PHASE:', aiResponse.suggested_next_phase || 'stay in current')

    // 🚨 CRITICAL: Strip any phase headers AI mistakenly included in next_prompt
    // Phase headers are auto-generated by system, AI should NEVER include them
    let originalPrompt = aiResponse.next_prompt

    // Strip phase headers - match the full line including emoji, phase marker, and description
    // Format: [emoji] **PHASE [N]:** *[description]*\n
    const phaseHeaderPattern = /^[🌿🌊💫👥👶💡✉️]\s*\*\*PHASE\s*\d+:?\*\*[^\n]*\n+/i

    aiResponse.next_prompt = aiResponse.next_prompt.replace(phaseHeaderPattern, '')

    if (originalPrompt !== aiResponse.next_prompt) {
      console.warn('⚠️ STRIPPED PHASE HEADER FROM AI RESPONSE - AI violated "no headers in next_prompt" rule')
      console.warn('Original:', originalPrompt.substring(0, 100))
      console.warn('Cleaned:', aiResponse.next_prompt.substring(0, 100))
    }

    // Determine next phase based on readiness
    let nextPhase = currentPhase
    let phaseAdvanced = false

    if (aiResponse.readiness >= READINESS_THRESHOLD) {
      // User is ready to advance
      if (aiResponse.suggested_next_phase && aiResponse.suggested_next_phase !== currentPhase) {
        // 🚨 CRITICAL: Validate AI suggestion is sequential - prevent phase skipping
        const expectedNext = getNextPhase(currentPhase as FlowPhase)

        if (aiResponse.suggested_next_phase !== expectedNext) {
          console.warn(`⚠️ PHASE SKIP DETECTED! Current: ${currentPhase}, AI suggested: ${aiResponse.suggested_next_phase}, Expected: ${expectedNext}`)
          console.warn(`⚠️ Overriding AI suggestion to prevent phase skipping`)
          nextPhase = expectedNext
        } else {
          nextPhase = aiResponse.suggested_next_phase
        }

        // 🚨 CRITICAL: Data Completeness Validation - prevent phase advancement without required data
        const updatedContext = { ...activeFlowState.context, ...aiResponse.context_updates }
        let blockAdvancement = false
        let blockReason = ''

        // Check Phase 3→4: Require user_why to be captured (accept both new "user_why" and legacy "why")
        if (currentPhase === 'why' && nextPhase === 'coparent') {
          const hasUserWhy = updatedContext.user_why || updatedContext.why ||
                            aiResponse.context_updates.user_why || aiResponse.context_updates.why

          // Also check if AI is still asking Phase 3 validation question
          const isStillValidating = aiResponse.next_prompt.includes('Does that capture your deeper why') ||
                                   aiResponse.next_prompt.includes('Would you say it differently')

          if (!hasUserWhy) {
            blockAdvancement = true
            blockReason = 'user_why not captured in Phase 3'
          } else if (isStillValidating) {
            blockAdvancement = true
            blockReason = 'AI still asking Phase 3 validation question - cannot advance yet'
          }
        }

        // Check Phase 4→5: Require coparent_why to be captured (accept both new "coparent_why" and legacy "coparent")
        if (currentPhase === 'coparent' && nextPhase === 'child') {
          const hasCoparentWhy = updatedContext.coparent_why || updatedContext.coparent ||
                                 aiResponse.context_updates.coparent_why || aiResponse.context_updates.coparent
          if (!hasCoparentWhy) {
            blockAdvancement = true
            blockReason = 'coparent_why not captured in Phase 4'
          }
        }

        // Check Phase 5→6: Require child_need to be captured (accept both new "child_need" and legacy "child")
        if (currentPhase === 'child' && nextPhase === 'options') {
          const hasChildNeed = updatedContext.child_need || updatedContext.child ||
                              aiResponse.context_updates.child_need || aiResponse.context_updates.child
          if (!hasChildNeed) {
            blockAdvancement = true
            blockReason = 'child_need not captured in Phase 5'
          }
        }

        // Check Phase 6→7: Require options_presented flag
        if (currentPhase === 'options' && nextPhase === 'message') {
          if (!updatedContext.options_presented && !aiResponse.context_updates.options_presented) {
            blockAdvancement = true
            blockReason = 'options not presented in Phase 6'
          }
        }

        if (blockAdvancement) {
          console.warn(`⚠️ DATA COMPLETENESS CHECK FAILED: ${blockReason}`)
          console.warn(`⚠️ Blocking phase advancement from ${currentPhase} to ${nextPhase}`)
          console.warn(`⚠️ Staying in ${currentPhase} until required data is captured`)
          nextPhase = currentPhase
          phaseAdvanced = false
        } else {
          phaseAdvanced = true
          console.log(`🚀 Phase advancement: ${currentPhase} → ${nextPhase}`)
        }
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
      // 🧠 Check if user accepted Deep Think Mode
      if (aiResponse.context_updates?.deep_think_accepted === true) {
        console.log('🧠 Deep Think Mode accepted - creating queue entry...')

        try {
          // Calculate due date (48 hours from now)
          const dueDate = new Date()
          dueDate.setHours(dueDate.getHours() + 48)

          // Get recent messages for context
          const recentMessages = updatedFlowState.conversationHistory
            .slice(-10)
            .map(msg => ({
              role: msg.role,
              content: msg.content
            }))

          // Create queue entry
          const { data: queueItem, error: queueError } = await supabaseClient
            .from('aligned_insights_queue')
            .insert({
              session_id: sessionId,
              due_at: dueDate.toISOString(),
              status: 'pending',
              payload: {
                trigger: aiResponse.context_updates.deep_think_reason || 'ai-offered',
                context: 'User accepted Deep Think Mode during reflection',
                threeWhyRecap: {
                  user_why: updatedFlowState.context.user_why || updatedFlowState.context.why,
                  coparent_why: updatedFlowState.context.coparent_why || updatedFlowState.context.coparent,
                  child_need: updatedFlowState.context.child_need || updatedFlowState.context.child
                },
                recentMessages
              }
            })
            .select()
            .single()

          if (queueError) {
            console.error('❌ Failed to create Deep Think queue entry:', queueError)
          } else {
            console.log('✅ Deep Think queue entry created:', queueItem.id)
          }
        } catch (deepThinkError) {
          console.error('❌ Deep Think queue creation error:', deepThinkError)
        }
      }

      // Check if session should be marked as complete
      const isSessionComplete = updatedFlowState.context?.session_complete === true ||
                                (nextPhase === 'message' && aiResponse.readiness >= 0.9)

      const updateData: any = {
        current_step: PHASE_SEQUENCE.indexOf(nextPhase as FlowPhase) + 1, // Convert to 1-7
        flow_state: updatedFlowState
      }

      // Mark session as completed if final reflection is done
      if (isSessionComplete) {
        updateData.status = 'completed'
        updateData.completed_at = new Date().toISOString()
        console.log('✅ Marking reflection session as completed')
      }

      // Mark session as deep_think_pending if user accepted
      if (aiResponse.context_updates?.deep_think_accepted === true) {
        updateData.status = 'deep_think_pending'
        console.log('🧠 Marking session as deep_think_pending')
      }

      const { error: updateError } = await supabaseClient
        .from('reflection_sessions')
        .update(updateData)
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
