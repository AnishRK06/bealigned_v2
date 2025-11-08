/**
 * Phase 6 Forced Actions
 *
 * When Phase 6 checkpoints are not met, these functions generate
 * the required responses WITHOUT calling the AI.
 *
 * This ensures:
 * 1. Three-Why Recap is always shown first
 * 2. Co-authoring question is always asked before options
 * 3. Sequence cannot be violated
 */

export interface ForcedActionResponse {
  summary: string;
  next_prompt: string;
  readiness: number;
  suggested_next_phase: string | null;
  context_updates: Record<string, any>;
}

/**
 * Generates a forced response when Phase 6 checkpoints aren't met
 */
export function generateForcedPhase6Action(
  action: string,
  context: any
): ForcedActionResponse | null {
  console.log(`🔧 Generating forced action: ${action}`);

  switch (action) {
    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 1: Generate Three-Why Recap
    // ═══════════════════════════════════════════════════════════════════
    case 'generate_three_why_recap':
      return {
        summary: 'Generating Three-Why Recap (Phase 6 entry)',
        next_prompt: generateThreeWhyRecap(context),
        readiness: 0.5,
        suggested_next_phase: 'options',
        context_updates: {
          three_why_recap_shown: true,
          three_why_recap_confirmed: false,
        },
      };

    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 2: Ask Co-Authoring Question
    // ═══════════════════════════════════════════════════════════════════
    case 'ask_co_authoring_question':
      return {
        summary: 'Asking for user input before presenting options (co-authoring)',
        next_prompt:
          "Before I offer some ideas, what's already on your mind? What have you been considering, or what feels most possible to you?",
        readiness: 0.5,
        suggested_next_phase: 'options',
        context_updates: {
          user_ideas_requested: true,
        },
      };

    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 4: Affirm Option Selection Before Drafting
    // ═══════════════════════════════════════════════════════════════════
    case 'affirm_option_selection':
      return generateOptionAffirmation(context);

    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 5: Close Without Drafting (User Declined)
    // ═══════════════════════════════════════════════════════════════════
    case 'close_without_drafting':
      return {
        summary: 'User declined message drafting - providing alternate closure',
        next_prompt: `I honor that choice. You've already done the important work here — you've named what matters, considered all perspectives, and identified a path forward.

That clarity is the foundation. You're ready to move forward in your own way, in your own time.

Thank you for trusting this process. You've shown up with courage and intention.`,
        readiness: 0.9,
        suggested_next_phase: 'options', // Stay in Phase 6, mark as high readiness
        context_updates: {
          session_complete: true,
          declined_drafting: true,
        },
      };

    // ═══════════════════════════════════════════════════════════════════
    // ERROR HANDLING
    // ═══════════════════════════════════════════════════════════════════
    case 'wait_for_confirmation':
      // This shouldn't happen - user should have responded
      console.error(
        '🚨 Phase 6 validation error: waiting for confirmation but no response detected'
      );
      return null;

    default:
      console.error(`🚨 Unknown forced action: ${action}`);
      return null;
  }
}

/**
 * Generates the Three-Why Recap using exact user language from context
 */
function generateThreeWhyRecap(context: any): string {
  // Use verbatim user language captured in previous phases
  // Phase 3 stores user's why in context.why
  // Phase 4 stores co-parent perspective in context.coparent_perspective or context.coparent_perspective_captured
  // Phase 5 stores child needs in context.child_need or context.child

  const userWhy = context.why;
  const coparentWhy = context.coparent_perspective || context.coparent_perspective_captured;
  const childNeeds = context.child_need || context.child;

  // Log warning if verbatim language is missing
  if (!userWhy) {
    console.warn('⚠️ Three-Why Recap: Missing user why (context.why)');
  }
  if (!coparentWhy) {
    console.warn('⚠️ Three-Why Recap: Missing co-parent perspective (context.coparent_perspective)');
  }
  if (!childNeeds) {
    console.warn('⚠️ Three-Why Recap: Missing child needs (context.child_need or context.child)');
  }

  return `Let's ground in what you've named:
• **Your why:** ${userWhy || '[missing user why]'}
• **Your co-parent's possible why:** ${coparentWhy || '[missing co-parent perspective]'}
• **Your child needs:** ${childNeeds || '[missing child needs]'}

Does that feel accurate?`;
}

/**
 * Generates option affirmation prompt
 * Asks user if they want help drafting a message about their selected option
 */
function generateOptionAffirmation(context: any): ForcedActionResponse {
  const selectedOption = context.selected_option || 'that option';

  let optionDescription = '';

  // If user selected a specific option number, reference it
  if (selectedOption.includes('option')) {
    optionDescription = `${selectedOption}`;
  } else if (selectedOption === 'combine_options') {
    // User wants to combine/blend options - DON'T ask, PROVIDE blended approach immediately
    // This should NOT happen in forced actions - this should let AI generate the blend
    // But if it does get here, we should allow AI to generate
    return {
      summary: 'User requested to combine options - allowing AI to generate blended approach',
      next_prompt: null, // Let AI generate naturally
      readiness: 0.7,
      suggested_next_phase: 'options',
      context_updates: {
        user_requested_blend: true,
      },
    };
  } else if (selectedOption === 'all_options' || selectedOption === 'multiple_options') {
    // User likes all/multiple options - offer to blend them
    return {
      summary: 'User likes all/multiple options - offering to blend approaches',
      next_prompt: `That's wonderful — you're seeing how these could work together. Would you like help drafting a message that blends these approaches?`,
      readiness: 0.7,
      suggested_next_phase: 'options',
      context_updates: {
        option_affirmed: true,
        awaiting_drafting_decision: true,
        selected_multiple_options: true,
      },
    };
  } else if (selectedOption === 'user_indecisive') {
    // User is indecisive - offer to help them choose
    return {
      summary: 'User is indecisive about option selection',
      next_prompt: 'I can help you explore which option might work best, or we can move forward with what feels most natural to you. What feels right?',
      readiness: 0.6,
      suggested_next_phase: 'options',
      context_updates: {
        user_indecisive_about_options: true,
      },
    };
  } else {
    optionDescription = 'that approach';
  }

  return {
    summary: `Affirming option selection: ${selectedOption}`,
    next_prompt: `Would you like help drafting a message to your co-parent about ${optionDescription}?`,
    readiness: 0.7,
    suggested_next_phase: 'options', // Stay in Phase 6 until they say yes/no
    context_updates: {
      option_affirmed: true,
      awaiting_drafting_decision: true,
    },
  };
}

/**
 * Helper to check if we're in Phase 6 options phase
 */
export function isInPhase6Options(currentPhase: string): boolean {
  return currentPhase === 'options';
}
