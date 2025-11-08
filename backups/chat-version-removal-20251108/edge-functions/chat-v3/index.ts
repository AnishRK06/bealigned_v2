/**
 * BeAligned Flow Engine v3 (chat-v3)
 *
 * Database-driven, vector-enhanced reflection engine with full 7-phase support.
 *
 * Key Features:
 * - DB-driven configuration via flow_config table
 * - Semantic retrieval from v3_vector schema (approved content only)
 * - Steward-based content boosting (Trina +15%, admin +8%)
 * - Phase 7: Integration and co-creation with Deep Think Mode
 * - Governance-driven with retrieval as assistive context only
 * - Full tracing with retrieval provenance
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { loadAndValidateVersion } from '../shared/validation/index.ts'
import { loadFlowConfig, canAdvance, shouldForceAdvance, getNextSubstate, type PhaseCfg } from '../shared/flow/config.ts'
import {
  shouldEnterDeepThink,
  determinePhase7Decision,
  extractUserLanguage,
  generateContainmentMessage,
  type Phase7Substate,
  type Phase7Signals,
  type Phase7Context
} from '../shared/flow/phase7.ts'
import {
  detectClosure,
  detectFeelingNamed,
  hasRecentChildImpactCue,
  needsPhaseBridge,
  shouldOfferChildImpactNudge
} from '../shared/flow/context.ts'
import {
  compose,
  extractChildName,
  extractLastFeeling,
  type FlowSnippet,
  type ComposerContext
} from '../shared/flow/composer.ts'
import { composeSystemPrompt as composeGovernancePrompt } from '../shared/governance/systemPrompt.ts'
import { canonicalPhaseKey } from '../shared/flow/phaseMeta.ts'
// v3.1 Hybrid imports
import { scoreDepth, detectValidationKeywords, readyToAdvance, getPromptStrategy } from '../shared/flow/depth.ts'
import { retrieveGuidanceBullets, retrievePromptsByFamily, detectEmotionalLanguage } from '../shared/flow/guidance.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE',
}

/**
 * Get phase label from database config (database-driven)
 * Falls back to generic label if not in config
 */
function getPhaseLabel(phaseKey: string, flowCfg: Record<string, any>): string {
  return flowCfg[phaseKey]?.phase_label || `PHASE: ${phaseKey.toUpperCase()}`
}

/**
 * Get phase emoji from database config (database-driven)
 * Falls back to generic emoji if not in config
 */
function getPhaseEmoji(phaseKey: string, flowCfg: Record<string, any>): string {
  return flowCfg[phaseKey]?.phase_emoji || "❖"
}

/**
 * Calculate light boost score for flow snippet
 */
function calculateScore(item: any, ctx: { phase: string; userSaidClosure?: boolean }): number {
  let s = item.similarity_score || 0.5  // Base semantic score
  s += (item.weight ?? 1) * 0.02  // Weight boost

  // Steward boost
  if (item.steward === 'Trina') s += 0.15
  else if (item.steward === 'admin') s += 0.08

  // Phase match boost
  if (item.phase === ctx.phase) s += 0.10

  // Context boosts
  if (ctx.userSaidClosure && item.tags?.includes('containment')) s += 0.10
  if (ctx.phase === 'feelings' && item.tags?.includes('phase_transition')) s += 0.06
  if (item.tags?.includes('coaching')) s += 0.08

  // Phase 6 (choose) kind boosts - prioritize invitation-style over directives
  if (ctx.phase === 'choose' && item.kind) {
    if (item.kind === 'why_recap') s += 0.12     // Prioritize three-why recap
    if (item.kind === 'option_invite') s += 0.08  // Prioritize invitation over task
    if (item.kind === 'bridge') s += 0.06
    if (item.kind === 'lens_tie') s += 0.06
    if (item.kind === 'reengage') s += 0.06
    if (item.kind === 'confirm_why') s += 0.05
  }

  // Phase 7 (message) kind boosts - prioritize user's own language
  if (ctx.phase === 'message' && item.kind) {
    if (item.kind === 'coauthor_seed') s += 0.10  // Prefer user's own language
    if (item.kind === 'clear_frame') s += 0.05    // Only after a seed exists
    if (item.kind === 'contain') s += 0.04
    if (item.kind === 'collect') s += 0.06        // When vars missing
  }

  // Pronoun mirroring boosts - match user's pronoun preference
  const text = (ctx.lastUserText || "").toLowerCase()
  const hasHe = /\b(he|him|his)\b/.test(text)
  const hasShe = /\b(she|her|hers)\b/.test(text)

  if (hasHe && item.tags?.includes('pronoun:he')) s += 0.10
  if (hasShe && item.tags?.includes('pronoun:she')) s += 0.10

  if (!hasHe && !hasShe && item.tags?.includes('pronoun:unknown')) {
    s += 0.05  // gentle preference for neutral when unspecified
  }

  // Phase 4 normalization: prefer 'shoes' content, penalize legacy 'perspective'
  if (ctx.phase === 'shoes' || ctx.phase === 'perspective') {
    if (item.phase?.toLowerCase() === 'shoes') s += 0.10
    if (item.phase?.toLowerCase() === 'perspective') s -= 0.10  // legacy penalty
  }

  return s
}

/**
 * Retrieval result from vector database
 */
interface RetrievalResult {
  id: string
  content: string
  score: number
  source: 'principles' | 'flows' | 'exemplars'
  steward?: string
  status?: string
  phase?: string
  tags?: string[]
}

/**
 * Retrieve relevant context from v3_vector schema
 *
 * Filters to status='approved' only and boosts by steward.
 *
 * @param supabase - Supabase client
 * @param userText - User's input text
 * @param phase - Current phase
 * @param tags - Additional tags to filter by
 * @param k - Number of results to retrieve
 * @returns Array of approved content snippets, ranked by boosted score
 */
async function retrieveContext(
  supabase: any,
  userText: string,
  phase: string,
  tags: string[] = [],
  k: number = 5
): Promise<RetrievalResult[]> {
  // Check if retrieval is enabled
  const retrievalEnabled = Deno.env.get('RETRIEVAL_ENABLED') !== 'false'

  if (!retrievalEnabled) {
    console.log('⚠️ Retrieval disabled via RETRIEVAL_ENABLED=false')
    return []
  }

  console.log(`🔍 Retrieval: phase=${phase}, tags=${tags.join(',')}, k=${k}`)

  // For now, return placeholder results
  // In production, this would:
  // 1. Generate embedding for userText using OpenAI
  // 2. Query v3_vector.search_all() RPC with semantic search
  // 3. Filter results to status='approved'
  // 4. Boost scores by steward and phase match
  // 5. Return top-k results

  // Placeholder: Return empty for now
  // Real implementation would call:
  //   const { data } = await supabase.rpc('v3_vector_search', {
  //     query_embedding: embedding,
  //     phase_filter: phase,
  //     tag_filters: tags,
  //     k_limit: k * 3  // Get more, then filter and boost
  //   })

  return []
}

/**
 * Detect emotional intensity from user input
 * Returns 0.0-1.0 score based on emotional language
 */
function detectEmotionalIntensity(userInput: string): number {
  if (!userInput) return 0

  const lower = userInput.toLowerCase()

  // High-intensity emotional words
  const highIntensity = [
    'devastated', 'traumatized', 'crushed', 'destroyed', 'unbearable',
    'horrible', 'terrible', 'awful', 'heartbroken', 'shattered'
  ]

  // Medium-intensity emotional words
  const mediumIntensity = [
    'hurt', 'hurts', 'pain', 'painful', 'sad', 'worry', 'worried',
    'anxious', 'scared', 'afraid', 'angry', 'frustrated', 'upset'
  ]

  // Count matches
  let score = 0.0

  for (const word of highIntensity) {
    if (lower.includes(word)) score += 0.4
  }

  for (const word of mediumIntensity) {
    if (lower.includes(word)) score += 0.2
  }

  return Math.min(1.0, score)  // Cap at 1.0
}

/**
 * Filter retrieved results to approved only and boost by steward + phase + coaching + refinement tags
 */
function filterAndBoostResults(
  results: RetrievalResult[],
  currentPhase: string,
  userSaidClosure: boolean = false,
  userInput?: string
): RetrievalResult[] {
  // Filter to approved status only
  const approved = results.filter(r => r.status === 'approved')

  // Detect boundary phrases ("no", "not now", "I'm good")
  const userSetBoundary = userInput && userInput.trim().toLowerCase().match(/^(no|not now|i'?m good)\b/)

  // Detect emotional intensity
  const emotionalIntensity = userInput ? detectEmotionalIntensity(userInput) : 0

  // Boost scores based on steward, phase match, coaching feedback, and new refinement tags
  const boosted = approved.map(r => {
    let bonus = 0

    // Steward boost
    if (r.steward === 'Trina') bonus += 0.15
    else if (r.steward === 'admin') bonus += 0.08

    // Phase match boost
    if (r.phase === currentPhase) bonus += 0.10

    // Coaching feedback boost - prioritize real-world feedback
    if (r.tags && r.tags.includes('coaching')) {
      bonus += 0.08
      console.log(`📚 Coaching boost applied: ${r.id.substring(0, 8)}...`)
    }

    // NEW: Containment boost when user signals closure
    if (userSaidClosure && r.tags && r.tags.includes('containment')) {
      bonus += 0.10
      console.log(`🔒 Containment boost applied: ${r.id.substring(0, 8)}...`)
    }

    // NEW: Boundary containment boost when user declines exploration
    if (userSetBoundary && r.tags && r.tags.includes('containment')) {
      bonus += 0.15
      console.log(`🛑 Boundary containment boost applied: ${r.id.substring(0, 8)}...`)
    }

    // NEW: Closure-and-ready bridge boost - prioritize transition to meaning when user says "no" after depth
    if (userInput && userInput.trim().toLowerCase() === 'no' && r.tags && r.tags.includes('closure_and_ready')) {
      bonus += 0.15
      console.log(`🌉 Closure-and-ready bridge boost applied: ${r.id.substring(0, 8)}...`)
    }

    // NEW: Emotional intensity containment boost
    if (emotionalIntensity >= 0.75 && r.tags && r.tags.includes('containment')) {
      bonus += 0.10
      console.log(`💔 Emotional intensity containment boost applied: ${r.id.substring(0, 8)}... (intensity: ${emotionalIntensity.toFixed(2)})`)
    }

    // NEW: Phase transition bridge boost when moving issue → feelings
    if (currentPhase === 'feelings' && r.tags && r.tags.includes('phase_transition')) {
      bonus += 0.06
      console.log(`🌉 Phase transition boost applied: ${r.id.substring(0, 8)}...`)
    }

    return {
      ...r,
      score: r.score + bonus,
      originalScore: r.score
    }
  })

  // Sort by boosted score
  return boosted.sort((a, b) => b.score - a.score)
}

/**
 * Compose system prompt with governance and retrieved context
 * Now uses the shared governance module
 */
function composeSystemPrompt(
  phase: string,
  phaseCfg: PhaseCfg,
  retrievedContext: RetrievalResult[]
): string {
  return composeGovernancePrompt(
    {
      phase,
      substate: phaseCfg.substate_order?.[0],
      substateOrder: phaseCfg.substate_order
    },
    retrievedContext
  )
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

    const body = await req.json()
    const {
      userInput,
      currentPhase,
      flowState,
      sessionId,
      chatVersion,
      model,
      temperature,
      max_tokens
    } = body

    // Load version config and validate parameters
    const { versionConfig, validatedParams } = await loadAndValidateVersion(
      chatVersion || 3,
      { model, temperature, max_tokens },
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    console.log('🔒 Backend validation:', {
      version: versionConfig.version,
      validatedParams
    })

    // Load flow configuration from database
    const flowCfg = await loadFlowConfig(supabaseClient)

    // Map currentPhase to config key (handle both formats)
    const phaseKey = currentPhase.startsWith('phase_')
      ? currentPhase.replace('phase_', ['issue', 'feelings', 'why', 'perspective', 'options', 'choose', 'message'][parseInt(currentPhase.split('_')[1]) - 1] || 'issue')
      : currentPhase

    // Telemetry: Warn if non-canonical phase key detected
    if (phaseKey && phaseKey !== canonicalPhaseKey(phaseKey)) {
      console.warn(`⚠️  Non-canonical phase key detected: '${phaseKey}' → canonical: '${canonicalPhaseKey(phaseKey)}'`)
    }

    const phaseCfg = flowCfg[phaseKey]

    if (!phaseCfg) {
      throw new Error(`Unknown phase: ${phaseKey}`)
    }

    if (!phaseCfg.enabled) {
      throw new Error(`Phase ${phaseKey} is currently disabled`)
    }

    console.log(`🌊 Flow Engine v3 - Phase: ${phaseKey} (readiness threshold: ${phaseCfg.min_readiness_to_advance})`)

    // Track reprompt count
    const repromptCount = flowState?.repromptCount || 0

    // ==================================================================
    // PHASE 7 SPECIAL HANDLING (Keep existing Phase 7 logic)
    // ==================================================================

    // Track previous phase for change detection
    const prevPhase = flowState?.phase || null

    if (phaseKey === 'message') {
      const phase7State = flowState?.phase7 as Phase7Context || {}
      const substate: Phase7Substate = (flowState?.substate as Phase7Substate) || 'integrate'

      console.log(`🎨 Phase 7 substate: ${substate}`)

      // Extract user's language from earlier phases
      if (!phase7State.userLanguage) {
        phase7State.userLanguage = extractUserLanguage(flowState?.context || {})
      }

      // Retrieval with Phase 7 filters
      const tags = ['phase7', phaseKey]
      if (substate) tags.push(substate)

      const retrieved = await retrieveContext(
        supabaseClient,
        userInput,
        phaseKey,
        tags,
        5
      )

      const curated = filterAndBoostResults(retrieved, phaseKey, false, userInput)

      console.log(`📚 Retrieved ${curated.length} approved items for Phase 7`)

      // Analyze signals for Deep Think Mode
      const signals: Phase7Signals = {
        emotionLevel: flowState?.emotionLevel || 0,
        complexity: flowState?.complexity || 0
      }

      // Deep Think Mode hook
      if (substate === 'option' && phaseCfg.allow_deepthink && shouldEnterDeepThink(signals)) {
        console.log('🤔 High emotion/complexity detected - offering Deep Think Mode')

        const userChoseDeepThink = userInput.toLowerCase().includes('deep think') ||
          userInput.toLowerCase().includes('pause') ||
          userInput.toLowerCase().includes('human insight')

        if (userChoseDeepThink) {
          await supabaseClient.from('aligned_insights_queue').insert({
            session_id: sessionId,
            due_at: new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString(),
            payload: {
              reason: 'phase7_deepthink',
              snapshot: flowState,
              userInput
            }
          })

          console.log('⏸️ Deep Think Mode activated - session paused')

          const phase_changed = prevPhase && prevPhase !== phaseKey

          const response = {
            content: generateContainmentMessage({ chosenOption: 'deepthink' }),
            phase: phaseKey,
            current_phase: phaseKey,
            phase_number: phaseCfg.phase_number,
            phase_key: phaseKey,
            phase_header: phaseCfg.phase_header,
            advance_reason: 'none',
            substate: 'deepthink',
            phase_label: getPhaseLabel(phaseKey, flowCfg),
            phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
            phase_changed,
            next_phase_hint: null,
            mode: 'deepthink_pending',
            decision: 'offer_deepthink',
            phase_advanced: false,
            retrieved_ids: curated.map(r => ({
              source: r.source,
              id: r.id,
              score: r.score,
              steward: r.steward,
              status: r.status
            }))
          }

          await supabaseClient.from('conversation_traces').insert({
            session_id: sessionId,
            turn_index: flowState?.conversationHistory?.length || 0,
            phase: phaseKey,
            substate: 'deepthink',
            phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
            user_input: userInput,
            ai_response: response.content,
            decision: 'offer_deepthink',
            retrieved_ids: response.retrieved_ids,
            model: validatedParams.model,
            temperature: validatedParams.temperature,
            max_output_tokens: validatedParams.max_tokens
          })

          return new Response(
            JSON.stringify(response),
            {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
              status: 200,
            }
          )
        }

        // Offer Deep Think option
        const offerMessage = "This feels important and complex. I can offer three paths:\n\n" +
          "1. **Outward**: Co-create a listener-ready message for your co-parent or child\n" +
          "2. **Inward**: Develop a personal mantra or anchor for yourself\n" +
          "3. **Deep Think**: Pause for 48 hours and receive a human-crafted Aligned Insight\n\n" +
          "Which feels right for you?"

        const phase_changed = prevPhase && prevPhase !== phaseKey

        const response = {
          content: offerMessage,
          phase: phaseKey,
          current_phase: phaseKey,
          phase_number: phaseCfg.phase_number,
          phase_key: phaseKey,
          phase_header: phaseCfg.phase_header,
          advance_reason: 'none',
          substate: 'option',
          phase_label: getPhaseLabel(phaseKey, flowCfg),
          phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
          phase_changed,
          next_phase_hint: null,
          decision: 'offer_deepthink',
          phase_advanced: false,
          retrieved_ids: curated.map(r => ({
            source: r.source,
            id: r.id,
            score: r.score,
            steward: r.steward,
            status: r.status
          }))
        }

        await supabaseClient.from('conversation_traces').insert({
          session_id: sessionId,
          turn_index: flowState?.conversationHistory?.length || 0,
          phase: phaseKey,
          substate: 'option',
          phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
          user_input: userInput,
          ai_response: response.content,
          decision: 'offer_deepthink',
          retrieved_ids: response.retrieved_ids,
          model: validatedParams.model,
          temperature: validatedParams.temperature,
          max_output_tokens: validatedParams.max_tokens
        })

        return new Response(
          JSON.stringify(response),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 200,
          }
        )
      }

      // Compose system prompt for Phase 7
      const systemPrompt = composeSystemPrompt(phaseKey, phaseCfg, curated)

      // Call OpenAI
      console.log('🤖 Calling OpenAI for Phase 7 co-creation...')

      const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: validatedParams.model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...((flowState?.conversationHistory || []).map((msg: any) => ({
              role: msg.role,
              content: msg.content
            }))),
            { role: 'user', content: userInput }
          ],
          temperature: validatedParams.temperature,
          max_tokens: validatedParams.max_tokens,
          response_format: { type: "json_object" }
        })
      })

      if (!openaiResponse.ok) {
        throw new Error(`OpenAI API error: ${openaiResponse.status}`)
      }

      const openaiData = await openaiResponse.json()
      const rawResponse = openaiData.choices[0]?.message?.content || '{}'

      let aiResponse
      try {
        aiResponse = JSON.parse(rawResponse)
      } catch (e) {
        console.error('Failed to parse AI response:', e)
        aiResponse = {
          content: "Let's continue...",
          readiness: 0.5
        }
      }

      // Determine next substate
      const nextSubstate = getNextSubstate(substate, phaseCfg)

      // Check if Phase 7 is complete (all substates done)
      const phase7Complete = !nextSubstate
      const targetPhase = phase7Complete ? phaseCfg.next_phase : phaseKey
      const phase_changed = phase7Complete && prevPhase !== targetPhase

      const response = {
        content: aiResponse.content || '',
        phase: phaseKey,
        current_phase: targetPhase,
        phase_number: phaseCfg.phase_number,
        phase_key: phaseKey,
        phase_header: phaseCfg.phase_header,
        advance_reason: phase7Complete ? 'phase7_complete' : 'none',
        substate: nextSubstate,
        phase_label: getPhaseLabel(targetPhase, flowCfg),
        phase_emoji: getPhaseEmoji(targetPhase, flowCfg),
        phase_changed,
        next_phase_hint: phase7Complete ? null : phaseCfg.next_phase,
        phase_advanced: phase7Complete,
        readiness: aiResponse.readiness || 0.8,
        signals: aiResponse.signals || {},
        retrieved_ids: curated.map(r => ({
          source: r.source,
          id: r.id,
          score: r.score,
          steward: r.steward,
          status: r.status
        })),
        flow_state: {
          ...flowState,
          phase: targetPhase,
          substate: nextSubstate,
          phase7: {
            ...phase7State,
            lastSubstate: substate
          }
        }
      }

      await supabaseClient.from('conversation_traces').insert({
        session_id: sessionId,
        turn_index: flowState?.conversationHistory?.length || 0,
        phase: phaseKey,
        substate,
        phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
        user_input: userInput,
        ai_response: response.content,
        readiness: response.readiness,
        phase_advanced: phase7Complete,
        next_phase: phase7Complete ? phaseCfg.next_phase : phaseKey,
        retrieved_ids: response.retrieved_ids,
        model: validatedParams.model,
        temperature: validatedParams.temperature,
        max_output_tokens: validatedParams.max_tokens,
        metadata: {
          signals,
          phase7_context: phase7State
        }
      })

      return new Response(
        JSON.stringify(response),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    }

    // ==================================================================
    // PHASES 1-6 HANDLING - v3.1 HYBRID (AI-LED, DB-GUIDED)
    // ==================================================================

    // Calculate depth score
    const turnsInPhase = (flowState?.conversationHistory || []).filter(
      (m: any) => m.role === 'user' && m.phase === phaseKey
    ).length

    // Extract nudge state for adaptive prompting
    const nudgeLevel = flowState?.nudge_level?.[phaseKey] ?? 0
    const lastUsedIds = flowState?.last_used_snippet_ids ?? []

    const depthScore = scoreDepth({
      turnsInPhase,
      userInput,
      conversationHistory: flowState?.conversationHistory || [],
      currentPhase: phaseKey,
      validationKeywords: phaseCfg.validation_keywords
    })

    console.log(`📊 Depth: ${depthScore.toFixed(2)} | Turns in phase: ${turnsInPhase}`)
    console.log(`🎯 Nudge: level=${nudgeLevel} turns=${turnsInPhase}`)

    // Get prompt strategy (opening/shallow/deep)
    const promptStrategy = getPromptStrategy(depthScore)

    console.log(`📋 Strategy: ${promptStrategy.level} (${promptStrategy.usePrompt})`)

    // ==================================================================
    // PHASE 1 & 2 SPECIAL HANDLING - Bridge vs Nudge Separation
    // ==================================================================

    let phaseMemory = flowState?.phase_memory || {}
    let useBridgePrompt = false
    let selectedFamily = null

    if (phaseKey === 'issue') {
      // Phase 1: ALWAYS use containment on Turn 1, then check for bridge signals
      const emotionDetection = detectEmotionalLanguage(userInput)

      // CRITICAL: Turn 1 in Phase 1 must ALWAYS be containment (p1_contain)
      // Only consider bridge on Turn 2+ when emotional language is present
      if (turnsInPhase === 0) {
        // First turn in Phase 1 - ALWAYS contain, never bridge
        selectedFamily = 'p1_contain'
        console.log(`🌿 Phase 1 Turn 1: Using containment (p1_contain)`)

        // Store issue summary for phase memory
        if (!phaseMemory.issue) {
          phaseMemory.issue = {
            oneLine: userInput.slice(0, 200),
            emotionCategory: emotionDetection.emotionCategory
          }
        }
      } else if (emotionDetection.hasEmotionalLanguage && turnsInPhase >= 2) {
        // Turn 2+: User has shown emotional language - use bridge prompt
        useBridgePrompt = true
        selectedFamily = 'bridge_issue_to_feelings'
        console.log(`🌉 Phase 1 Bridge detected (Turn ${turnsInPhase + 1}): emotion=${emotionDetection.emotionCategory}, words=[${emotionDetection.matchedWords.join(', ')}]`)
      } else {
        // Turn 2+: Stay in Phase 1 - use nudge prompts based on tier
        const tierFamilies = [
          'p1_grounding_recap',   // Tier 0: Grounding
          'p1_distill_choices',   // Tier 1: Distillation
          'p1_sentence_stem',     // Tier 2: Sentence stems
          'issue_deepen_tier_0'   // Tier 3: Deepen
        ]
        selectedFamily = tierFamilies[Math.min(nudgeLevel, tierFamilies.length - 1)]
        console.log(`🎯 Phase 1 Nudge (Turn ${turnsInPhase + 1}): tier=${nudgeLevel}, family=${selectedFamily}`)
      }
    } else if (phaseKey === 'feelings') {
      // Phase 2: Check if ready for Phase 2→3 bridge
      const hasNamedFeeling = /\b(angry|hurt|sad|scared|anxious|frustrated|worried|afraid)\b/i.test(userInput)
      const hasPurposeLanguage = /\b(for (my|our) (kid|child|son|daughter)|because|matters|important|care)\b/i.test(userInput)

      if (hasPurposeLanguage && turnsInPhase >= 2) {
        // User naturally moved into "why it matters" - use bridge prompt
        useBridgePrompt = true
        selectedFamily = 'bridge_feelings_to_why'
        console.log(`🌉 Phase 2 Bridge detected: purpose language found`)

        // Store feelings summary for phase memory
        if (!phaseMemory.feelings) {
          phaseMemory.feelings = {
            namedEmotion: hasNamedFeeling ? userInput.match(/\b(angry|hurt|sad|scared|anxious|frustrated|worried|afraid)\b/i)?.[0] : 'emotion',
            intensity: detectEmotionalIntensity(userInput)
          }
        }
      } else {
        // Stay in Phase 2 - use tier-based emotional exploration
        const tierFamilies = [
          'p2_feel_tier_0',   // Tier 0: Name the feeling
          'p2_feel_tier_1',   // Tier 1: Locate in body
          'p2_feel_tier_2',   // Tier 2: Differentiate emotions
          'p2_feel_tier_3'    // Tier 3: Scale and name precisely
        ]
        selectedFamily = tierFamilies[Math.min(nudgeLevel, tierFamilies.length - 1)]
        console.log(`🎯 Phase 2 Nudge: tier=${nudgeLevel}, family=${selectedFamily}`)
      }
    }

    // Retrieve prompts by family if Phase 1 or 2
    let guidance
    if ((phaseKey === 'issue' || phaseKey === 'feelings') && selectedFamily) {
      const familyPrompts = await retrievePromptsByFamily(
        supabaseClient,
        phaseKey,
        selectedFamily,
        3,  // Get 3 variants
        lastUsedIds
      )

      if (familyPrompts.length > 0) {
        guidance = {
          bullets: familyPrompts.map(p => p.content),
          retrieved_ids: familyPrompts.map(p => p.id),
          tags_used: [selectedFamily, ...familyPrompts[0]?.tags || []],
          source: 'database'
        }
        console.log(`✅ Retrieved ${familyPrompts.length} prompts from family: ${selectedFamily}`)
      } else {
        // Fallback to standard guidance retrieval
        guidance = await retrieveGuidanceBullets(
          supabaseClient,
          phaseKey,
          depthScore,
          nudgeLevel,
          lastUsedIds
        )
      }
    } else {
      // Standard guidance retrieval for other phases
      guidance = await retrieveGuidanceBullets(
        supabaseClient,
        phaseKey,
        depthScore,
        nudgeLevel,
        lastUsedIds
      )
    }

    console.log(`💡 Guidance bullets: ${guidance.bullets.length} (source: ${guidance.source || 'database'})`)

    // ==================================================================
    // PHASE 1 TURN 1 BYPASS: Return database prompt directly (no OpenAI)
    // ==================================================================

    if (phaseKey === 'issue' && turnsInPhase === 0 && guidance.bullets.length > 0) {
      // Phase 1, Turn 1: Return containment prompt directly from database
      // This GUARANTEES proper containment without relying on OpenAI to follow instructions

      const selectedPrompt = guidance.bullets[0] // Use first prompt from p1_contain family

      console.log('🌿 Phase 1 Turn 1: Bypassing OpenAI, using database prompt directly')
      console.log(`Selected prompt: "${selectedPrompt}"`)

      const response = {
        content: selectedPrompt,
        phase: phaseKey,
        current_phase: phaseKey,
        phase_number: phaseCfg.phase_number,
        phase_key: phaseKey,
        phase_header: phaseCfg.phase_header,
        advance_reason: 'none',
        phase_label: getPhaseLabel(phaseKey, flowCfg),
        phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
        phase_changed: false,
        next_phase_hint: phaseCfg.next_phase,
        phase_advanced: false,
        readiness: 0.3, // Low readiness on Turn 1
        signals: {
          depth_score: 0.1,
          validation_keywords_detected: [],
          prompt_strategy: 'containment',
          bypassed_openai: true
        },
        flow_state: {
          ...flowState,
          phase: phaseKey,
          readiness: 0.3,
          depth_score: 0.1,
          repromptCount: 0,
          nudge_level: {
            ...(flowState?.nudge_level || {}),
            [phaseKey]: 0
          },
          last_used_snippet_ids: guidance.retrieved_ids,
          phase_memory: phaseMemory,
          bridge_used: false,
          selected_family: selectedFamily
        }
      }

      // Log to conversation traces
      await supabaseClient.from('conversation_traces').insert({
        session_id: sessionId,
        turn_index: 0,
        phase: phaseKey,
        phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
        user_input: userInput,
        ai_response: selectedPrompt,
        readiness: 0.3,
        phase_advanced: false,
        next_phase: phaseKey,
        model: 'database-direct',
        metadata: {
          mode: 'phase1_turn1_bypass',
          bypassed_openai: true,
          prompt_family: selectedFamily,
          guidance_bullets: guidance.bullets,
          phase_memory: phaseMemory
        }
      })

      return new Response(
        JSON.stringify(response),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    }

    // ==================================================================
    // STANDARD OPENAI FLOW (Phase 1 Turn 2+, all other phases)
    // ==================================================================

    // Compose hybrid system prompt with database governance + guidance bullets
    const systemPrompt = composeGovernancePrompt(
      { phase: phaseKey },
      guidance.bullets.map((bullet, idx) => ({
        content: bullet,
        source: 'v3_vector.flows',
        score: 1.0 - (idx * 0.1)
      })),
      phaseCfg.response_guidance  // REQUIRED: Database governance from phase_prompts table
    )

    // Call OpenAI with hybrid system prompt
    console.log('🤖 Calling OpenAI (v3.1 Hybrid)...')

    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: validatedParams.model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...((flowState?.conversationHistory || []).map((msg: any) => ({
            role: msg.role,
            content: msg.content
          }))),
          { role: 'user', content: userInput }
        ],
        temperature: validatedParams.temperature,
        max_tokens: validatedParams.max_tokens,
        response_format: { type: "json_object" }
      })
    })

    if (!openaiResponse.ok) {
      throw new Error(`OpenAI API error: ${openaiResponse.status}`)
    }

    const openaiData = await openaiResponse.json()
    const rawResponse = openaiData.choices[0]?.message?.content || '{}'

    let aiResponse
    try {
      aiResponse = JSON.parse(rawResponse)
    } catch (e) {
      console.error('Failed to parse AI response:', e)
      aiResponse = {
        content: "Let's continue exploring this together...",
        readiness: 0.3,
        signals: {}
      }
    }

    // Detect validation keywords in user input
    const keywordCheck = detectValidationKeywords(
      userInput,
      phaseCfg.validation_keywords || []
    )

    console.log(`🔑 Keywords detected: ${keywordCheck.detected.join(', ') || 'none'}`)

    // Calculate final readiness (depth + keyword boost)
    let readiness = depthScore
    if (keywordCheck.met) {
      readiness = Math.min(1.0, readiness + 0.2)
    }

    // Check if ready to advance
    const forceAdvance = shouldForceAdvance(repromptCount, phaseCfg)
    const advanceDecision = readyToAdvance(
      readiness,
      keywordCheck.met,
      phaseCfg.min_readiness_to_advance
    )
    const phaseAdvanced = advanceDecision.canAdvance || forceAdvance
    const advanceReason = forceAdvance ? 'force_advance' : advanceDecision.reason

    const nextPhase = phaseAdvanced ? phaseCfg.next_phase : phaseKey
    const phase_changed = prevPhase && prevPhase !== nextPhase

    console.log(`📊 Readiness: ${readiness.toFixed(2)} | Threshold: ${phaseCfg.min_readiness_to_advance} | Advance: ${phaseAdvanced ? 'YES' : 'NO'} | Reason: ${advanceReason}`)

    // Add details log for debugging
    if (!keywordCheck.met && readiness < phaseCfg.min_readiness_to_advance) {
      console.log(`   Details: depth=${depthScore.toFixed(2)} < ${phaseCfg.min_readiness_to_advance} or keywords=false`)
    }

    // Phase jump detection
    const turnCount = flowState?.conversationHistory?.length || 0
    const isEarlyPhaseJump = phase_changed && turnCount <= 2
    if (isEarlyPhaseJump) {
      console.log(`⚡ Early phase jump detected (hybrid): ${phaseKey} → ${nextPhase} at turn ${turnCount}`)
    }

    const response = {
      content: aiResponse.content || '',
      phase: phaseKey,
      current_phase: nextPhase,
      phase_number: phaseCfg.phase_number,
      phase_key: phaseKey,
      phase_header: phaseCfg.phase_header,
      advance_reason: advanceReason,
      phase_label: getPhaseLabel(nextPhase, flowCfg),
      phase_emoji: getPhaseEmoji(nextPhase, flowCfg),
      phase_changed,
      next_phase_hint: phaseAdvanced ? null : phaseCfg.next_phase,
      phase_advanced: phaseAdvanced,
      readiness,
      signals: {
        ...aiResponse.signals,
        depth_score: depthScore,
        validation_keywords_detected: keywordCheck.detected,
        prompt_strategy: promptStrategy.level
      },
      force_advanced: forceAdvance,
      flow_state: {
        ...flowState,
        phase: nextPhase,
        readiness,
        depth_score: depthScore,
        repromptCount: phaseAdvanced ? 0 : repromptCount + 1,
        // Update nudge tracking
        nudge_level: {
          ...(flowState?.nudge_level || {}),
          [phaseKey]: phaseAdvanced ? 0 : Math.min(3, nudgeLevel + 1)
        },
        last_used_snippet_ids: [...lastUsedIds, ...guidance.retrieved_ids].slice(-10),
        // Phase memory for Phase 1 & 2
        phase_memory: phaseMemory,
        // Bridge detection metadata
        bridge_used: useBridgePrompt,
        selected_family: selectedFamily
      }
    }

    // Write trace with v3.1 hybrid metadata
    await supabaseClient.from('conversation_traces').insert({
      session_id: sessionId,
      turn_index: flowState?.conversationHistory?.length || 0,
      phase: phaseKey,
      phase_emoji: getPhaseEmoji(phaseKey, flowCfg),
      user_input: userInput,
      ai_response: response.content,
      readiness,
      phase_advanced: phaseAdvanced,
      next_phase: nextPhase,
      force_advanced: forceAdvance,
      reprompt_count: repromptCount,
      retrieved_ids: guidance.retrieved_ids.map(id => ({
        id,
        source: 'v3_flows_guidance'
      })),
      model: validatedParams.model,
      temperature: validatedParams.temperature,
      max_output_tokens: validatedParams.max_tokens,
      metadata: {
        mode: 'hybrid',  // v3.1 hybrid identifier
        depth: depthScore,
        prompt_strategy: promptStrategy.level,
        guidance_bullets: guidance.bullets,
        validation_keywords_met: keywordCheck.met,
        keywords_detected: keywordCheck.detected,
        tags_used: guidance.tags_used,
        advance_reason: advanceReason,
        // Phase 1-2 bridge/nudge tracking
        ...(selectedFamily ? {
          prompt_family: selectedFamily,
          bridge_used: useBridgePrompt,
          phase_memory: phaseMemory
        } : {}),
        ...(isEarlyPhaseJump ? {
          phase_jump: {
            from: phaseKey,
            to: nextPhase,
            turn_count: turnCount
          }
        } : {})
      }
    })

    return new Response(
      JSON.stringify(response),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('❌ Error in flow engine v3:', error)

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
