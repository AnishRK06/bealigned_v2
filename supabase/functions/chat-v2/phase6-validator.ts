/**
 * Phase 6 Validator
 *
 * Enforces the mandatory sequence for Phase 6 (Options):
 * 1. Three-Why Recap → User confirms
 * 2. Co-Authoring Invitation → User responds
 * 3. Generate Options
 *
 * This prevents the AI from skipping checkpoints or using forbidden phrases.
 */

export interface Phase6ValidationResult {
  shouldGenerate: boolean;
  forceAction?: string;
  nextAction?: string;
  reason?: string;
  contextUpdates?: Record<string, any>;
}

/**
 * Validates Phase 6 prerequisites and determines what action to take
 */
export function validatePhase6Prerequisites(
  context: any,
  userMessage: string
): Phase6ValidationResult {
  const phase6State = {
    three_why_recap_shown: context.three_why_recap_shown || false,
    three_why_recap_confirmed: context.three_why_recap_confirmed || false,
    user_ideas_requested: context.user_ideas_requested || false,
    options_presented: context.options_presented || false,
  };

  console.log('🔍 Phase 6 Checkpoint Status:', phase6State);
  console.log('📝 User Message:', userMessage);

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 1: Three-Why Recap
  // ═══════════════════════════════════════════════════════════════════

  // Need to show Three-Why Recap
  if (!phase6State.three_why_recap_shown) {
    console.log('🚨 Checkpoint 1 BLOCKED: Need to show Three-Why Recap');
    return {
      shouldGenerate: false,
      forceAction: 'generate_three_why_recap',
      reason: 'Phase 6 requires Three-Why Recap first',
    };
  }

  // Waiting for recap confirmation
  if (phase6State.three_why_recap_shown && !phase6State.three_why_recap_confirmed) {
    console.log('⏳ Waiting for Three-Why Recap confirmation...');

    // Check if user just confirmed
    const confirmationSignals = [
      'yes',
      'it does',
      'that does',
      'accurate',
      'correct',
      'right',
      'exactly',
      "that's right",
      'for sure',
      'yep',
      'yeah',
      'sure',
    ];

    const userConfirmed = confirmationSignals.some((signal) =>
      userMessage.toLowerCase().includes(signal)
    );

    if (userConfirmed) {
      console.log('✅ Checkpoint 1 COMPLETE: User confirmed Three-Why Recap');
      console.log('🚨 Checkpoint 2 REQUIRED: Must ask co-authoring question before options');
      // User just confirmed - FORCE co-authoring question (don't let AI generate freely)
      return {
        shouldGenerate: false,
        forceAction: 'ask_co_authoring_question',
        reason: 'User confirmed Three-Why Recap - must ask co-authoring question next',
        contextUpdates: { three_why_recap_confirmed: true },
      };
    }

    // Check if user is correcting the recap
    const correctionSignals = [
      'no',
      'not quite',
      'wrong',
      'actually',
      'not exactly',
      'i think you got',
      "that's not",
    ];

    const userCorrecting = correctionSignals.some((signal) =>
      userMessage.toLowerCase().includes(signal)
    );

    if (userCorrecting) {
      console.log('🔄 User is correcting Three-Why Recap - need to revise');
      return {
        shouldGenerate: true,
        nextAction: 'handle_recap_correction',
        contextUpdates: { three_why_recap_confirmed: false },
      };
    }

    console.log('⏸️ Still waiting for Three-Why Recap confirmation');
    return {
      shouldGenerate: false,
      forceAction: 'wait_for_confirmation',
      reason: 'Waiting for user to confirm or correct Three-Why Recap',
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 2: Co-Authoring Invitation
  // ═══════════════════════════════════════════════════════════════════

  // Need to ask co-authoring question
  // IMPORTANT: Only force if it hasn't been asked yet (user_ideas_requested = false)
  if (phase6State.three_why_recap_confirmed && !phase6State.user_ideas_requested) {
    console.log('🚨 Checkpoint 2 BLOCKED: Need to ask co-authoring question');
    return {
      shouldGenerate: false,
      forceAction: 'ask_co_authoring_question',
      reason: 'Must ask for user input before presenting options',
    };
  }

  // SAFEGUARD: If co-authoring was already asked but recap confirmation flag is missing,
  // skip this checkpoint to avoid asking twice
  if (!phase6State.three_why_recap_confirmed && phase6State.user_ideas_requested) {
    console.log('⚠️ Warning: user_ideas_requested is true but three_why_recap_confirmed is false');
    console.log('⚠️ This suggests context sync issue - proceeding to avoid duplicate questions');
    // Don't force co-authoring question again - it was already asked
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 3: Generate Options
  // ═══════════════════════════════════════════════════════════════════

  // Waiting for user to respond to co-authoring question
  if (phase6State.user_ideas_requested && !phase6State.options_presented) {
    console.log('✅ Checkpoint 2 COMPLETE: Ready to generate options');

    // User just responded - now we can generate options
    const noIdeaSignals = [
      "i don't know",
      "i dont know",
      'nothing',
      'no clue',
      'not sure',
      'no idea',
    ];

    const userHasNoIdeas = noIdeaSignals.some((phrase) =>
      userMessage.toLowerCase().includes(phrase)
    );

    const userHasIdeas = !userHasNoIdeas && userMessage.trim().length > 5;

    console.log(`💭 User shared ideas: ${userHasIdeas}`);

    return {
      shouldGenerate: true,
      nextAction: 'generate_options',
      contextUpdates: {
        user_shared_ideas: userHasIdeas,
        options_presented: true,
      },
    };
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 4: Option Selection + Affirmation
  // ═══════════════════════════════════════════════════════════════════

  // Check if user selected an option (with or without options_presented flag)
  // The flag can be unreliable due to context persistence timing, so we also
  // check for option selection language as a fallback
  if (!context.option_affirmed) {
    const optionSelected = detectOptionSelection(userMessage);

    if (optionSelected) {
      // Additional check: Make sure we've asked the co-authoring question already
      // (to avoid false positives before options are shown)
      if (phase6State.user_ideas_requested) {
        console.log(`✅ User selected option: "${optionSelected}"`);

        // SPECIAL CASE: User wants to combine/blend options (all or specific ones)
        // Let AI generate the blended approach immediately (don't force affirmation yet)
        if (optionSelected === 'combine_options' || optionSelected === 'combine_specific_options') {
          console.log('🎨 User requested to combine options - allowing AI to generate blended approach');
          return {
            shouldGenerate: true,
            nextAction: 'generate_blended_approach',
            reason: 'User wants to combine options - AI will integrate selected options',
            contextUpdates: {
              selected_option: optionSelected,
              user_requested_blend: true,
              options_presented: true,
            },
          };
        }

        // For all other option selections, force affirmation
        console.log('🚨 Checkpoint 4 REQUIRED: Must affirm option before proceeding to Phase 7');

        return {
          shouldGenerate: false,
          forceAction: 'affirm_option_selection',
          reason: 'User selected option - must ask if they want help drafting message',
          contextUpdates: {
            selected_option: optionSelected,
            options_presented: true,  // Set the flag here if it's missing
          },
        };
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════
  // CHECKPOINT 5: Handle Drafting Decision (Yes/No to message drafting)
  // ═══════════════════════════════════════════════════════════════════

  // After asking "Would you like help drafting...", check user's response
  if (context.awaiting_drafting_decision && !context.drafting_decision_made) {
    const wantsDrafting = detectDraftingConsent(userMessage);

    if (wantsDrafting === 'yes') {
      console.log('✅ User wants help drafting - will advance to Phase 7 with choice prompt');
      return {
        shouldGenerate: true, // Let AI advance to Phase 7
        nextAction: 'advance_to_phase7_with_choice',
        contextUpdates: {
          drafting_decision_made: true,
          user_wants_drafting: true,
        },
      };
    } else if (wantsDrafting === 'no') {
      console.log('🚫 User declined drafting - providing alternate closure');
      return {
        shouldGenerate: false,
        forceAction: 'close_without_drafting',
        reason: 'User declined message drafting',
        contextUpdates: {
          drafting_decision_made: true,
          user_wants_drafting: false,
        },
      };
    }
    // If unclear, let AI handle naturally
  }

  // ═══════════════════════════════════════════════════════════════════
  // All checkpoints passed - normal Phase 6 flow (option rejection, etc.)
  // ═══════════════════════════════════════════════════════════════════

  console.log('✅ All checkpoints passed - normal Phase 6 flow');
  return {
    shouldGenerate: true,
    nextAction: 'normal_flow',
    contextUpdates: {},
  };
}

/**
 * Detects if user consented to message drafting
 */
function detectDraftingConsent(userMessage: string): 'yes' | 'no' | 'unclear' {
  const lower = userMessage.toLowerCase().trim();

  // Yes signals
  const yesSignals = ['yes', 'yeah', 'yep', 'sure', 'okay', 'ok', 'please', 'that would be great', 'i would', "let's", 'sounds good'];
  if (yesSignals.some(signal => lower.includes(signal))) {
    return 'yes';
  }

  // No signals
  const noSignals = ['no', 'nah', 'not right now', "i don't think so", 'maybe later', "i'll do it myself", "i'd rather not"];
  if (noSignals.some(signal => lower.includes(signal))) {
    return 'no';
  }

  return 'unclear';
}

/**
 * Detects if user selected an option from the numbered list
 * Returns the option text/number if detected, null otherwise
 */
function detectOptionSelection(userMessage: string): string | null {
  const lower = userMessage.toLowerCase().trim();

  // Pattern 1: Just a number ("1", "2", "3")
  if (/^[1-3]$/.test(lower)) {
    return `option ${lower}`;
  }

  // Pattern 2: "option X" or "option #X"
  const optionMatch = lower.match(/option\s*#?\s*([1-3])/);
  if (optionMatch) {
    return `option ${optionMatch[1]}`;
  }

  // Pattern 3: "I like option X" or "I'll try option X"
  const likeMatch = lower.match(/(i\s+like|i'll\s+try|i\s+choose|i\s+want|i'll\s+go\s+with)\s+option\s*#?\s*([1-3])/);
  if (likeMatch) {
    return `option ${likeMatch[2]}`;
  }

  // Pattern 4: "the first/second/third one"
  if (lower.match(/(the\s+)?first(\s+one)?/)) {
    return 'option 1';
  }
  if (lower.match(/(the\s+)?second(\s+one)?/)) {
    return 'option 2';
  }
  if (lower.match(/(the\s+)?third(\s+one)?/)) {
    return 'option 3';
  }

  // Pattern 5: User wants to combine/blend options ("let's combine them", "blend them", "combine all")
  if (lower.match(/(let'?s\s+)?(combine|blend|merge)\s+(them|these|those|all)/)) {
    return 'combine_options';
  }

  if (lower.match(/combine|blend|merge/)) {
    return 'combine_options';
  }

  // Pattern 5b: User selects multiple specific options to combine
  // "1 and 3", "2,3", "2 and 3", "1 and 2", "options 1 and 2", "i like 1 and 3"
  // "the first and third", "the first two", "the last 2"

  // Check for number combinations: "1 and 3", "2,3", "2 and 3"
  if (lower.match(/\b([1-3])\s*(and|,)\s*([1-3])\b/)) {
    return 'combine_specific_options';
  }

  // Check for ordinal combinations: "the first and third", "first and second", "second and third"
  if (lower.match(/(first|second|third)\s+(and|,)\s+(first|second|third)/)) {
    return 'combine_specific_options';
  }

  // Check for "the first two" or "the last two"
  if (lower.match(/(the\s+)?(first|last)\s+two/)) {
    return 'combine_specific_options';
  }

  // Check for "options 1 and 2" or "option 1 and 3"
  if (lower.match(/options?\s+([1-3])\s+(and|,)\s+([1-3])/)) {
    return 'combine_specific_options';
  }

  // Check for "i like 1 and 3" or "i want 2 and 3"
  if (lower.match(/(i\s+like|i\s+want|i'll\s+try)\s+([1-3])\s+(and|,)\s+([1-3])/)) {
    return 'combine_specific_options';
  }

  // Pattern 6: User likes all options ("yes all of those", "all of those are good", "i like all of them")
  // Handle various formats: "yes, all of those" / "sure all of those" / "all of those are ok"
  if (lower.match(/(yes|yeah|sure|ok|okay)[\s,]+all\s+of\s+(those|these|them)(\s+(are|look|sound)\s+(good|great|fine|perfect|close|wonderful|ok|okay))?/)) {
    return 'all_options';
  }

  if (lower.match(/all\s+(of\s+)?(those|these|them|three)(\s+(are|look|sound)\s+(good|great|fine|perfect|ok|okay))?/)) {
    return 'all_options';
  }

  if (lower.match(/i\s+like\s+all/)) {
    return 'all_options';
  }

  // Pattern 6: General positive response to options ("yes those are good", "those work", "those all sound great")
  // With or without "yes" at the start
  if (lower.match(/^(yes|yeah|yep)[\s,]+(those|these|they)\s+(all\s+)?(are|look|sound|seem)\s+(good|great|fine|perfect|close|wonderful)/)) {
    return 'multiple_options';
  }

  // Pattern 6b: Positive response without "yes" ("those sound great", "those all look good", "those work")
  if (lower.match(/^(those|these|they)\s+(all\s+)?(are|look|sound|seem|work)\s+(good|great|fine|perfect|close|wonderful)/)) {
    return 'multiple_options';
  }

  // Pattern 7: User is indecisive ("you suggest", "you choose", "i don't know")
  if (lower.match(/(you\s+suggest|you\s+choose|you\s+decide|i\s+don'?t\s+know|not\s+sure)/)) {
    return 'user_indecisive';
  }

  // No option selection detected
  return null;
}

/**
 * Detects forbidden phrases in AI responses
 */
export function detectForbiddenPhrases(
  aiResponse: string,
  phase: string
): { violated: boolean; phrases: string[] } {
  if (phase !== 'options') {
    return { violated: false, phrases: [] };
  }

  const forbiddenPhrases = [
    "what's one thing you could try",
    "what have you already tried",
    "which option feels most possible",
    "let's aim for small, doable steps",
    "what's one small thing you could do",
    "what have you considered trying",
  ];

  const lowerResponse = aiResponse.toLowerCase();
  const violations = forbiddenPhrases.filter((phrase) => lowerResponse.includes(phrase));

  if (violations.length > 0) {
    console.error('🚨 PHASE 6 VIOLATION DETECTED 🚨');
    console.error('Forbidden phrases found:', violations);
    console.error('Full AI response:', aiResponse);

    return { violated: true, phrases: violations };
  }

  return { violated: false, phrases: [] };
}

/**
 * Detects if AI re-asked the co-authoring question after options were presented
 * Returns override response if violation detected
 */
export function detectCoauthoringRepetition(
  aiResponse: string,
  context: any,
  conversationHistory?: string
): { violated: boolean; overrideResponse?: string; reason?: string } {
  const lowerResponse = aiResponse.toLowerCase();

  // Check if response contains the co-authoring question
  const coauthoringSignals = [
    "before i offer some ideas",
    "what's already on your mind",
    "what have you been considering",
    "what feels most possible to you"
  ];

  const hasCoauthoringQuestion = coauthoringSignals.some(signal =>
    lowerResponse.includes(signal)
  );

  if (!hasCoauthoringQuestion) {
    return { violated: false };
  }

  // Check if we've already presented options
  // This happens when:
  // 1. user_ideas_requested is true (co-authoring already happened)
  // 2. options_presented is true (we showed numbered options)
  // 3. The response itself contains numbered options (detection independent of flags)
  // 4. Recent conversation history shows numbered options were presented

  const optionsAlreadyPresented =
    context.user_ideas_requested === true ||
    context.options_presented === true;

  // ADDITIONAL CHECK: Scan the AI's own response for numbered options
  // If the current response contains "1. **" and "2. **" and "3. **", then we're presenting options
  // which means we DEFINITELY shouldn't be asking "before I offer ideas"
  const responseHasNumberedOptions =
    /1\.\s+\*\*/.test(aiResponse) &&
    /2\.\s+\*\*/.test(aiResponse) &&
    /3\.\s+\*\*/.test(aiResponse);

  // CRITICAL CHECK: Scan conversation history for numbered options in last 3 messages
  const historyHasNumberedOptions = conversationHistory
    ? (/1\.\s+\*\*/.test(conversationHistory) &&
       /2\.\s+\*\*/.test(conversationHistory) &&
       /3\.\s+\*\*/.test(conversationHistory))
    : false;

  // CRITICAL CHECK: Has co-authoring question already appeared in history?
  const coauthoringAlreadyAsked = conversationHistory
    ? coauthoringSignals.some(signal => conversationHistory.toLowerCase().includes(signal))
    : false;

  // 🚨 EMERGENCY ABSOLUTE CHECK: If co-authoring question appears in history AT ALL, this is a violation
  // This catches repetitions regardless of flags, options, or any other state
  const absoluteRepetitionCheck = conversationHistory && conversationHistory.length > 0
    ? conversationHistory.toLowerCase().includes("before i offer some ideas")
    : false;

  console.log('🔍 CO-AUTHORING DETECTION CHECK:');
  console.log('  - optionsAlreadyPresented:', optionsAlreadyPresented);
  console.log('  - responseHasNumberedOptions:', responseHasNumberedOptions);
  console.log('  - historyHasNumberedOptions:', historyHasNumberedOptions);
  console.log('  - coauthoringAlreadyAsked:', coauthoringAlreadyAsked);
  console.log('  - absoluteRepetitionCheck:', absoluteRepetitionCheck);
  console.log('  - conversationHistory length:', conversationHistory?.length || 0);

  if (optionsAlreadyPresented || responseHasNumberedOptions || historyHasNumberedOptions || coauthoringAlreadyAsked || absoluteRepetitionCheck) {
    console.error('🚨 CO-AUTHORING REPETITION VIOLATION DETECTED 🚨');
    console.error('🚨 AI re-asked co-authoring question after presenting options');
    console.error('🚨 Detection reasons:', {
      optionsAlreadyPresented,
      responseHasNumberedOptions,
      historyHasNumberedOptions,
      coauthoringAlreadyAsked
    });
    console.error('🚨 Context flags:', {
      user_ideas_requested: context.user_ideas_requested,
      options_presented: context.options_presented
    });
    console.error('🚨 Full response:', aiResponse);

    // Determine correct override based on what user said
    // Default: assume they're selecting/affirming options
    const overrideResponse = `That's wonderful — you're seeing how these could work together. Would you like help drafting a message that blends these approaches?`;

    return {
      violated: true,
      overrideResponse,
      reason: 'Co-authoring question repeated after options presented'
    };
  }

  return { violated: false };
}

/**
 * Logs Phase 6 violations for monitoring
 */
export async function logPhase6Violation(
  supabaseClient: any,
  violation: {
    session_id: string;
    violation_type: string;
    phrases?: string[];
    full_response?: string;
    context?: any;
  }
) {
  try {
    console.log('📊 Logging Phase 6 violation to database');

    // Log to admin_phase_health table if it exists
    const { error } = await supabaseClient.from('admin_phase_health').insert({
      session_id: violation.session_id,
      phase_number: 6,
      violation_type: violation.violation_type,
      violation_details: {
        forbidden_phrases: violation.phrases,
        full_response: violation.full_response,
        context: violation.context,
      },
      detected_at: new Date().toISOString(),
    });

    if (error) {
      console.error('Failed to log Phase 6 violation:', error);
    } else {
      console.log('✅ Phase 6 violation logged successfully');
    }
  } catch (err) {
    console.error('Error logging Phase 6 violation:', err);
  }
}
