/**
 * Phase 3 Validator
 *
 * Code-enforced validation to ensure Phase 3 closure signals are honored
 * and love framing is applied before Phase 4
 *
 * Phase 3 Flow:
 * Turn 1: Ask initial why question
 * Turn 2: (Optional) Texture if brief OR Distill if detailed + attunement check-in
 * Turn 3: Honor closure signal + Love framing + Advance to Phase 4
 */

export interface Phase3ValidationResult {
  shouldGenerate: boolean
  forceAction?: 'generate_why_question' | 'generate_texturing_question' | 'generate_invitational_distillation' | 'force_distill_and_advance' | 'prevent_exploratory_loop'
  reason?: string
  capturedWhy?: string
}

/**
 * Detects closure signals in user response
 */
function detectClosureSignal(userMessage: string, context: any): boolean {
  const msg = userMessage.toLowerCase().trim()

  // Closure signals after attunement check-in
  const closureSignals = [
    'yes',
    'yeah',
    'yep',
    'that\'s it',
    'thats it',
    'that\'s all',
    'thats all',
    'nothing else',
    'i don\'t know what else',
    'no', // when asked "is there more"
    'nope',
    'i guess',
  ]

  // Check if user gave closure signal
  for (const signal of closureSignals) {
    if (msg === signal || msg.startsWith(signal + ' ') || msg.endsWith(' ' + signal)) {
      return true
    }
  }

  // Brief repetition after texturing = closure
  if (context.texturing_attempted && userMessage.length < 30) {
    return true
  }

  return false
}

/**
 * Validates Phase 3 prerequisites before allowing AI generation
 * Enforces closure honor and love framing requirements
 */
export function validatePhase3Prerequisites(
  context: any,
  userMessage: string
): Phase3ValidationResult {
  const phase3State = {
    why_question_asked: context.phase3_why_question_asked || false,
    user_provided_why: context.phase3_user_provided_why || false,
    attunement_offered: context.phase3_attunement_offered || false,
    user_closure_signal: context.phase3_user_closure_signal || false,
    love_framing_given: context.phase3_love_framing_given || false,
    texturing_attempted: context.phase3_texturing_attempted || false,
    why_statement: context.why || null,
    last_question: context.phase3_last_question || null,
    turn_count: context.phase3_turn_count || 0,
  }

  console.log('[Phase 3 Validator] Current state:', phase3State)
  console.log('[Phase 3 Validator] User message:', userMessage)
  console.log('[Phase 3 Validator] Turn count:', phase3State.turn_count)

  // CHECKPOINT 1: Detect closure signal after attunement check-in
  const isClosureSignal = detectClosureSignal(userMessage, phase3State)

  if (phase3State.attunement_offered && isClosureSignal) {
    console.log('[Phase 3 Validator] CHECKPOINT 1: CLOSURE SIGNAL DETECTED after attunement')
    console.log('[Phase 3 Validator] Must distill + love frame + advance to Phase 4')

    return {
      shouldGenerate: false,
      forceAction: 'force_distill_and_advance',
      reason: 'User gave closure signal - must honor by distilling and advancing',
      capturedWhy: phase3State.why_statement || userMessage,
    }
  }

  // CHECKPOINT 2: Prevent exploratory loop after closure
  if (phase3State.user_closure_signal && !phase3State.love_framing_given) {
    console.log('[Phase 3 Validator] CHECKPOINT 2: CLOSURE ALREADY GIVEN but no love framing yet')
    console.log('[Phase 3 Validator] Preventing exploratory questions, forcing distillation')

    return {
      shouldGenerate: false,
      forceAction: 'force_distill_and_advance',
      reason: 'User already showed closure - prevent exploratory loop',
      capturedWhy: phase3State.why_statement || context.why || userMessage,
    }
  }

  // CHECKPOINT 3: User confirmed invitational distillation - advance with love framing
  if (context.phase3_invitational_distillation_given && !phase3State.love_framing_given) {
    const isConfirmation = detectClosureSignal(userMessage, phase3State)

    if (isConfirmation) {
      console.log('[Phase 3 Validator] CHECKPOINT 3: User confirmed invitational distillation')
      console.log('[Phase 3 Validator] Must add love framing and advance to Phase 4')

      return {
        shouldGenerate: false,
        forceAction: 'force_distill_and_advance',
        reason: 'User confirmed invitational distillation - add love framing and advance',
        capturedWhy: phase3State.why_statement || context.why || userMessage,
      }
    }
  }

  // CHECKPOINT 4: Prevent entry question repetition after turn 1
  // After user responds to entry question, force either texturing or distillation
  const wordCount = userMessage.trim().split(/\s+/).length
  if (phase3State.turn_count === 1 &&
      !phase3State.texturing_attempted &&
      !phase3State.love_framing_given) {
    console.log('[Phase 3 Validator] CHECKPOINT 4: TURN 1 RESPONSE - preventing question repetition')
    console.log(`[Phase 3 Validator] Word count: ${wordCount}`)

    // Brief response (<10 words) → texture
    if (wordCount < 10) {
      console.log('[Phase 3 Validator] Brief response - forcing texturing question')
      return {
        shouldGenerate: false,
        forceAction: 'generate_texturing_question',
        reason: 'Turn 1 brief response - must texture, not repeat question',
        capturedWhy: userMessage,
      }
    } else {
      // Substantive response (≥10 words) → invitational distillation (stay in Phase 3)
      console.log('[Phase 3 Validator] Substantive response - forcing invitational distillation')
      return {
        shouldGenerate: false,
        forceAction: 'generate_invitational_distillation',
        reason: 'Turn 1 substantive response - must offer invitational distillation',
        capturedWhy: userMessage,
      }
    }
  }

  // CHECKPOINT 5: Turn limit enforcement (3 turns max)
  if (phase3State.turn_count >= 3 && !phase3State.love_framing_given) {
    console.log('[Phase 3 Validator] CHECKPOINT 5: TURN LIMIT REACHED (3 turns)')
    console.log('[Phase 3 Validator] Must force distillation and advance to Phase 4')

    return {
      shouldGenerate: false,
      forceAction: 'force_distill_and_advance',
      reason: 'Phase 3 turn limit reached (3 turns max) - forcing distillation',
      capturedWhy: phase3State.why_statement || userMessage,
    }
  }

  // CHECKPOINT 6: Texturing done, now distill
  if (phase3State.texturing_attempted &&
      phase3State.turn_count >= 2 &&
      !phase3State.love_framing_given) {
    console.log('[Phase 3 Validator] CHECKPOINT 6: TEXTURING COMPLETE')
    console.log('[Phase 3 Validator] Must distill and advance - no more questions')

    return {
      shouldGenerate: false,
      forceAction: 'force_distill_and_advance',
      reason: 'Texturing complete - must distill and advance to Phase 4',
      capturedWhy: phase3State.why_statement || userMessage,
    }
  }

  // Allow normal generation
  console.log('[Phase 3 Validator] All checkpoints passed, allowing generation')
  return {
    shouldGenerate: true,
  }
}

/**
 * Check if AI response is trying to ask exploratory question after closure
 */
export function detectExploratoryAfterClosure(
  aiResponse: string,
  context: any
): boolean {
  if (!context.phase3_user_closure_signal) {
    return false
  }

  // Check if AI is asking a question (not distilling)
  const hasQuestionMark = aiResponse.includes('?')
  const exploratoryPhrases = [
    'what would',
    'how might',
    'what are you hoping',
    'is there more',
    'what else',
    'can you tell me more',
    'what does that',
  ]

  const lowerResponse = aiResponse.toLowerCase()
  const hasExploratoryPhrase = exploratoryPhrases.some(phrase => lowerResponse.includes(phrase))

  if (hasQuestionMark && hasExploratoryPhrase) {
    console.log('[Phase 3 Validator] VIOLATION: Exploratory question detected after closure!')
    return true
  }

  return false
}

/**
 * Check if love framing is present in response
 */
export function hasLoveFraming(aiResponse: string): boolean {
  const loveFramingPhrases = [
    'doing this from love',
    'doing this out of love',
    'that\'s love',
    "that's love",
    'not pride',
    'not controlling',
    'not overreacting',
    'deep love',
    'protect',
  ]

  const lowerResponse = aiResponse.toLowerCase()
  return loveFramingPhrases.some(phrase => lowerResponse.includes(phrase))
}
