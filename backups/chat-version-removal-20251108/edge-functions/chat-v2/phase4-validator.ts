/**
 * Phase 4 Validator
 *
 * Guide the flow: Limit Phase 4 to 2-3 turns maximum
 *
 * Phase 4 Flow:
 * Turn 1: User attempts perspective-taking
 * Turn 2: AI explores naturally (if needed)
 * Turn 3: Force distillation and advance to Phase 5
 */

export interface Phase4ValidationResult {
  shouldGenerate: boolean
  forceAction?: 'force_distillation_and_advance'
  reason?: string
  capturedPerspective?: string
}

/**
 * Validates Phase 4 prerequisites before allowing AI generation
 * Uses turn counting to guide the flow
 */
export function validatePhase4Prerequisites(
  context: any,
  userMessage: string
): Phase4ValidationResult {
  const phase4State = {
    turn_count: context.phase4_turn_count || 0,
    distillation_given: context.phase4_distillation_given || false,
    coparent_perspective: context.coparent_perspective || null,
  }

  console.log('[Phase 4 Validator] Current state:', phase4State)
  console.log('[Phase 4 Validator] User message:', userMessage)
  console.log('[Phase 4 Validator] Turn count:', phase4State.turn_count)

  // CHECKPOINT 1: After turn 2, distill and advance
  // Guide the flow: Turn 1 = first attempt, Turn 2 = explore if needed, Turn 3 = distill
  if (phase4State.turn_count >= 2 && !phase4State.distillation_given) {
    console.log('[Phase 4 Validator] CHECKPOINT 1: Turn 2+ response - time to distill')
    console.log(`[Phase 4 Validator] Turn count: ${phase4State.turn_count}`)

    return {
      shouldGenerate: false,
      forceAction: 'force_distillation_and_advance',
      reason: 'Turn 2+ reached - guide to distillation and Phase 5',
      capturedPerspective: phase4State.coparent_perspective || userMessage,
    }
  }

  // CHECKPOINT 2: Turn limit failsafe (4 exchanges max)
  if (phase4State.turn_count >= 4 && !phase4State.distillation_given) {
    console.log('[Phase 4 Validator] CHECKPOINT 2: Turn limit reached (4 exchanges)')
    console.log('[Phase 4 Validator] Must distill and advance regardless')

    return {
      shouldGenerate: false,
      forceAction: 'force_distillation_and_advance',
      reason: 'Phase 4 turn limit reached (4 exchanges max)',
      capturedPerspective: phase4State.coparent_perspective || userMessage,
    }
  }

  // All checkpoints passed - allow AI generation
  console.log('[Phase 4 Validator] All checkpoints passed, allowing AI generation')
  return {
    shouldGenerate: true,
  }
}

/**
 * Detects forbidden exploratory reprompts in Phase 4 Turn 2
 */
export function detectForbiddenPhase4Reprompts(
  aiResponse: string,
  phase4State: any
): { violated: boolean; phrases: string[] } {
  // Only check if we're in Turn 2 (user has responded but validation not given)
  if (!phase4State.user_provided_perspective || phase4State.validation_given) {
    return { violated: false, phrases: [] }
  }

  const forbiddenReprompts = [
    "what do you think your co-parent needs most right now",
    "what might be underneath their behavior or decisions",
    "even if you don't agree, can you see what might be motivating",
    "how do you think your co-parent might be feeling",
    "what might be motivating your co-parent's choices",
    "how might this look from a third side",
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
 * Detects generic/canned validation phrases that don't build from user's words
 */
export function detectGenericValidation(
  aiResponse: string,
  userPerspective: string
): { isGeneric: boolean; reasons: string[] } {
  const genericPhrases = [
    "need for balance",
    "need for security",
    "need for autonomy",
    "feeling overwhelmed", // Only if user didn't mention overwhelm
    "need for support",
    "need for stability",
  ]

  const lowerResponse = aiResponse.toLowerCase()
  const lowerUser = userPerspective.toLowerCase()
  const reasons: string[] = []

  for (const phrase of genericPhrases) {
    if (lowerResponse.includes(phrase)) {
      // Check if it's actually built from user's words
      const userMentionedRelated =
        (phrase.includes("overwhelm") && (lowerUser.includes("overwhelm") || lowerUser.includes("busy") || lowerUser.includes("stressed"))) ||
        (phrase.includes("balance") && lowerUser.includes("balance")) ||
        (phrase.includes("security") && lowerUser.includes("secur")) ||
        (phrase.includes("autonomy") && lowerUser.includes("autonom"))

      if (!userMentionedRelated) {
        reasons.push(`Generic phrase "${phrase}" not built from user's words`)
      }
    }
  }

  return {
    isGeneric: reasons.length > 0,
    reasons,
  }
}

/**
 * Log Phase 4 violation for monitoring
 */
export function logPhase4Violation(
  sessionId: string,
  violation: string,
  aiResponse: string,
  phase4State: any
) {
  console.error('[PHASE 4 VIOLATION DETECTED]', {
    sessionId,
    violation,
    aiResponse: aiResponse.substring(0, 200),
    phase4State,
    timestamp: new Date().toISOString(),
  })
}

/**
 * Detects if user is acknowledging Phase 4 validation
 */
export function detectPhase4Acknowledgment(userMessage: string): boolean {
  const acknowledgmentPatterns = [
    /^yes$/i,
    /^yeah$/i,
    /^yep$/i,
    /^maybe$/i,
    /^i suppose$/i,
    /^i guess$/i,
    /^that's right$/i,
    /^exactly$/i,
    /^that feels possible$/i,
    /^i hadn't thought/i,
    /does feel possible/i,
    /that makes sense/i,
  ]

  const trimmed = userMessage.trim()

  return acknowledgmentPatterns.some((pattern) => pattern.test(trimmed))
}

/**
 * Detects if user is pushing back on validation
 */
export function detectPhase4Pushback(userMessage: string): boolean {
  const pushbackPatterns = [
    /not what i said/i,
    /that's not it/i,
    /again not my words/i,
    /not really/i,
    /that doesn't sound right/i,
  ]

  const trimmed = userMessage.trim()

  return pushbackPatterns.some((pattern) => pattern.test(trimmed))
}
