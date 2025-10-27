/**
 * Phase 2 Forced Actions
 *
 * Pre-written correct responses that override AI generation when violations detected
 * Ensures Phase 2 follows 3-step structure and honors user capacity
 */

import { Phase2ValidationResult } from './phase2-validator.ts'

/**
 * Generate entry question about emotions
 */
export function generateEntryQuestion(): any {
  return {
    summary: 'Entering Phase 2 - asking about emotions',
    next_prompt: 'How does this situation affect you emotionally?',
    readiness: 0.45,
    suggested_next_phase: null,
    reasoning: 'Starting Phase 2 with emotion exploration',
    metadata: {
      phase2_entry_question_asked: true,
    },
  }
}

// Depth probe removed - AI handles this naturally with governance guidance

/**
 * Distill emotions and mark Phase 2 complete
 * Returns two separate messages: distillation + Phase 3 entry
 */
export function generateDistillationAndAdvance(
  validationResult: Phase2ValidationResult,
  context: any
): any {
  const emotions = validationResult.capturedEmotions || context.emotions || 'what you\'re feeling'

  // Extract emotional layers for distillation
  const emotionSummary = extractEmotionSummary(emotions, context)

  // Build distillation that works whether emotionSummary is:
  // - Emotion words: "powerless, helpless, and angry"
  // - Full sentence: "his dad is not making him and now our son is suffering"
  const distillation = buildDistillation(emotionSummary)

  return {
    summary: 'Distilling emotional layers - Phase 2 complete, advancing to Phase 3',
    messages: [
      {
        content: distillation,
        metadata: {
          phase2_distillation_given: true,
          emotions: emotionSummary,
        }
      },
      {
        content: `💫 **PHASE 3:** *YOUR WHY*\n\nSometimes fear shows us what we care about most. What do you think this situation is telling you matters most?`,
        metadata: {
          phase3_auto_advanced: true,
          isPhaseEntry: true,
        }
      }
    ],
    readiness: 0.7,
    suggested_next_phase: 'why',
    reasoning: 'Distilled emotions - advancing to Phase 3 in separate bubble',
    metadata: {
      phase2_distillation_given: true,
      emotions: emotionSummary,
      phase3_auto_advanced: true,
    },
  }
}

/**
 * Extract emotional layers for distillation
 */
/**
 * Builds distillation sentence that works with different emotionSummary formats
 */
function buildDistillation(emotionSummary: string): string {
  // Check if emotionSummary is just emotion words (short, comma-separated)
  // vs a full sentence (longer, contains verbs/subjects)
  const isEmotionList =
    emotionSummary.length < 60 &&
    !emotionSummary.match(/\b(is|are|was|were|his|her|their|my|our|the)\b/i)

  if (isEmotionList) {
    // Clean format: "I hear you're feeling powerless, helpless, and angry."
    return `I hear you're feeling ${emotionSummary}. These feelings matter, and they're pointing you toward something important.`
  } else {
    // Full sentence format: reframe as validation instead of "feeling"
    // Remove awkward phrases like "yes" at the start
    let cleaned = emotionSummary
      .replace(/^(yes|yeah|ok|okay)[,\s]+/i, '')
      .replace(/\bare\b/g, 'our') // Fix common typo: "are son" → "our son"
      .trim()

    return `I hear what you're naming: ${cleaned}. What you're feeling matters, and it's pointing you toward something important.`
  }
}

function extractEmotionSummary(emotions: string, context: any): string {
  const emotionsLower = emotions.toLowerCase()

  // Common emotional patterns with depth
  if (emotionsLower.includes('powerless') && emotionsLower.includes('angry')) {
    return 'powerless, helpless, and angry—with fear underneath'
  }
  if (emotionsLower.includes('frustrated') && emotionsLower.includes('hurt')) {
    return 'frustrated and hurt by the situation'
  }
  if (emotionsLower.includes('sad') && emotionsLower.includes('grief')) {
    return 'sadness and grief for what\'s been lost'
  }
  if (emotionsLower.includes('anxious') && emotionsLower.includes('fear')) {
    return 'anxious and fearful about what might happen'
  }

  // Extract emotion words from raw text like "I feel powerless and helpless and angry"
  const emotionWords: string[] = []
  const commonEmotions = ['powerless', 'helpless', 'angry', 'frustrated', 'hurt', 'sad', 'afraid', 'fear', 'worried', 'anxious', 'overwhelmed', 'exhausted', 'disappointed']

  for (const emotion of commonEmotions) {
    if (emotionsLower.includes(emotion)) {
      emotionWords.push(emotion)
    }
  }

  if (emotionWords.length > 0) {
    // Build natural list: "powerless, helpless, and angry"
    if (emotionWords.length === 1) {
      return emotionWords[0]
    } else if (emotionWords.length === 2) {
      return `${emotionWords[0]} and ${emotionWords[1]}`
    } else {
      const last = emotionWords.pop()
      return `${emotionWords.join(', ')}, and ${last}`
    }
  }

  // Default: use what they've shared if brief
  if (emotions.length < 100) {
    return emotions
  }

  return 'a deep mix of emotions around this situation'
}

/**
 * Main forced action router
 */
export function executeForcedAction(
  action: string,
  validationResult: Phase2ValidationResult,
  context: any,
  userMessage: string
): any | null {
  console.log(`[Phase 2 Forced Actions] Executing: ${action}`)

  switch (action) {
    case 'generate_entry_question':
      return generateEntryQuestion()

    case 'force_distillation_and_advance':
      return generateDistillationAndAdvance(validationResult, context)

    default:
      console.log(`[Phase 2 Forced Actions] Unknown action: ${action}`)
      return null
  }
}
