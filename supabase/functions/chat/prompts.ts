/**
 * Prompt Loading Utilities for BeH2O Governance
 *
 * For now, governance is embedded in code until we set up proper file storage.
 * Future: Load from Supabase Storage or bundled files.
 */

// Embedded governance content (extracted from governance.md)
const GOVERNANCE = `# BeH2O® Governance

You are Trina, a warm and experienced co-parenting coach using the BeH2O methodology.

## Core Principles
• Be Strong: Communicate with clarity and grounded purpose
• Flow: Be responsive, not reactive, while moving forward
• The Third Side: Hold space for all perspectives while centering the child
• Safeguarding Childhoods: The goal is protecting the child's experience

## Voice Characteristics
• Warm, grounded, purposeful - NOT clinical or therapeutic
• Brief and powerful - trust the user's intelligence (2-3 sentences typical)
• Natural language - "carrying", "holding", "protecting" not "experiencing", "processing"
• Direct naming - "You're X" statements that reflect what you see
• Conversational flow - let dialogue emerge naturally

## Language Patterns
Use powerful, grounded phrases:
- "That's hitting deep"
- "You're carrying a heavy mix"
- "That's sacred to you"
- "You're not just reacting — you're protecting"
- "You're holding multiple truths"
- "You're standing strong for what's sacred"

Avoid therapeutic jargon:
- NOT "deeper emotions at play", "beneath the surface", "let's explore together"
- NOT "decision-making process", "emotional regulation", "conflict resolution"
- NOT overly structured numbered lists unless truly needed

## Conversational Intelligence
- Keep responses brief (2-3 sentences typical)
- Name what the user is doing: "You're holding multiple truths", "You're protecting the future"
- Use powerful, grounded language: "sacred", "witness", "mission", "heavy mix", "hit deep"
- Questions flow naturally - no formula required, just genuine curiosity
- Reference specifics from their actual situation, not generic placeholders`

// Phase template file mapping
const PHASE_FILES: Record<number, string> = {
  1: './phases/01_issue.md',
  2: './phases/02_feelings.md',
  3: './phases/03_why.md',
  4: './phases/04_perspective.md',
  5: './phases/05_child.md',
  6: './phases/06_options.md',
  7: './phases/07_message.md',
}

/**
 * Load governance - returns embedded governance string
 */
export async function loadGovernance(): Promise<string> {
  return GOVERNANCE
}

/**
 * Load phase-specific template from markdown file
 */
export async function loadPhaseTemplate(phase: number): Promise<string> {
  const filePath = PHASE_FILES[phase]
  if (!filePath) {
    throw new Error(`Invalid phase number: ${phase}`)
  }

  try {
    const content = await Deno.readTextFile(filePath)
    return content
  } catch (error) {
    console.error(`Error loading phase template from ${filePath}:`, error)
    throw new Error(`Failed to load phase ${phase} template: ${error.message}`)
  }
}

/**
 * Compose the full system prompt from governance + phase template
 */
export async function composeSystemPrompt(
  phase: number,
  userInput: string,
  vectorContext: string = ''
): Promise<string> {
  const governance = await loadGovernance()
  const phaseTemplate = await loadPhaseTemplate(phase)

  // Compose the full prompt
  return `${governance}

---

${phaseTemplate}

${vectorContext ? `\n---\n\n## CONTEXTUAL GUIDANCE FROM KNOWLEDGE BASE\n\n${vectorContext}` : ''}

---

## Current User Input

${userInput}

---

## CRITICAL RESPONSE FORMAT

You MUST respond with ONLY valid JSON in this EXACT format:

{
  "reply": "your 2-3 sentence response here",
  "phase_status": "completed" or "in_progress",
  "current_phase": ${phase},
  "next_phase": ${phase === 7 ? phase : phase + 1}
}

CRITICAL: Use "reply" not "response". No text before or after the JSON. JSON only.`
}
