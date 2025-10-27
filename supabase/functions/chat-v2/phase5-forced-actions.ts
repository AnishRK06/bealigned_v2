/**
 * Phase 5 Forced Actions
 *
 * Generates forced responses when Phase 5 checkpoints aren't met
 * Bypasses AI to guarantee validation flow
 */

interface ForcedActionResponse {
  summary: string
  next_prompt: string
  readiness: number
  suggested_next_phase: string | null
  context_updates: any
}

/**
 * Generates forced Phase 5 action when checkpoints require it
 */
export function generateForcedPhase5Action(
  action: string,
  context: any,
  userMessage: string = ''
): ForcedActionResponse | null {
  switch (action) {
    case 'generate_entry_question':
      return generateEntryQuestion(context)

    case 'generate_validation':
      return generateValidationResponse(context, userMessage)

    default:
      return null
  }
}

/**
 * Generates Phase 5 entry question (Turn 1)
 */
function generateEntryQuestion(context: any): ForcedActionResponse {
  // Get child's name from context if available
  const childName = context.child_name || 'your child'
  const childPronoun = context.child_pronoun || 'they'
  const childPronounPossessive = context.child_pronoun === 'he' ? 'his' :
                                  context.child_pronoun === 'she' ? 'her' : 'their'

  const entryQuestions = [
    `Let's shift into ${childName === 'your child' ? 'your child\'s' : childName + '\'s'} perspective. What might ${childPronoun} be noticing or feeling in this situation?`,
    `What might ${childName} be feeling right now?`,
    `How do you think ${childName} is experiencing this?`,
    `If ${childName} could tell you what ${childPronoun}'re experiencing, what might ${childPronoun} say?`,
  ]

  // Select first question for consistency
  const selectedQuestion = entryQuestions[0]

  return {
    summary: 'Asking Phase 5 entry question about child\'s perspective',
    next_prompt: selectedQuestion,
    readiness: 0.5,
    suggested_next_phase: null,
    context_updates: {
      entry_question_asked: true,
      user_first_response_given: false,
      validation_given: false,
    },
  }
}

/**
 * Generates Phase 5 validation response (Turn 2)
 * This is the critical forced action that prevents exploratory reprompts
 */
function generateValidationResponse(context: any, userMessage: string): ForcedActionResponse {
  // Extract what user said about child's perspective
  const userPerspective = userMessage.trim()

  // Get child info from context
  const childName = context.child_name || 'your child'
  const childPronoun = context.child_pronoun || 'they'
  const childPronounPossessive = context.child_pronoun === 'he' ? 'his' :
                                  context.child_pronoun === 'she' ? 'her' : 'their'
  const childPronounObject = context.child_pronoun === 'he' ? 'him' :
                              context.child_pronoun === 'she' ? 'her' : 'them'

  // Infer emotion and need from user's response
  const { emotion, need } = inferChildEmotionAndNeed(userPerspective)

  // Build validation response
  const validation = `That's such a compassionate read.

${childName === 'your child' ? 'They' : childName} may be feeling ${emotion}. What ${childPronoun} might need most right now is **${need}**, and to feel **safe and seen** — even in the struggle.

Does that resonate?`

  return {
    summary: 'Validating user\'s compassionate read of child\'s perspective',
    next_prompt: validation,
    readiness: 0.55,
    suggested_next_phase: null,
    context_updates: {
      validation_given: true,
      child_perspective_captured: userPerspective,
      child_emotion: emotion,
      child_need: need,
    },
  }
}

/**
 * Infers child's emotion and need from user's description
 * Uses simple keyword matching to generate appropriate validation
 */
function inferChildEmotionAndNeed(userPerspective: string): { emotion: string; need: string } {
  const lower = userPerspective.toLowerCase()

  // Emotion mapping
  let emotion = 'uncertain'
  if (lower.match(/stress|overwhelm|pressure/)) {
    emotion = 'stressed and overwhelmed'
  } else if (lower.match(/scared|afraid|fear|worry/)) {
    emotion = 'scared or worried'
  } else if (lower.match(/sad|hurt|pain/)) {
    emotion = 'sad or hurt'
  } else if (lower.match(/angry|mad|frustrated/)) {
    emotion = 'angry or frustrated'
  } else if (lower.match(/confused|lost|unclear/)) {
    emotion = 'confused or uncertain'
  } else if (lower.match(/calm|peace|quiet/)) {
    emotion = 'wanting calm and peace'
  } else if (lower.match(/happy|good|fine/)) {
    emotion = 'wanting things to feel okay'
  } else if (lower.match(/no big deal|doesn't care|doesn't think/)) {
    emotion = 'unaware of the deeper impact'
  }

  // Need mapping
  let need = 'stability and safety'
  if (lower.match(/calm|peace|quiet|stop fighting/)) {
    need = 'relief from tension and a sense of peace'
  } else if (lower.match(/both parents|together|not fight/)) {
    need = 'both parents working together without conflict'
  } else if (lower.match(/care|attention|notice/)) {
    need = 'to feel cared for and noticed'
  } else if (lower.match(/safe|protect/)) {
    need = 'safety and protection'
  } else if (lower.match(/stable|routine|normal/)) {
    need = 'stability and predictability'
  } else if (lower.match(/love|support/)) {
    need = 'love and support from both parents'
  } else if (lower.match(/understand|hear|listen/)) {
    need = 'to be heard and understood'
  } else if (lower.match(/alone|leave|stop/)) {
    need = 'space and relief from pressure'
  } else if (lower.match(/no big deal|doesn't care|responsible/)) {
    need = 'guidance and support, even if they don\'t realize it yet'
  }

  return { emotion, need }
}

/**
 * Checks if we're in Phase 5
 */
export function isInPhase5(currentPhase: string): boolean {
  return currentPhase === 'child'
}
