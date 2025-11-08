/**
 * Phase 7 Forced Actions
 *
 * Implements trauma-informed Phase 7 entry per Trina's feedback:
 * - Ask user choice BEFORE auto-drafting
 * - Offer: draft message, pause to reflect, or identify next steps
 * - Respect user agency throughout
 */

export interface ForcedActionResponse {
  summary: string;
  next_prompt: string;
  readiness: number;
  suggested_next_phase: string | null;
  context_updates: Record<string, any>;
}

/**
 * Generates forced Phase 7 actions
 */
export function generateForcedPhase7Action(
  action: string,
  context: any
): ForcedActionResponse | null {
  console.log(`🔧 Generating forced Phase 7 action: ${action}`);

  switch (action) {
    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 1: Entry Choice (Trauma-Informed)
    // ═══════════════════════════════════════════════════════════════════
    case 'ask_entry_choice':
      return {
        summary: 'Asking Phase 7 entry choice (trauma-informed approach)',
        next_prompt: `You've identified a path forward. How would you like to move with this?

Would you like to:
• **Draft a message together** to share with your co-parent
• **Pause to reflect** on what you've uncovered today
• **Identify next steps** to take on your own

What feels right for you?`,
        readiness: 0.7,
        suggested_next_phase: 'message',
        context_updates: {
          phase7_entry_choice_asked: true,
        },
      };

    // ═══════════════════════════════════════════════════════════════════
    // User Chose to Pause and Reflect
    // ═══════════════════════════════════════════════════════════════════
    case 'close_with_reflection':
      return {
        summary: 'User chose to pause and reflect - providing closure',
        next_prompt: `I honor that choice. You've already done the important work here — you've named what matters, considered all perspectives, and identified a path forward.

That clarity is the foundation. Sometimes the most powerful next step is sitting with what you've uncovered.

Thank you for trusting this process. You've shown up with courage and intention today.`,
        readiness: 0.9,
        suggested_next_phase: 'message',
        context_updates: {
          session_complete: true,
          chose_reflection_over_drafting: true,
        },
      };

    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 3: Closing Reflection (After Draft Approval)
    // ═══════════════════════════════════════════════════════════════════
    case 'closing_reflection':
      return {
        summary: 'Draft approved - transitioning to closing reflection',
        next_prompt: `That's a strong message — grounded and listener-ready.

🧭 **Closing Reflection**

You've done a brave and thoughtful thing here — not just venting or reacting, but digging into what matters most, staying anchored in your child's needs, and exploring how to move forward with both strength and clarity.

What did you learn about yourself through this reflection?`,
        readiness: 0.9,
        suggested_next_phase: 'message',
        context_updates: {
          closing_reflection_asked: true,
          draft_approved: true,
        },
      };

    // ═══════════════════════════════════════════════════════════════════
    // CHECKPOINT 4: Final Close (After Closing Reflection Answer)
    // ═══════════════════════════════════════════════════════════════════
    case 'final_close':
      // Extract user's learning from their previous message (passed via context)
      const userLearning = context.user_learning || 'what you have uncovered today';

      return {
        summary: 'Closing reflection answered - providing final close',
        next_prompt: `Thank you for showing up with honesty and intention. What you have named today — ${userLearning} — that is the foundation.

Remember: **Alignment does not mean agreement.** It means being centered on what matters most — your child's wellbeing, your values, and moving forward with clarity and purpose.

You have done meaningful work here. Trust it.`,
        readiness: 1.0,
        suggested_next_phase: null,
        context_updates: {
          closing_reflection_complete: true,
          session_complete: true,
        },
      };

    default:
      console.error(`🚨 Unknown forced Phase 7 action: ${action}`);
      return null;
  }
}

/**
 * Helper to check if we're in Phase 7
 */
export function isInPhase7(currentPhase: string): boolean {
  return currentPhase === 'message';
}
