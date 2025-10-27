/**
 * Phase 3 Forced Actions
 *
 * Pre-written correct responses that override AI generation when violations detected
 * Ensures closure signals are honored and love framing is applied
 */

import { Phase3ValidationResult } from './phase3-validator.ts'

/**
 * Generate invitational distillation (stay in Phase 3 for user confirmation)
 */
export function generateInvitationalDistillation(
  validationResult: Phase3ValidationResult,
  context: any
): any {
  const userWhy = validationResult.capturedWhy || context.why || 'what you shared'

  // Extract key themes from their why
  const whySummary = extractWhySummary(userWhy, context)

  const response = {
    summary: 'Offering invitational distillation for user confirmation',
    next_prompt: `That's powerful. It sounds like what matters most is ${whySummary}. Does that capture your deeper why, or would you say it differently?`,
    readiness: 0.55,
    suggested_next_phase: null,
    reasoning: 'Offering invitational reading of their why - waiting for user confirmation',
    metadata: {
      phase3_invitational_distillation_given: true,
      phase3_last_question: `Does that capture your deeper why, or would you say it differently?`,
    },
  }

  console.log('[Phase 3 Forced Actions] Generated invitational distillation')
  return response
}

/**
 * Generate forced distillation + love framing + advance to Phase 4
 */
export function generateForcedDistillationAndAdvance(
  validationResult: Phase3ValidationResult,
  context: any
): any {
  const userWhy = validationResult.capturedWhy || context.why || 'what you shared'

  // Extract key themes from their why
  const whySummary = extractWhySummary(userWhy, context)

  const response = {
    summary: 'User gave closure signal - honoring with distillation + love framing + Phase 4 entry',
    messages: [
      {
        content: `Beautifully said. Your deeper why is ${whySummary}.\n\nYou're not doing this out of pride. You're doing it from love.`,
        metadata: {
          phase3_closure_honored: true,
          phase3_love_framing_given: true,
        }
      },
      {
        content: `🌊 **PHASE 4:** *STEP INTO YOUR CO-PARENT'S SHOES*\n\nIf your co-parent described this, how might they see it? Even if you don't agree — what do you imagine they were feeling or needing?`,
        metadata: {
          phase4_auto_advanced: true,
          isPhaseEntry: true,
        }
      }
    ],
    readiness: 0.75,
    suggested_next_phase: 'coparent',
    reasoning: 'Honored closure signal. Applied love framing. Advancing to Phase 4 in separate bubble.',
    metadata: {
      phase3_closure_honored: true,
      phase3_love_framing_given: true,
      forced_action: 'distill_and_advance',
      phase4_auto_advanced: true,
    },
  }

  console.log('[Phase 3 Forced Actions] Generated distillation + advance response')
  return response
}

/**
 * Extract summary of user's why for distillation
 */
function extractWhySummary(userWhy: string, context: any): string {
  const why = userWhy.toLowerCase()

  // Pattern matching for common themes
  if (why.includes('teeth') || why.includes('dental') || why.includes('brush')) {
    if (why.includes('problem') || why.includes('worse') || why.includes('more')) {
      return 'preventing further health problems for your son and ensuring his dental health is protected'
    }
    return 'ensuring your son\'s dental health and preventing issues'
  }

  if (why.includes('protect') && (why.includes('kid') || why.includes('child') || why.includes('son') || why.includes('daughter'))) {
    return 'protecting your child and ensuring their wellbeing'
  }

  if (why.includes('safe')) {
    return 'keeping your child safe and supported'
  }

  if (why.includes('health')) {
    return 'protecting your child\'s health and future'
  }

  if (why.includes('respect') || why.includes('heard')) {
    return 'being respected as a parent and having your voice heard'
  }

  if (why.includes('trust') || why.includes('reliable')) {
    return 'being a reliable, trustworthy parent your child can count on'
  }

  // Extract key action verbs and themes
  const actionPatterns = [
    { regex: /figure out.*way/i, summary: 'finding a solution that works for your child' },
    { regex: /make sure/i, summary: 'ensuring your child is properly cared for' },
    { regex: /prevent/i, summary: 'preventing harm and protecting your child' },
  ]

  for (const pattern of actionPatterns) {
    if (pattern.regex.test(userWhy)) {
      return pattern.summary
    }
  }

  // If brief, extract essence without being verbatim
  if (userWhy.length < 100) {
    // Remove filler words and distill to core meaning
    const cleaned = userWhy
      .replace(/^that we /i, '')
      .replace(/^that /i, '')
      .replace(/^to /i, '')
      .trim()

    // If it starts with action verb, convert to gerund form
    if (cleaned.match(/^(figure|find|get|make|ensure|protect)/i)) {
      return cleaned.replace(/^figure/, 'figuring')
        .replace(/^find/, 'finding')
        .replace(/^get/, 'getting')
        .replace(/^make/, 'making')
        .replace(/^ensure/, 'ensuring')
        .replace(/^protect/, 'protecting')
    }

    return cleaned
  }

  // If long, try to extract essence
  return 'what you just shared about what matters most'
}

/**
 * Generate initial why question
 */
export function generateWhyQuestion(): any {
  return {
    summary: 'Entering Phase 3 - asking about deeper why',
    next_prompt: 'Sometimes fear shows us what we care about most. What do you think this situation is telling you matters most?',
    readiness: 0.5,
    suggested_next_phase: null,
    reasoning: 'Starting Phase 3 with why exploration',
    metadata: {
      phase3_why_question_asked: true,
    },
  }
}

/**
 * Generate texturing question for brief why
 */
export function generateTexturingQuestion(userWhy: string): any {
  let texturingQuestion = 'For your child — what do you most want them to feel or know through all this?'

  const why = userWhy.toLowerCase()

  if (why.includes('protect')) {
    texturingQuestion = 'When you say "protect," what are you protecting them from, or what are you protecting them for?'
  } else if (why.includes('safe')) {
    texturingQuestion = 'What does "safe" mean to you in this situation? What would that look like?'
  } else if (why.includes('respect')) {
    texturingQuestion = 'When you picture being respected, what are you hoping for — for yourself, for your child, or for the relationship?'
  }

  return {
    summary: 'User gave brief why - texturing with one follow-up question',
    next_prompt: texturingQuestion,
    readiness: 0.55,
    suggested_next_phase: null,
    reasoning: 'Texturing brief why with one follow-up question',
    metadata: {
      phase3_texturing_attempted: true,
      phase3_last_question: texturingQuestion,
    },
  }
}

/**
 * Prevent exploratory loop by forcing distillation
 */
export function preventExploratoryLoop(context: any): any {
  const whySummary = context.why || 'what matters most to you'

  return {
    summary: 'Preventing exploratory loop after closure - forcing distillation + Phase 4 entry',
    messages: [
      {
        content: `That's a strong why. It sounds like what matters most is ${whySummary}.\n\nYou're doing this from love and responsibility as a parent.`,
        metadata: {
          phase3_loop_prevented: true,
          phase3_love_framing_given: true,
        }
      },
      {
        content: `🌊 **PHASE 4:** *STEP INTO YOUR CO-PARENT'S SHOES*\n\nIf your co-parent described this, how might they see it? Even if you don't agree — what do you imagine they were feeling or needing?`,
        metadata: {
          phase4_auto_advanced: true,
          isPhaseEntry: true,
        }
      }
    ],
    readiness: 0.75,
    suggested_next_phase: 'coparent',
    reasoning: 'Prevented exploratory loop. Honored closure. Advancing to Phase 4 in separate bubble.',
    metadata: {
      phase3_loop_prevented: true,
      phase3_love_framing_given: true,
      phase4_auto_advanced: true,
    },
  }
}

/**
 * Main forced action router
 */
export function executeForcedAction(
  action: string,
  validationResult: Phase3ValidationResult,
  context: any,
  userMessage: string
): any | null {
  console.log(`[Phase 3 Forced Actions] Executing: ${action}`)

  switch (action) {
    case 'generate_why_question':
      return generateWhyQuestion()

    case 'generate_texturing_question':
      return generateTexturingQuestion(validationResult.capturedWhy || userMessage)

    case 'generate_invitational_distillation':
      return generateInvitationalDistillation(validationResult, context)

    case 'force_distill_and_advance':
      return generateForcedDistillationAndAdvance(validationResult, context)

    case 'prevent_exploratory_loop':
      return preventExploratoryLoop(context)

    default:
      console.log(`[Phase 3 Forced Actions] Unknown action: ${action}`)
      return null
  }
}
