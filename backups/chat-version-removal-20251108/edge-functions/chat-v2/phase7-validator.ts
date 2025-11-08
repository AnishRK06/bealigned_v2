/**
 * Phase 7 Validator
 *
 * Ensures Phase 7 follows trauma-informed approach:
 * 1. Entry: Ask user choice (draft message, pause to reflect, identify next steps)
 * 2. Based on choice: Draft message OR provide alternate support
 * 3. If drafting: Complete draft → refinement → approval → closing reflection
 */

export interface Phase7ValidationResult {
  shouldGenerate: boolean;
  forceAction?: string;
  nextAction?: string;
  reason?: string;
  contextUpdates?: Record<string, any>;
}

/**
 * Validates Phase 7 prerequisites before allowing AI generation
 */
export function validatePhase7Prerequisites(
  context: any,
  userMessage: string
): Phase7ValidationResult {
  const phase7State = {
    entry_choice_asked: context.phase7_entry_choice_asked || false,
    user_choice: context.phase7_user_choice || null,
    draft_provided: context.phase7_draft_provided || false,
    draft_approved: context.phase7_draft_approved || false,
  };

  console.log('🔍 Phase 7 Checkpoint Status:', phase7State);
  console.log('📝 User Message:', userMessage);

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 1: Entry Choice (Trauma-Informed)
  // ═══════════════════════════════════════════════════════════════════

  // On entry to Phase 7, MUST ask user what they want to do
  if (!phase7State.entry_choice_asked) {
    console.log('🚨 Checkpoint 1 BLOCKED: Need to ask Phase 7 entry choice');
    return {
      shouldGenerate: false,
      forceAction: 'ask_entry_choice',
      reason: 'Phase 7 entry requires asking user choice (draft/reflect/next steps)',
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 2: Handle User Choice
  // ═══════════════════════════════════════════════════════════════════

  // Waiting for user to respond to entry choice
  if (phase7State.entry_choice_asked && !phase7State.user_choice) {
    console.log('⏳ Waiting for user to choose Phase 7 path...');

    const userChoice = detectPhase7Choice(userMessage);

    if (userChoice === 'draft_message') {
      console.log('✅ User chose to draft message - will provide complete draft');
      return {
        shouldGenerate: true, // Let AI draft the message
        nextAction: 'draft_message',
        contextUpdates: {
          phase7_user_choice: 'draft_message',
        },
      };
    } else if (userChoice === 'pause_reflect') {
      console.log('✅ User chose to pause and reflect - providing closure');
      return {
        shouldGenerate: false,
        forceAction: 'close_with_reflection',
        reason: 'User chose to pause and reflect instead of drafting',
        contextUpdates: {
          phase7_user_choice: 'pause_reflect',
        },
      };
    } else if (userChoice === 'identify_next_steps') {
      console.log('✅ User chose to identify next steps - helping with action planning');
      return {
        shouldGenerate: true,
        nextAction: 'help_with_next_steps',
        contextUpdates: {
          phase7_user_choice: 'identify_next_steps',
        },
      };
    }

    // If unclear, let AI clarify naturally
    console.log('⏸️ User choice unclear - letting AI handle naturally');
    return {
      shouldGenerate: true,
      nextAction: 'clarify_choice',
      contextUpdates: {},
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 3: Detect Draft Approval → Trigger Closing Reflection
  // ═══════════════════════════════════════════════════════════════════

  // If draft was provided and user approves it, move to closing reflection
  if (phase7State.draft_provided && !context.closing_reflection_asked) {
    const approval = detectDraftApproval(userMessage);

    if (approval) {
      console.log('✅ Draft approved - forcing transition to closing reflection');
      return {
        shouldGenerate: false,
        forceAction: 'closing_reflection',
        reason: 'User approved draft - must show closing reflection',
        contextUpdates: {
          phase7_draft_approved: true,
          closing_reflection_asked: true,
        },
      };
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 4: Detect Closing Reflection Answer → Force Final Close
  // ═══════════════════════════════════════════════════════════════════

  // If closing reflection was asked and user responded, force final close
  if (context.closing_reflection_asked && !context.closing_reflection_complete) {
    console.log('✅ Closing reflection answered - forcing final close with "Alignment doesn\'t mean agreement"');
    return {
      shouldGenerate: false,
      forceAction: 'final_close',
      reason: 'User answered closing reflection - must provide final close',
      contextUpdates: {
        closing_reflection_complete: true,
        session_complete: true,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // All checkpoints passed - normal Phase 7 flow (draft refinement, etc.)
  // ═══════════════════════════════════════════════════════════════════

  console.log('✅ All checkpoints passed - normal Phase 7 flow');
  return {
    shouldGenerate: true,
    nextAction: 'normal_flow',
    contextUpdates: {},
  };
}

/**
 * Detects which Phase 7 path the user chose
 */
function detectPhase7Choice(userMessage: string): 'draft_message' | 'pause_reflect' | 'identify_next_steps' | 'unclear' {
  const lower = userMessage.toLowerCase().trim();

  // Draft message signals
  const draftSignals = [
    'draft',
    'message',
    'write',
    'compose',
    'help me write',
    'yes',
    'yeah',
    'sure',
    'okay',
    "let's draft",
    "i'd like to draft",
  ];

  if (draftSignals.some(signal => lower.includes(signal))) {
    // Make sure it's not about reflection
    if (!lower.includes('reflect') && !lower.includes('pause')) {
      return 'draft_message';
    }
  }

  // Pause/reflect signals
  const reflectSignals = [
    'pause',
    'reflect',
    'think about',
    'sit with',
    'process',
    'not ready',
    'need time',
  ];

  if (reflectSignals.some(signal => lower.includes(signal))) {
    return 'pause_reflect';
  }

  // Next steps signals
  const nextStepsSignals = [
    'next step',
    'what should i do',
    'action',
    'how do i',
    'where do i start',
  ];

  if (nextStepsSignals.some(signal => lower.includes(signal))) {
    return 'identify_next_steps';
  }

  return 'unclear';
}

/**
 * Detects if user approved the draft message
 * Approval signals from Phase 7 Critical Rules
 */
function detectDraftApproval(userMessage: string): boolean {
  const lower = userMessage.toLowerCase().trim();

  // Approval signals from Phase 7 Critical Rules (line 140-144)
  const approvalSignals = [
    "that's perfect",
    "that looks great",
    "that's great",
    "i like it",
    "that works",
    "that's good",
    "looks good",
    "thank you",
    "thanks",
    "this helps",
    "i'll use that",
    "i'll send that",
    "yes that's it",
    "exactly",
    "perfect",
  ];

  return approvalSignals.some(signal => lower.includes(signal));
}
