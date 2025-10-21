/**
 * Depth scoring and readiness evaluation for v3.1 Hybrid model
 *
 * Tracks progression within each phase:
 * - 0.0-0.3: Opening (use primary_prompt)
 * - 0.3-0.6: Shallow (use followup_prompts)
 * - 0.6+: Deep (AI-generated exploration)
 */

export interface DepthContext {
  turnsInPhase: number;
  userInput: string;
  conversationHistory: any[];
  currentPhase: string;
  validationKeywords?: string[];
}

export interface UserSignals {
  resonates: boolean;     // "yes", "that resonates", "exactly"
  meaning: boolean;       // "why", "matters", "important", "care about"
  closure: boolean;       // "no", "not now", "I'm good", "that's enough"
  substantive: boolean;   // message length > 50, contains issue markers
}

/**
 * Detect user signal types from input
 */
export function detectUserSignals(userInput: string): UserSignals {
  const lower = userInput.toLowerCase().trim();

  // Resonance signals (agreement, recognition)
  const resonates = /\b(yes|yeah|exactly|that resonates|that'?s right|that'?s it)\b/i.test(lower);

  // Meaning signals (purpose, values, importance)
  const meaning = /\b(why|matters|important|care about|hoping|want|need)\b/i.test(lower);

  // Closure signals (boundary, completion)
  const closure = /^(no|not now|i'?m good|that'?s enough|i think that'?s it)\b/i.test(lower);

  // Substantive engagement (detailed response)
  const substantive = lower.length > 50 ||
    /\b(my (co-?parent|ex|kid|child)|custody|visitation|feel(s|ing)? like)\b/i.test(lower);

  return { resonates, meaning, closure, substantive };
}

/**
 * Score depth progression within current phase (0.0-1.0)
 *
 * Factors:
 * - Turn count (structural progression)
 * - User signals (resonance, meaning-making)
 * - Message substantiveness
 *
 * @param ctx - Depth context
 * @returns Depth score 0.0-1.0
 */
export function scoreDepth(ctx: DepthContext): number {
  let depth = 0.0;

  // Turn count boost (max 0.6 from structure alone)
  // Each turn adds 0.1, capped at 6 turns
  depth += Math.min(ctx.turnsInPhase, 6) / 10;

  // Detect user signals
  const signals = detectUserSignals(ctx.userInput);

  // Resonance boost (user acknowledges/agrees)
  if (signals.resonates) depth += 0.15;

  // Meaning-making boost (user connects to values/purpose)
  if (signals.meaning) depth += 0.10;

  // Substantive engagement boost
  if (signals.substantive) depth += 0.10;

  // Validation keyword detection (phase-specific depth)
  if (ctx.validationKeywords && ctx.validationKeywords.length > 0) {
    const lowerInput = ctx.userInput.toLowerCase();
    let keywordMatches = 0;

    for (const keyword of ctx.validationKeywords) {
      if (lowerInput.includes(keyword.toLowerCase())) {
        keywordMatches++;
      }
    }

    // Each keyword match adds 0.05 (max 0.15 for 3+ keywords)
    depth += Math.min(0.15, keywordMatches * 0.05);
  }

  // Cap at 1.0
  return Math.max(0, Math.min(1.0, depth));
}

export type AdvanceReason = 'threshold_met' | 'force_advance' | 'none';

export interface AdvanceDecision {
  canAdvance: boolean;
  reason: AdvanceReason;
  details?: string;
}

/**
 * Determine if user is ready to advance to next phase
 *
 * Requires BOTH:
 * 1. Validation keywords detected (phase objective met)
 * 2. Depth score >= minimum threshold (sufficient exploration)
 *
 * @param depth - Current depth score
 * @param metKeywords - Whether validation keywords were detected
 * @param minThreshold - Minimum readiness threshold from phase_prompts (default 0.75)
 * @returns Advance decision with reason
 */
export function readyToAdvance(
  depth: number,
  metKeywords: boolean,
  minThreshold: number = 0.75
): AdvanceDecision {
  // Must meet threshold to advance naturally
  if (depth >= minThreshold && metKeywords) {
    return {
      canAdvance: true,
      reason: 'threshold_met',
      details: `depth=${depth.toFixed(2)} >= ${minThreshold}, keywords=true`
    };
  }

  return {
    canAdvance: false,
    reason: 'none',
    details: `depth=${depth.toFixed(2)} < ${minThreshold} or keywords=${metKeywords}`
  };
}

/**
 * Detect if validation keywords are present in AI response
 *
 * This checks if the AI's response indicates the user has met
 * the phase objective (e.g., named issue, identified feeling, etc.)
 *
 * @param aiResponse - AI-generated response text
 * @param validationKeywords - Keywords from phase_prompts table
 * @returns True if keywords detected
 */
export function detectValidationKeywords(
  userInput: string,
  validationKeywords: string[]
): { met: boolean; detected: string[] } {
  if (!validationKeywords || validationKeywords.length === 0) {
    return { met: false, detected: [] };
  }

  const lowerInput = userInput.toLowerCase();
  const detected: string[] = [];

  for (const keyword of validationKeywords) {
    if (lowerInput.includes(keyword.toLowerCase())) {
      detected.push(keyword);
    }
  }

  // Require at least 1 keyword match
  return {
    met: detected.length >= 1,
    detected
  };
}

/**
 * Get prompt strategy based on depth score
 *
 * @param depth - Current depth score
 * @returns Prompt strategy for system prompt composition
 */
export function getPromptStrategy(depth: number): {
  level: 'opening' | 'shallow' | 'deep';
  usePrompt: 'primary' | 'followup' | 'ai_generated';
} {
  if (depth < 0.3) {
    return { level: 'opening', usePrompt: 'primary' };
  }

  if (depth < 0.6) {
    return { level: 'shallow', usePrompt: 'followup' };
  }

  return { level: 'deep', usePrompt: 'ai_generated' };
}
