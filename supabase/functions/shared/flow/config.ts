/**
 * V3 Flow Configuration Runtime Loader
 *
 * Merges database configuration with safe code defaults.
 * DB values override code defaults when available.
 * Falls back to code if DB unavailable.
 */

import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

export type PhaseCfg = {
  phase: string
  next_phase: string | 'final'
  min_readiness_to_advance: number
  max_reprompts: number
  allow_deepthink: boolean
  substate_order: string[] | null
  enabled: boolean
  validation_keywords?: string[]  // Database-driven validation keywords
  response_guidance?: string  // Database-driven AI guidance (from ai_guidance column)
  phase_number?: number  // Phase number (1-7) from database
  phase_header?: string  // Phase name/header from database (simple name)
  phase_label?: string  // Full formatted phase label from DB (e.g. "🌊 PHASE 2: WHAT'S BENEATH THAT?")
  phase_emoji?: string  // Phase emoji from DB (e.g. "🌊")
}

/**
 * Map phase_number from phase_prompts to canonical phase keys
 */
const PHASE_NUMBER_TO_KEY: Record<number, string> = {
  1: 'issue',
  2: 'feelings',
  3: 'why',
  4: 'perspective',
  5: 'options',
  6: 'choose',
  7: 'message'
}

/**
 * Code defaults - used as fallback if DB unavailable
 * These mirror the seed data but ensure system works without DB
 */
const CODE_DEFAULTS: Record<string, PhaseCfg> = {
  issue: {
    phase: 'issue',
    next_phase: 'feelings',
    min_readiness_to_advance: 0.55,  // Lower threshold for Phase 1 - advance when emotional weight + engagement detected
    max_reprompts: 2,
    allow_deepthink: false,
    substate_order: null,
    enabled: true
  },
  feelings: {
    phase: 'feelings',
    next_phase: 'why',
    min_readiness_to_advance: 0.90,  // Raised to ensure reflection is landed
    max_reprompts: 2,
    allow_deepthink: false,
    substate_order: null,
    enabled: true
  },
  why: {
    phase: 'why',
    next_phase: 'perspective',
    min_readiness_to_advance: 0.90,  // Raised to gate perspective appropriately
    max_reprompts: 2,
    allow_deepthink: false,
    substate_order: null,
    enabled: true
  },
  perspective: {
    phase: 'perspective',
    next_phase: 'options',
    min_readiness_to_advance: 0.7,
    max_reprompts: 2,
    allow_deepthink: false,
    substate_order: null,
    enabled: true
  },
  options: {
    phase: 'options',
    next_phase: 'choose',
    min_readiness_to_advance: 0.7,
    max_reprompts: 2,
    allow_deepthink: false,
    substate_order: null,
    enabled: true
  },
  choose: {
    phase: 'choose',
    next_phase: 'message',
    min_readiness_to_advance: 0.7,
    max_reprompts: 2,
    allow_deepthink: false,
    substate_order: null,
    enabled: true
  },
  message: {
    phase: 'message',
    next_phase: 'final',
    min_readiness_to_advance: 0.7,
    max_reprompts: 2,
    allow_deepthink: true,
    substate_order: ['integrate', 'option', 'coauthor', 'fitcheck', 'contain'],
    enabled: true
  }
}

/**
 * Load flow configuration from phase_prompts table and merge with code defaults
 *
 * @param supabaseClient - Supabase client with service role access
 * @returns Merged configuration map by phase
 */
export async function loadFlowConfig(supabaseClient: SupabaseClient): Promise<Record<string, PhaseCfg>> {
  try {
    const { data, error} = await supabaseClient
      .from('phase_prompts')
      .select('phase_number, phase_name, response_guidance, validation_keywords, phase_label, phase_emoji')
      .order('phase_number')

    if (error) {
      throw new Error(`❌ CRITICAL: Failed to load phase_prompts from database: ${error.message}`)
    }

    if (!data || data.length === 0) {
      throw new Error('❌ CRITICAL: No phase_prompts rows found in database. System requires database governance.')
    }

    // Start with code defaults, merge DB values
    const merged = { ...CODE_DEFAULTS }

    for (const row of data) {
      // Map phase_number to canonical phase key
      const phaseKey = PHASE_NUMBER_TO_KEY[row.phase_number]

      if (!phaseKey) {
        console.warn(`⚠️ Unknown phase_number: ${row.phase_number}, skipping`)
        continue
      }

      // Get code default for this phase
      const codeDefault = CODE_DEFAULTS[phaseKey]

      if (!codeDefault) {
        console.warn(`⚠️ No code default for phase: ${phaseKey}, skipping`)
        continue
      }

      // Parse validation_keywords from JSONB
      let validationKeywords: string[] = []
      if (row.validation_keywords) {
        if (Array.isArray(row.validation_keywords)) {
          validationKeywords = row.validation_keywords
        } else if (typeof row.validation_keywords === 'object') {
          // JSONB might come as object, try to extract array
          validationKeywords = Object.values(row.validation_keywords).filter(v => typeof v === 'string')
        }
      }

      // Merge DB governance with code defaults
      merged[phaseKey] = {
        ...codeDefault,
        validation_keywords: validationKeywords.length > 0 ? validationKeywords : undefined,
        response_guidance: row.response_guidance || undefined,
        phase_number: row.phase_number || undefined,
        phase_header: row.phase_name || undefined,
        phase_label: row.phase_label || undefined,
        phase_emoji: row.phase_emoji || undefined
      }
    }

    console.log(`✅ Loaded flow config for ${Object.keys(merged).length} phases from phase_prompts`)
    return merged

  } catch (err) {
    console.error('❌ Exception loading phase_prompts:', err)
    return CODE_DEFAULTS
  }
}

/**
 * Determine if user's readiness score meets threshold to advance
 *
 * @param readiness - Computed readiness score (0.0-1.0)
 * @param cfg - Phase configuration
 * @returns True if ready to advance
 */
export function canAdvance(readiness: number, cfg: PhaseCfg): boolean {
  return readiness >= cfg.min_readiness_to_advance
}

/**
 * Check if reprompt limit has been exceeded
 *
 * @param repromptCount - Number of times user has been re-prompted in this phase
 * @param cfg - Phase configuration
 * @returns True if max reprompts exceeded (force advance)
 */
export function shouldForceAdvance(repromptCount: number, cfg: PhaseCfg): boolean {
  return repromptCount >= cfg.max_reprompts
}

/**
 * Get next substate in message phase flow
 *
 * @param currentSubstate - Current substate
 * @param cfg - Phase configuration (must be 'message' phase)
 * @returns Next substate or null if end of flow
 */
export function getNextSubstate(currentSubstate: string | null, cfg: PhaseCfg): string | null {
  if (!cfg.substate_order || cfg.substate_order.length === 0) {
    return null
  }

  if (!currentSubstate) {
    return cfg.substate_order[0]
  }

  const currentIndex = cfg.substate_order.indexOf(currentSubstate)
  if (currentIndex === -1 || currentIndex === cfg.substate_order.length - 1) {
    return null // End of substates
  }

  return cfg.substate_order[currentIndex + 1]
}
