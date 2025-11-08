/**
 * Phase 2 Validator
 *
 * Code-enforced validation to ensure Phase 2 follows 3-step structure
 * and prevents silly exploratory questions after user confirms depth
 *
 * Phase 2 Flow:
 * Turn 1: Ask entry question about emotions
 * Turn 2: Offer depth probe (layering - "beneath anger, is there fear?")
 * Turn 3: If confirmed, distill + advance to Phase 3
 * Maximum: 5 turns
 */

export interface Phase2ValidationResult {
  shouldGenerate: boolean
  forceAction?: 'generate_entry_question' | 'force_distillation_and_advance'
  reason?: string
  capturedEmotions?: string
}

/**
 * Detects confirmation/closure signals in user response
 */
function detectConfirmationSignal(userMessage: string): boolean {
  const msg = userMessage.toLowerCase().trim()

  // Confirmation signals after depth probe
  const confirmationSignals = [
    'yes',
    'yeah',
    'yep',
    'yup',
    'exactly',
    'that\'s it',
    'thats it',
    'that\'s right',
    'correct',
  ]

  for (const signal of confirmationSignals) {
    if (msg === signal || msg.startsWith(signal + ' ') || msg.endsWith(' ' + signal)) {
      return true
    }
  }

  return false
}

/**
 * Validates Phase 2 prerequisites before allowing AI generation
 * Enforces 3-step structure and prevents loops
 */
export function validatePhase2Prerequisites(
  context: any,
  userMessage: string
): Phase2ValidationResult {
  const phase2State = {
    entry_question_asked: context.phase2_entry_question_asked || false,
    depth_probe_given: context.phase2_depth_probe_given || false,
    distillation_given: context.phase2_distillation_given || false,
    turn_count: context.phase2_turn_count || 0,
    emotions_named: context.emotions || null,
  }

  console.log('[Phase 2 Validator] Current state:', phase2State)
  console.log('[Phase 2 Validator] User message:', userMessage)
  console.log('[Phase 2 Validator] Turn count:', phase2State.turn_count)

  // CHECKPOINT 1: After turn 2, distill and advance
  // Guide the flow: Turn 1 = name emotions, Turn 2 = explore depth, Turn 3 = distill
  const wordCount = userMessage.trim().split(/\s+/).length
  if (phase2State.turn_count >= 2 && !phase2State.distillation_given) {
    console.log('[Phase 2 Validator] CHECKPOINT 1: Turn 2+ response - time to distill')
    console.log(`[Phase 2 Validator] Turn count: ${phase2State.turn_count}, Word count: ${wordCount}`)

    return {
      shouldGenerate: false,
      forceAction: 'force_distillation_and_advance',
      reason: 'Turn 2+ reached - guide to distillation and Phase 3',
      capturedEmotions: phase2State.emotions_named || userMessage,
    }
  }

  // CHECKPOINT 2: Turn limit failsafe (5 exchanges max)
  if (phase2State.turn_count >= 5 && !phase2State.distillation_given) {
    console.log('[Phase 2 Validator] CHECKPOINT 2: Turn limit reached (5 exchanges)')
    console.log('[Phase 2 Validator] Must distill and advance regardless')

    return {
      shouldGenerate: false,
      forceAction: 'force_distillation_and_advance',
      reason: 'Phase 2 turn limit reached (5 exchanges max)',
      capturedEmotions: phase2State.emotions_named || userMessage,
    }
  }

  // Allow normal generation
  console.log('[Phase 2 Validator] All checkpoints passed, allowing generation')
  return {
    shouldGenerate: true,
  }
}
