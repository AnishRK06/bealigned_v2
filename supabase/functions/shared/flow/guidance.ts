/**
 * Guidance Bullet Retrieval for v3.1 Hybrid Model
 *
 * Converts v3_vector.flows into paraphrased guidance bullets
 * that influence AI tone and approach (NOT verbatim output).
 */

import { getPromptStrategy } from './depth.ts';

export interface GuidanceBullets {
  bullets: string[];
  retrieved_ids: string[];
  tags_used: string[];
  source?: 'database' | 'fallback';
}

export interface PromptSnippet {
  id: string;
  flow_node: string;
  content: string;
  tags: string[];
  family: string;  // Extracted family tag (e.g., 'p1_contain', 'bridge_issue_to_feelings')
}

/**
 * Phase-specific fallback guidance when v3_vector.flows returns empty
 * These ensure we NEVER call OpenAI without tone guardrails
 */
const FALLBACK_GUIDANCE: Record<string, string[]> = {
  issue: [
    'Validate briefly without over-praising',
    'Invite naming one concrete situation',
    'Avoid problem-solving; stay with naming',
    'Keep language simple and direct',
    'Maintain warmth without therapy-speak'
  ],
  feelings: [
    'Ask one simple feeling question',
    'Offer containment if user declines',
    'Keep language natural and non-clinical',
    'Invite emotional layers beyond surface anger',
    'Use invitational verbs: maybe, might, could'
  ],
  why: [
    'Tie feelings to values',
    'Ask what matters for the child',
    'Reflect their words back concisely',
    'Connect emotion to deeper purpose/values',
    'Ground in present moment and concrete experience'
  ],
  coparent: [
    'Support perspective-taking without requiring agreement',
    'Honor resistance to empathy work',
    'Keep language simple and direct',
    'Use invitational verbs: maybe, might, could',
    'Maintain warmth without therapy-speak'
  ],
  shoes: [
    'Support perspective-taking without requiring agreement',
    'Honor resistance to empathy work',
    'Keep language simple and direct',
    'Use invitational verbs: maybe, might, could',
    'Maintain warmth without therapy-speak'
  ],
  child: [
    'Center child experience with warmth, not guilt',
    'Gently redirect to child impact when appropriate',
    'Use invitational verbs: maybe, might, could',
    'Keep language simple and direct',
    'Maintain warmth without therapy-speak'
  ],
  choose: [
    'Phase 6 requires three-why recap before options',
    'Options should invite, not direct',
    'Use invitational verbs: maybe, might, could',
    'Keep language simple and direct',
    'Maintain warmth without therapy-speak'
  ],
  message: [
    'Phase 7 requires user language seeds',
    'Co-author in user voice, never use templates',
    'Always include fit-check: "Does this sound like you?"',
    'Close with calm containment',
    'Maintain warmth without therapy-speak'
  ]
};

/**
 * Retrieve guidance bullets from v3_vector.flows
 *
 * NEW (Phase 1-2 Realignment): Returns LITERAL snippet content for new prompt families
 * with family tags. This allows chat-v3 to select bridge vs nudge prompts intelligently.
 *
 * For phases with family tags (issue, feelings), returns literal content.
 * For other phases, returns paraphrased patterns/principles.
 *
 * @param supabase - Supabase client
 * @param phaseKey - Current phase
 * @param depth - Current depth score
 * @param nudgeLevel - Nudge tier (0-3) for adaptive prompting
 * @param excludeIds - Recently used snippet IDs to avoid repeats
 * @returns Guidance bullets + metadata
 */
export async function retrieveGuidanceBullets(
  supabase: any,
  phaseKey: string,
  depth: number,
  nudgeLevel: number = 0,
  excludeIds: string[] = []
): Promise<GuidanceBullets> {
  // Get flows from RPC
  const { data: flowsData, error } = await supabase.rpc('get_v3_flows', {
    p_phase: phaseKey,
    p_status: 'approved'
  });

  if (error) {
    console.error('❌ Error retrieving flows for guidance:', error);
    console.log(`🔄 Using fallback guidance for phase: ${phaseKey}`);
    return {
      bullets: FALLBACK_GUIDANCE[phaseKey] || FALLBACK_GUIDANCE.issue,
      retrieved_ids: [],
      tags_used: ['fallback'],
      source: 'fallback'
    };
  }

  if (!flowsData || flowsData.length === 0) {
    console.log(`⚠️ No flows found for guidance, using fallback for phase: ${phaseKey}`);
    return {
      bullets: FALLBACK_GUIDANCE[phaseKey] || FALLBACK_GUIDANCE.issue,
      retrieved_ids: [],
      tags_used: ['fallback'],
      source: 'fallback'
    };
  }

  // Construct tier tag based on phase and nudge level
  const tierTag = phaseKey === 'issue'
    ? `issue_bridge_tier_${nudgeLevel}`
    : `${phaseKey}_tier_${nudgeLevel}`;

  console.log(`🎯 Looking for tier: ${tierTag} (nudge level: ${nudgeLevel})`);

  // First, try to find flows matching the tier tag (priority)
  let relevant = flowsData.filter((f: any) =>
    f.tags?.includes(tierTag) && !excludeIds.includes(f.id)
  );

  // If no tier-specific flows found, fall back to depth-appropriate strategy
  if (relevant.length === 0) {
    console.log(`⚠️ No tier-specific flows found for ${tierTag}, using depth strategy`);
    const strategy = getPromptStrategy(depth);

    relevant = flowsData.filter((f: any) => {
      if (excludeIds.includes(f.id)) return false;

      if (strategy.level === 'opening') {
        return f.tags?.includes('opening') || f.tags?.includes('invite');
      }
      if (strategy.level === 'shallow') {
        return f.tags?.includes('deepening') || f.tags?.includes('follow_up');
      }
      // Deep level: exploration, depth, bridge, contain
      return f.tags?.includes('exploration') ||
             f.tags?.includes('depth') ||
             f.tags?.includes('bridge') ||
             f.tags?.includes('containment');
    });
  }

  // Extract guidance bullets
  const bullets: string[] = [];
  const ids: string[] = [];
  const tags = new Set<string>();

  // If we have tier-specific flows, use their content directly as example patterns
  const hasTierFlows = relevant.some((f: any) =>
    f.tags?.includes(tierTag)
  );

  if (hasTierFlows) {
    // Use tier-specific content as guidance examples
    for (const flow of relevant.filter((f: any) => f.tags?.includes(tierTag)).slice(0, 3)) {
      bullets.push(flow.content);
      ids.push(flow.id);
      if (flow.tags) {
        flow.tags.forEach((t: string) => tags.add(t));
      }
    }
    console.log(`✅ Using ${bullets.length} tier-specific prompt examples`);
  } else {
    // Fall back to pattern-based guidance extraction
    for (const flow of relevant.slice(0, 8)) {
      // Extract tone/pattern guidance from snippet characteristics
      // Do NOT include exact content - just the pattern/principle

      // Kind-based guidance
      if (flow.kind === 'ack') {
        bullets.push('Validate briefly without over-praising');
      }

    if (flow.kind === 'prompt' && flow.tags?.includes('opening')) {
      bullets.push('Open with warm invitation, not interrogation');
    }

    if (flow.kind === 'prompt' && flow.tags?.includes('deepening')) {
      bullets.push('Deepen with follow-up that builds on what user shared');
    }

    if (flow.kind === 'bridge' && flow.tags?.includes('phase_transition')) {
      bullets.push('Bridge to next phase when validation criteria met');
    }

    if (flow.kind === 'contain') {
      bullets.push('Honor closure signals: "no", "not now", "I\'m good"');
    }

    if (flow.kind === 'nudge' && flow.tags?.includes('child_lens')) {
      bullets.push('Gently redirect to child impact when appropriate');
    }

    // Tag-based guidance
    if (flow.tags?.includes('invitation')) {
      bullets.push('Use invitational verbs: maybe, might, could');
    }

    if (flow.tags?.includes('grounding')) {
      bullets.push('Ground in present moment and concrete experience');
    }

    if (flow.tags?.includes('simple')) {
      bullets.push('Keep language simple and direct');
    }

    if (flow.tags?.includes('warm')) {
      bullets.push('Maintain warmth without therapy-speak');
    }

    // Phase-specific guidance
    if (phaseKey === 'issue' && flow.tags?.includes('validation')) {
      bullets.push('Validate showing up, not the content of the issue');
    }

    if (phaseKey === 'feelings' && flow.tags?.includes('depth')) {
      bullets.push('Invite emotional layers beyond surface anger');
    }

    if (phaseKey === 'why' && flow.tags?.includes('purpose')) {
      bullets.push('Connect emotion to deeper purpose/values');
    }

    if (phaseKey === 'shoes' && flow.tags?.includes('empathy')) {
      bullets.push('Support perspective-taking without requiring agreement');
    }

    if (phaseKey === 'child' && flow.tags?.includes('attunement')) {
      bullets.push('Center child experience with warmth, not guilt');
    }

    if (phaseKey === 'choose' && flow.tags?.includes('three_lenses')) {
      bullets.push('Phase 6 requires three-why recap before options');
      bullets.push('Options should invite, not direct');
    }

    if (phaseKey === 'message' && flow.tags?.includes('coauthor')) {
      bullets.push('Phase 7 requires user language seeds');
      bullets.push('Co-author in user voice, never use templates');
      bullets.push('Always include fit-check: "Does this sound like you?"');
      bullets.push('Close with calm containment');
    }

      // Track metadata
      ids.push(flow.id);
      if (flow.tags) {
        flow.tags.forEach((t: string) => tags.add(t));
      }
    }
  }

  // Deduplicate bullets
  const uniqueBullets = Array.from(new Set(bullets));

  console.log(`💡 Guidance bullets: ${uniqueBullets.length} (from ${relevant.length} flows)`);

  // If we got bullets from DB, great! Otherwise use fallback
  if (uniqueBullets.length > 0) {
    return {
      bullets: uniqueBullets,
      retrieved_ids: ids,
      tags_used: Array.from(tags),
      source: 'database'
    };
  }

  // No bullets from DB flows - use fallback
  console.log(`⚠️ No guidance bullets extracted from flows, using fallback for phase: ${phaseKey}`);
  return {
    bullets: FALLBACK_GUIDANCE[phaseKey] || FALLBACK_GUIDANCE.issue,
    retrieved_ids: [],
    tags_used: ['fallback'],
    source: 'fallback'
  };
}

/**
 * Retrieve prompt snippets by family tag
 *
 * NEW (Phase 1-2 Realignment): Returns literal prompt content with family tags
 * for bridge vs nudge selection in chat-v3.
 *
 * @param supabase - Supabase client
 * @param phaseKey - Current phase ('issue', 'feelings', etc.)
 * @param familyTag - Family tag to filter by (e.g., 'p1_contain', 'bridge_issue_to_feelings', 'p2_feel_tier_1')
 * @param limit - Maximum number of snippets to return (default: 3)
 * @param excludeIds - Recently used snippet IDs to avoid repeats
 * @returns Array of prompt snippets with literal content
 */
export async function retrievePromptsByFamily(
  supabase: any,
  phaseKey: string,
  familyTag: string,
  limit: number = 3,
  excludeIds: string[] = []
): Promise<PromptSnippet[]> {
  // Get flows from RPC
  const { data: flowsData, error } = await supabase.rpc('get_v3_flows', {
    p_phase: phaseKey,
    p_status: 'approved'
  });

  if (error || !flowsData || flowsData.length === 0) {
    console.error(`❌ Error retrieving prompts for family ${familyTag}:`, error);
    return [];
  }

  // Filter by family tag
  const familyFlows = flowsData.filter((f: any) =>
    f.tags?.includes(familyTag) && !excludeIds.includes(f.id)
  );

  if (familyFlows.length === 0) {
    console.warn(`⚠️ No prompts found for family: ${familyTag} in phase: ${phaseKey}`);
    return [];
  }

  // Randomly select up to `limit` prompts to avoid repetition
  const shuffled = familyFlows.sort(() => 0.5 - Math.random());
  const selected = shuffled.slice(0, limit);

  console.log(`✅ Retrieved ${selected.length} prompts from family: ${familyTag}`);

  return selected.map((f: any) => ({
    id: f.id,
    flow_node: f.flow_node,
    content: f.content,
    tags: f.tags || [],
    family: familyTag
  }));
}

/**
 * Detect if user response shows emotional language (for Phase 1 bridge detection)
 *
 * NEW (Phase 1-2 Realignment): Helper to identify when user has naturally moved
 * into emotional territory, signaling readiness for Phase 1→2 bridge.
 *
 * @param userMessage - User's message text
 * @returns Object with detection flag and matched emotion category
 */
export function detectEmotionalLanguage(userMessage: string): {
  hasEmotionalLanguage: boolean;
  emotionCategory?: 'anger' | 'hurt' | 'fear' | 'sadness' | 'anxiety' | 'frustration';
  matchedWords: string[];
} {
  const lowerMessage = userMessage.toLowerCase();

  // Emotion word lists by category
  const emotionPatterns: Record<string, string[]> = {
    anger: ['angry', 'mad', 'pissed', 'furious', 'rage', 'annoyed', 'irritated'],
    hurt: ['hurt', 'pain', 'wounded', 'betrayed', 'disappointed'],
    fear: ['scared', 'afraid', 'terrified', 'worried', 'anxious', 'nervous'],
    sadness: ['sad', 'depressed', 'down', 'blue', 'heartbroken', 'devastated'],
    anxiety: ['anxious', 'stressed', 'overwhelmed', 'panicked', 'tense'],
    frustration: ['frustrated', 'stuck', 'helpless', 'powerless', 'exhausted']
  };

  const matchedWords: string[] = [];
  let emotionCategory: string | undefined;

  // Check each emotion category
  for (const [category, words] of Object.entries(emotionPatterns)) {
    for (const word of words) {
      if (lowerMessage.includes(word)) {
        matchedWords.push(word);
        if (!emotionCategory) {
          emotionCategory = category;
        }
      }
    }
  }

  return {
    hasEmotionalLanguage: matchedWords.length > 0,
    emotionCategory: emotionCategory as any,
    matchedWords
  };
}
