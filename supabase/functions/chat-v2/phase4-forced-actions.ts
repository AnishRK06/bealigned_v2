/**
 * Phase 4 Forced Actions
 *
 * Generates forced responses when Phase 4 checkpoints aren't met
 * Bypasses AI to guarantee validation flow
 *
 * Uses guidance from phase4-response-patterns.ts:
 * - Pattern A: Thoughtful/Generous Response
 * - Pattern B: Angry/Blaming (But Direct)
 * - Pattern C: Highly Resistant
 * - Pattern D: Detailed/Frustrated but Thoughtful
 */

interface ForcedActionResponse {
  summary: string
  next_prompt: string
  readiness: number
  suggested_next_phase: string | null
  context_updates: any
}

/**
 * Generates forced Phase 4 action when checkpoints require it
 */
export function generateForcedPhase4Action(
  action: string,
  context: any,
  userMessage: string = ''
): ForcedActionResponse | null {
  switch (action) {
    case 'generate_entry_question':
      return generateEntryQuestion(context)

    case 'generate_validation':
      return generateValidationResponse(context, userMessage)

    case 'force_distillation_and_advance':
      return generateDistillationAndAdvance(context, userMessage)

    default:
      return null
  }
}

/**
 * Generates Phase 4 entry question (Turn 1)
 */
function generateEntryQuestion(context: any): ForcedActionResponse {
  const entryQuestion = "If your co-parent described this, how might they see it? Even if you don't agree — what do you imagine they were feeling or needing?"

  return {
    summary: 'Asking Phase 4 entry question about co-parent\'s perspective',
    next_prompt: entryQuestion,
    readiness: 0.5,
    suggested_next_phase: null,
    context_updates: {
      phase4_entry_question_asked: true,
      phase4_user_provided_perspective: false,
      phase4_validation_given: false,
    },
  }
}

/**
 * Generates Phase 4 validation response (Turn 2)
 * This is the critical forced action that prevents exploratory reprompts
 */
function generateValidationResponse(context: any, userMessage: string): ForcedActionResponse {
  // Extract what user said about co-parent's perspective
  const userPerspective = userMessage.trim()

  // Determine user's tone to apply appropriate pattern
  const tone = classifyUserTone(userPerspective)

  // Build validation based on tone
  const validation = buildValidation(userPerspective, tone, context)

  return {
    summary: 'Validating user\'s perspective-taking attempt',
    next_prompt: validation,
    readiness: 0.55,
    suggested_next_phase: null,
    context_updates: {
      phase4_validation_given: true,
      coparent_perspective_captured: userPerspective,
      coparent_tone: tone,
    },
  }
}

/**
 * Classifies user's tone to apply appropriate validation pattern
 */
function classifyUserTone(userPerspective: string): 'thoughtful' | 'angry' | 'resistant' | 'detailed' {
  const lower = userPerspective.toLowerCase()

  // Pattern C: Highly Resistant (brief, dismissive, pure blame)
  if (
    lower.match(/^(no|nope|nothing|doesn't care|just wants)/) ||
    lower.split(' ').length <= 8 ||
    lower.match(/^(she|he|they) (doesn't|don't|just|only)/)
  ) {
    return 'resistant'
  }

  // Pattern B: Angry/Blaming (explicit negative traits)
  if (
    lower.match(/narcissist|selfish|lazy|arrogant|asshole|son of a bitch|manipulat|control/) ||
    lower.match(/doesn't care|don't care|doesn't give/)
  ) {
    return 'angry'
  }

  // Pattern D: Detailed/Frustrated (long, multiple points, analytical)
  if (
    lower.split('.').length > 2 ||
    lower.split(' ').length > 30 ||
    lower.match(/i think.*and.*because/) ||
    lower.match(/she.*but also|he.*and also/)
  ) {
    return 'detailed'
  }

  // Pattern A: Thoughtful/Generous (default)
  return 'thoughtful'
}

/**
 * Builds validation response based on user's tone and words
 */
function buildValidation(userPerspective: string, tone: string, context: any): string {
  const lower = userPerspective.toLowerCase()

  // Extract key phrases from user's perspective
  const keyPhrases = extractKeyPhrases(userPerspective)

  // Infer emotion and need from user's description
  const { emotion, need } = inferCoparentEmotionAndNeed(userPerspective)

  switch (tone) {
    case 'thoughtful':
      return buildThoughtfulValidation(userPerspective, keyPhrases, emotion, need)

    case 'angry':
      return buildAngryValidation(userPerspective, keyPhrases, emotion, need)

    case 'resistant':
      return buildResistantValidation(userPerspective, keyPhrases, emotion, need)

    case 'detailed':
      return buildDetailedValidation(userPerspective, keyPhrases, emotion, need)

    default:
      return buildThoughtfulValidation(userPerspective, keyPhrases, emotion, need)
  }
}

/**
 * Extract key phrases to quote in validation
 */
function extractKeyPhrases(userPerspective: string): string[] {
  const lower = userPerspective.toLowerCase()
  const phrases: string[] = []

  // Look for quoted or emphasized content
  const quotedMatches = userPerspective.match(/"([^"]+)"/g)
  if (quotedMatches) {
    phrases.push(...quotedMatches.map(q => q.replace(/"/g, '')))
  }

  // Look for key responsibility/independence phrases
  if (lower.match(/should be responsible|old enough|can handle|needs to learn/)) {
    phrases.push('should be responsible')
  }
  if (lower.match(/busy|overwhelmed|stretched|too much/)) {
    phrases.push('busy')
  }
  if (lower.match(/can't do everything|can't handle everything/)) {
    phrases.push("can't do everything for him")
  }

  return phrases
}

/**
 * Pattern A: Thoughtful/Generous Validation
 */
function buildThoughtfulValidation(
  userPerspective: string,
  keyPhrases: string[],
  emotion: string,
  need: string
): string {
  const quotePart = keyPhrases.length > 0
    ? `You're hearing them say **"${keyPhrases[0]}"** — `
    : ''

  return `Thank you for naming that. ${quotePart}that's what they might be seeing from their perspective.

It sounds like maybe they're feeling ${emotion}, and underneath that, they might be hoping ${need}.

Does that feel close to what they might be thinking?`
}

/**
 * Pattern B: Angry/Blaming Validation
 */
function buildAngryValidation(
  userPerspective: string,
  keyPhrases: string[],
  emotion: string,
  need: string
): string {
  // Extract the negative trait user named
  const lower = userPerspective.toLowerCase()
  let namedTrait = 'that behavior'

  if (lower.includes('narcissist')) namedTrait = 'narcissistic behavior'
  else if (lower.includes('selfish')) namedTrait = 'selfishness'
  else if (lower.includes('lazy')) namedTrait = 'laziness'
  else if (lower.includes('arrogant')) namedTrait = 'arrogance'
  else if (lower.includes('manipulat')) namedTrait = 'manipulation'

  return `Thank you for being real. Underneath ${namedTrait}, it does seem like they might be operating from ${emotion} — possibly driven by ${need}.

**That doesn't excuse it.** But naming it helps you avoid getting pulled in and stay anchored to your purpose.

Does that feel possible?`
}

/**
 * Pattern C: Resistant Validation
 */
function buildResistantValidation(
  userPerspective: string,
  keyPhrases: string[],
  emotion: string,
  need: string
): string {
  return `That response makes a lot of sense — especially when you feel like your concerns are being ignored or your child's needs aren't being prioritized.

**It's okay if right now, all you can see is resistance or control from their side.**

Let's try to go just one layer underneath — **not to excuse anything**, but to help you stay in a place of clarity and strength.

Could it be ${emotion}? Or possibly ${need}?

**This step is less about understanding them — and more about freeing you from being entangled in their actions.** You don't have to agree, just observe.

Does any part of that feel possible?`
}

/**
 * Pattern D: Detailed/Frustrated Validation
 */
function buildDetailedValidation(
  userPerspective: string,
  keyPhrases: string[],
  emotion: string,
  need: string
): string {
  // Try to organize their points
  const sentences = userPerspective.split(/\.|;/).filter(s => s.trim().length > 10)

  if (sentences.length >= 2) {
    const bullets = sentences.slice(0, 3).map(s => `• ${s.trim()}`).join('\n')

    return `It's incredibly frustrating to see all those layers.

You described their likely motivations as:

${bullets}

**Naming these isn't about excusing them — it's about helping you stay grounded, not reactive.**

Does that capture what you're seeing?`
  }

  // Fallback if we can't organize into bullets
  return `Thank you for that thoughtful perspective. You're seeing that they may be feeling ${emotion}, possibly trying to ${need}.

**Naming these patterns isn't about excusing them — it's about helping you stay grounded, not reactive.**

Does that feel close?`
}

/**
 * Infers co-parent's emotion and need from user's description
 * Uses keyword matching to generate appropriate validation
 */
function inferCoparentEmotionAndNeed(userPerspective: string): { emotion: string; need: string } {
  const lower = userPerspective.toLowerCase()

  // Emotion mapping
  let emotion = 'uncertain or overwhelmed'
  if (lower.match(/busy|overwhelm|stressed|too much/)) {
    emotion = 'stretched thin or overwhelmed'
  } else if (lower.match(/tired|exhausted|drained/)) {
    emotion = 'exhausted or depleted'
  } else if (lower.match(/control|manipulat|power/)) {
    emotion = 'needing control or power'
  } else if (lower.match(/angry|mad|frustrated/)) {
    emotion = 'angry or defensive'
  } else if (lower.match(/scared|afraid|fear|worry/)) {
    emotion = 'scared or fearful'
  } else if (lower.match(/insecur|inadequate|not good enough/)) {
    emotion = 'insecure or inadequate'
  } else if (lower.match(/narcissist|selfish/)) {
    emotion = 'fear, shame, or insecurity'
  } else if (lower.match(/arrogant|know-it-all/)) {
    emotion = 'defensive or protecting their competence'
  }

  // Need mapping
  let need = 'relief and support'
  if (lower.match(/should be responsible|old enough|independent/)) {
    need = 'your child can become more independent so they don\'t have to carry every task'
  } else if (lower.match(/can't do everything|can't handle/)) {
    need = 'to ease their responsibilities and not feel like they have to do everything'
  } else if (lower.match(/busy|overwhelm/)) {
    need = 'relief from pressure and more support'
  } else if (lower.match(/control|power|win/)) {
    need = 'to feel in control or to \'win\''
  } else if (lower.match(/right|correct|competent/)) {
    need = 'to feel competent and not be questioned'
  } else if (lower.match(/avoid|escape|numb/)) {
    need = 'to avoid pain or difficult emotions'
  } else if (lower.match(/protect|safe/)) {
    need = 'to protect themselves or the child'
  }

  return { emotion, need }
}

/**
 * Generates distillation and advances to Phase 5
 * Returns two separate messages: distillation + Phase 5 entry
 */
function generateDistillationAndAdvance(context: any, userMessage: string): ForcedActionResponse {
  const perspective = context.coparent_perspective || userMessage

  return {
    summary: 'Distilling perspective-taking - Phase 4 complete, advancing to Phase 5',
    messages: [
      {
        content: `Thank you for stepping into their shoes, even when it's hard. That kind of openness transforms conflict into collaboration.`,
        metadata: {
          phase4_distillation_given: true,
        }
      },
      {
        content: `🌊 **PHASE 5:** *YOUR CHILD'S PERSPECTIVE*\n\nIf your child could tell you what they need most from both parents right now, what do you think they'd say?`,
        metadata: {
          phase5_auto_advanced: true,
          isPhaseEntry: true,
          entry_question_asked: true,
        }
      }
    ],
    readiness: 0.8,
    suggested_next_phase: 'child',
    context_updates: {
      phase4_distillation_given: true,
      coparent_perspective: perspective,
      entry_question_asked: true,
      user_first_response_given: false,
      validation_given: false,
    },
  }
}

/**
 * Checks if we're in Phase 4
 */
export function isInPhase4(currentPhase: string): boolean {
  return currentPhase === 'coparent'
}
