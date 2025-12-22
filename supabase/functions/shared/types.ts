/**
 * Shared Types for BeAligned Chat Versioning System
 * Used across all chat versions (v1, v2, v3)
 */

// Re-export types from chat-v2 for backwards compatibility
export type FlowPhase =
  | 'issue'
  | 'feelings'
  | 'why'
  | 'coparent'
  | 'child'
  | 'options'
  | 'message'

export interface FlowContext {
  issue?: string
  feelings?: string
  why?: string
  coparent?: string
  child?: string
  options?: string[]
  chosenOption?: string
  finalReflection?: string
}

export interface FlowState {
  readiness: number
  context: FlowContext
  lastPrompt: string
  lastResponse: string
  conversationHistory: Array<{
    role: 'user' | 'assistant'
    content: string
    readiness?: number
    timestamp: string
    phase?: string
  }>
  // Adaptive nudge system tracking
  nudge_level?: Record<string, number>  // Track nudge tier (0-3) per phase
  prompt_classes_history?: Record<string, string[]>  // Track last used prompt classes per phase to prevent repeats
  last_used_snippet_ids?: string[]  // Track recently used snippet IDs for diversity
}

export interface AIReflectionRequest {
  userInput: string
  currentPhase: FlowPhase
  flowState: FlowState
  sessionId: string
  sessionContext?: Record<string, any>
}

export interface AIReflectionResponse {
  summary: string
  next_prompt: string
  readiness: number
  suggested_next_phase?: FlowPhase | null
  context_updates: Partial<FlowContext>
}

export const READINESS_THRESHOLD = 0.7

// =====================================================
// MODEL CONFIGURATION TYPES
// =====================================================

export interface ModelConfig {
  model: string
  temperature: number
  max_tokens: number
}

export interface SessionConfig {
  ai_model?: string | null
  temperature?: number | null
  max_tokens?: number | null
  version_config?: Record<string, any> | null
}

// =====================================================
// RETRIEVAL TYPES (V3)
// =====================================================

export interface RetrievalResult {
  source: 'principle' | 'exemplar' | 'flow'
  id: string
  score: number
  snippet: string
  metadata?: Record<string, any>
}

export interface RetrievalContext {
  phase: FlowPhase
  userInput: string
  flowState: FlowState
  retrievalMode: 'disabled' | 'v3'
}

// =====================================================
// TELEMETRY TYPES
// =====================================================

export interface TraceEntry {
  session_id: string
  model: string
  temperature: number
  max_output_tokens: number
  retrieved_ids?: string[]
  readiness: number
  phase: FlowPhase
  timestamp: string
}
