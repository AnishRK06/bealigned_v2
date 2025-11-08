/**
 * Phase 5 Validator
 *
 * Code-enforced validation to ensure Phase 5 2-turn flow cannot be violated
 *
 * Phase 5 Flow:
 * Turn 1: Ask ONE question about child's perspective
 * Turn 2: VALIDATE what user said + ask "Does that resonate?"
 * Turn 3: Advance to Phase 6 (after user acknowledges)
 */

export interface Phase5ValidationResult {
  shouldGenerate: boolean
  forceAction?: 'generate_entry_question' | 'generate_validation'
  reason?: string
}

/**
 * Validates Phase 5 prerequisites before allowing AI generation
 * Enforces strict 2-turn validation flow
 */
export function validatePhase5Prerequisites(
  context: any,
  userMessage: string
): Phase5ValidationResult {
  const phase5State = {
    entry_question_asked: context.entry_question_asked || false,
    user_first_response_given: context.user_first_response_given || false,
    validation_given: context.validation_given || false,
    child_perspective_captured: context.child_perspective_captured || null,
  }

  console.log('[Phase 5 Validator] Current state:', phase5State)
  console.log('[Phase 5 Validator] User message:', userMessage)

  // CHECKPOINT 1: Entry question must be asked first
  if (!phase5State.entry_question_asked) {
    console.log('[Phase 5 Validator] CHECKPOINT 1 FAILED: Entry question not asked yet')
    return {
      shouldGenerate: false,
      forceAction: 'generate_entry_question',
      reason: 'Phase 5 requires entry question first',
    }
  }

  // CHECKPOINT 2: After user responds to entry question, MUST validate (not ask another question)
  if (
    phase5State.entry_question_asked &&
    phase5State.user_first_response_given &&
    !phase5State.validation_given
  ) {
    console.log('[Phase 5 Validator] CHECKPOINT 2 TRIGGERED: User responded, forcing validation')
    return {
      shouldGenerate: false,
      forceAction: 'generate_validation',
      reason: 'Phase 5 Turn 2 requires validation, not another exploratory question',
    }
  }

  // All checkpoints passed - allow AI generation
  console.log('[Phase 5 Validator] All checkpoints passed, allowing AI generation')
  return {
    shouldGenerate: true,
  }
}

/**
 * Detects forbidden exploratory reprompts in Phase 5 Turn 2
 */
export function detectForbiddenPhase5Reprompts(
  aiResponse: string,
  phase5State: any
): { violated: boolean; phrases: string[] } {
  // Only check if we're in Turn 2 (user has responded but validation not given)
  if (!phase5State.user_first_response_given || phase5State.validation_given) {
    return { violated: false, phrases: [] }
  }

  const forbiddenReprompts = [
    "what do you notice when you imagine it through your child's eyes",
    "what would your child hope you'd do",
    "what does your child need to feel safe",
    "how might your child be carrying this",
    "if your child could tell you what they're experiencing",
    "what might your child be noticing",
    "how do you think your child is feeling",
  ]

  const lowerResponse = aiResponse.toLowerCase()
  const violatedPhrases: string[] = []

  for (const phrase of forbiddenReprompts) {
    if (lowerResponse.includes(phrase)) {
      violatedPhrases.push(phrase)
    }
  }

  return {
    violated: violatedPhrases.length > 0,
    phrases: violatedPhrases,
  }
}

/**
 * Log Phase 5 violation for monitoring
 */
export function logPhase5Violation(
  sessionId: string,
  violation: string,
  aiResponse: string,
  phase5State: any
) {
  console.error('[PHASE 5 VIOLATION DETECTED]', {
    sessionId,
    violation,
    aiResponse: aiResponse.substring(0, 200),
    phase5State,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Detects if user is acknowledging Phase 5 validation
 */
export function detectPhase5Acknowledgment(userMessage: string): boolean {
  const acknowledgmentPatterns = [
    /^yes$/i,
    /^yeah$/i,
    /^yep$/i,
    /^that's right$/i,
    /^exactly$/i,
    /^that's what i want/i,
    /^that's true$/i,
    /^i think so$/i,
    /^it does$/i,
    /that resonates/i,
    /that feels true/i,
  ]

  const trimmed = userMessage.trim()

  return acknowledgmentPatterns.some((pattern) => pattern.test(trimmed))
}
