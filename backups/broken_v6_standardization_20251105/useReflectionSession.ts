import { useState, useCallback, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'expo-router'
import debug from '../lib/debugLogger'
import { useAdmin } from '../contexts/AdminContext'
import { getAIGeneratedWelcome } from '../lib/welcomePrompts'

/**
 * Phase name mapping for chat-v6
 */
const PHASE_NAMES: { [key: number]: string } = {
  1: "LET'S NAME IT",
  2: "WHAT'S BENEATH THAT?",
  3: "YOUR WHY",
  4: "STEP INTO YOUR CO-PARENT'S SHOES",
  5: "SEE THROUGH YOUR CHILD'S EYES",
  6: "EXPLORE ALIGNED OPTIONS",
  7: "CHOOSE + COMMUNICATE"
}

/**
 * useReflectionSession - Simplified v6-only hook
 *
 * This hook manages reflection sessions using ONLY the chat-v6 edge function
 * (OpenAI gpt-4o-2024-11-20 with Responses API).
 *
 * All new sessions are created as v6. Old sessions (v2/v3/v5) can be viewed
 * but users should create new v6 sessions to continue reflecting.
 */

export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  metadata?: {
    isGreeting?: boolean
    isPhaseHeader?: boolean
    phase?: number
    phase_label?: string
    phase_emoji?: string
    phase_changed?: boolean
    next_phase_hint?: string | null
    draft_message?: string
  }
}

export interface ReflectionSession {
  id: string | null
  currentStep: number
  chatVersion: number
  responses: Record<string, any>
  isComplete: boolean
  summary?: string
  threadId?: string | null
}

interface UseReflectionSessionReturn {
  session: ReflectionSession
  messages: Message[]
  sendMessage: (content: string, options?: { hidden?: boolean }) => Promise<void>
  startSession: () => Promise<string | null>
  createNewSession: () => Promise<string | null>
  startNewSession: () => Promise<string | null>
  resetSession: () => void
  updateMessages: (updater: (prevMessages: Message[]) => Message[]) => void
  loading: boolean
  error: string | null
  isTyping: boolean
  isPhaseTransitioning: boolean
}

interface UseReflectionSessionOptions {
  onSessionUpdated?: (sessionId: string, updates: any) => void
}

export function useReflectionSession(
  sessionId?: string | null,
  options?: UseReflectionSessionOptions,
  phases?: any[]
): UseReflectionSessionReturn {
  const [session, setSession] = useState<ReflectionSession>({
    id: null,
    currentStep: 1,
    chatVersion: 6, // Always v6
    responses: {},
    isComplete: false,
    threadId: null
  })

  const [messages, setMessages] = useState<Message[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isTyping, setIsTyping] = useState(false)
  const [isPhaseTransitioning, setIsPhaseTransitioning] = useState(false)
  const [isCreatingSession, setIsCreatingSession] = useState(false)
  const router = useRouter()
  const { adminViewEnabled, isActualAdmin } = useAdmin()

  // Load session history for sidebar
  const loadSessionHistory = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return []

    const { data: sessions, error: sessionError } = await supabase
      .from('reflection_sessions')
      .select('*')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })

    if (sessionError) {
      console.error('Error loading session history:', sessionError)
      return []
    }

    return sessions || []
  }

  /**
   * Load a specific session by ID
   * Clears messages immediately to prevent old messages from persisting
   */
  const loadSpecificSession = async (specificSessionId: string) => {
    try {
      // Guard against temporary placeholder session IDs
      if (specificSessionId === '__RELOADING__') {
        return
      }

      // Clear messages immediately when switching sessions
      // This prevents old messages from persisting during the load
      setMessages([])

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Load the specific session
      const { data: sessionData, error: sessionError } = await supabase
        .from('reflection_sessions')
        .select('*')
        .eq('id', specificSessionId)
        .eq('owner_id', user.id)
        .single()

      if (sessionError) {
        console.error('Error loading session:', sessionError)
        setMessages([])
        return
      }

      if (sessionData) {
        setSession({
          id: sessionData.id,
          currentStep: sessionData.current_step || 1,
          chatVersion: sessionData.chat_version ?? 6,
          responses: sessionData.step_data || {},
          isComplete: sessionData.status === 'completed',
          threadId: sessionData.thread_id || null
        })

        // Load messages for this specific session
        const { data: messages, error: messagesError } = await supabase
          .from('reflection_messages')
          .select('*')
          .eq('session_id', specificSessionId)
          .order('created_at', { ascending: true })

        if (messagesError) {
          console.error('Error loading messages:', messagesError)
        }

        // Always explicitly set messages - even if empty array
        setMessages(messages?.map(m => ({
          id: m.id,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          timestamp: new Date(m.created_at),
          metadata: m.metadata
        })) || [])
      } else {
        // If session doesn't exist, clear messages
        setMessages([])
      }
    } catch (error) {
      console.error('Error loading specific session:', error)
      // Error loading specific session - clear messages to prevent stale data
      setMessages([])
    }
  }

  /**
   * Load or create the default session
   * Used when no specific session ID is provided
   */
  const loadOrCreateSession = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Try to load most recent session
      const { data: recentSession, error: recentError } = await supabase
        .from('reflection_sessions')
        .select('*')
        .eq('owner_id', user.id)
        .eq('status', 'in_progress')
        .order('created_at', { ascending: false })
        .limit(1)
        .single()

      if (recentSession && !recentError) {
        // Load existing session
        await loadSpecificSession(recentSession.id)
      } else {
        // No existing session - start fresh (will create on first message)
        setSession({
          id: null,
          currentStep: 1,
          chatVersion: 6,
          responses: {},
          isComplete: false,
          threadId: null
        })
        setMessages([])
      }
    } catch (error) {
      console.error('Error in loadOrCreateSession:', error)
    }
  }

  /**
   * useEffect to load session when sessionId changes
   */
  useEffect(() => {
    if (sessionId) {
      loadSpecificSession(sessionId)
    } else {
      loadOrCreateSession()
    }
  }, [sessionId])

  /**
   * Reset session state completely
   */
  const resetSession = useCallback(() => {
    setSession({
      id: null,
      currentStep: 1,
      chatVersion: 6,
      responses: {},
      isComplete: false,
      threadId: null
    })
    setMessages([])
    setError(null)
  }, [])

  /**
   * Create a new v6 session
   * This is the ONLY session creation function - always creates v6
   */
  const startSession = async (): Promise<string | null> => {
    // Prevent duplicate session creation
    if (isCreatingSession) {
      debug.session('🚫 Session creation already in progress, skipping...')
      return null
    }

    try {
      setIsCreatingSession(true)
      setLoading(true)
      setError(null)

      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('Please sign in to start a session')
      }

      debug.session('📌 Creating new v6 session')

      // Create new session in database - ALWAYS v6
      const { data, error: sessionError } = await supabase
        .from('reflection_sessions')
        .insert({
          owner_id: user.id,
          chat_version: 6, // Hard-coded v6
          current_step: 1,
          step_data: {},
          status: 'in_progress'
        })
        .select()
        .single()

      if (sessionError) throw sessionError

      setSession({
        id: data.id,
        currentStep: 1,
        chatVersion: 6,
        responses: {},
        isComplete: false,
        threadId: null
      })

      debug.session('🤖 v6: Generating Phase 1 welcome...')

      // Initialize with empty messages
      setMessages([])

      // Generate Phase 1 welcome message using BeH2O-powered welcome system
      try {
        const greetingContent = await getAIGeneratedWelcome()
        debug.ai('✅ Welcome generated:', greetingContent?.substring(0, 100))

        const phase1Message: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: `**1. LET'S NAME IT**\n\n${greetingContent}`,
          timestamp: new Date(),
          metadata: {
            isPhaseHeader: true,
            phase: 1,
            isInitialGreeting: true
          }
        }

        // Display welcome message immediately
        setMessages([phase1Message])

        // Save welcome message to database
        await saveMessage(data.id, phase1Message)

        debug.session('✅ V6 Phase 1 welcome displayed')
      } catch (err) {
        console.error('Error generating Phase 1 welcome:', err)
        // Fallback to simple welcome if generation fails
        const fallbackMessage: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: "**1. LET'S NAME IT**\n\nWhat's the situation that's been sticking with you lately? Take your time — whatever's on your mind, I'm here to help you explore it.",
          timestamp: new Date(),
          metadata: {
            isPhaseHeader: true,
            phase: 1,
            isInitialGreeting: true
          }
        }
        setMessages([fallbackMessage])
        await saveMessage(data.id, fallbackMessage)
      }

      // Notify parent component to add new session to local history immediately
      if (options?.onSessionUpdated) {
        options.onSessionUpdated(data.id, {
          id: data.id,
          title: 'New Reflection',
          status: 'in_progress',
          created_at: data.created_at,
          current_step: 1
        })
      }

      // Return the new session ID so caller can switch to it
      return data.id
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to start session'
      setError(errorMessage)
      return null
    } finally {
      setLoading(false)
      setIsCreatingSession(false)
    }
  }

  /**
   * Start a completely new session (clears everything first)
   */
  const startNewSession = async (): Promise<string | null> => {
    try {
      // First, mark any existing session as completed
      if (session.id) {
        await supabase
          .from('reflection_sessions')
          .update({ status: 'completed' })
          .eq('id', session.id)
      }

      // Reset the session state completely
      resetSession()

      // Start a fresh v6 session
      const newSessionId = await startSession()
      return newSessionId
    } catch (error) {
      setError('Failed to start new session')
      return null
    }
  }

  /**
   * Save a message to the database
   */
  const saveMessage = async (sessionId: string, message: Message) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    try {
      const { error } = await supabase
        .from('reflection_messages')
        .insert({
          session_id: sessionId,
          owner_id: user.id,
          role: message.role,
          content: message.content,
          metadata: message.metadata || {}
        })

      if (error) {
        console.error('Failed to save message:', error)
      } else {
        debug.db('✅ Message saved to database successfully')
      }
    } catch (err) {
      console.error('Database error when saving message:', err)
    }
  }

  /**
   * Process user input by calling chat-v6 edge function
   * This is the ONLY chat function - no version routing
   */
  const processUserInput = async (userInput: string, currentMessages: Message[]) => {
    if (!session.id) {
      console.error('No session ID available')
      return
    }

    try {
      debug.ai('🚀 Calling chat-v6 edge function')

      // Get auth token
      const { data: { session: authSession } } = await supabase.auth.getSession()
      if (!authSession) {
        throw new Error('Not authenticated')
      }

      // Call chat-v6 edge function
      const response = await fetch(
        `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/chat-v6`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${authSession.access_token}`
          },
          body: JSON.stringify({
            sessionId: session.id,
            userInput,
            currentPhase: session.currentStep,
            chatVersion: 6
          })
        }
      )

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`API error: ${response.status} - ${errorText}`)
      }

      const data = await response.json()

      // Detect phase advancement
      const currentPhaseNumber = data.metadata?.phaseNumber
      const previousPhaseNumber = session.currentStep
      const phaseAdvanced = currentPhaseNumber && currentPhaseNumber > previousPhaseNumber

      debug.phase('Phase check:', {
        current: currentPhaseNumber,
        previous: previousPhaseNumber,
        advanced: phaseAdvanced
      })

      // Create recap message (always created, without phase header prepended)
      const recapMessage: Message = {
        id: Date.now().toString(),
        role: 'assistant',
        content: data.response,
        timestamp: new Date(),
        metadata: data.metadata || {}
      }

      // If phase advanced, create separate phase header message
      if (phaseAdvanced && PHASE_NAMES[currentPhaseNumber]) {
        const phaseName = PHASE_NAMES[currentPhaseNumber]
        const phaseLabel = `${currentPhaseNumber}. ${phaseName}`

        const phaseHeaderMessage: Message = {
          id: `phase-header-${currentPhaseNumber}-${Date.now()}`,
          role: 'assistant',
          content: `**${phaseLabel}**`,
          timestamp: new Date(),
          metadata: {
            isPhaseHeader: true,
            phase_label: phaseLabel,
            phase: currentPhaseNumber
          }
        }

        debug.phase('✅ Adding separate phase header:', phaseLabel)

        // Update messages with both recap and header
        const updatedMessages = [...currentMessages, recapMessage, phaseHeaderMessage]
        setMessages(updatedMessages)

        // Save both messages to database
        await saveMessage(session.id, recapMessage)
        await saveMessage(session.id, phaseHeaderMessage)
      } else {
        // No phase advancement, just save recap
        const updatedMessages = [...currentMessages, recapMessage]
        setMessages(updatedMessages)

        // Save recap message to database
        await saveMessage(session.id, recapMessage)
      }

      // Update session current_step if phase has progressed
      if (currentPhaseNumber && currentPhaseNumber > previousPhaseNumber) {
        setSession(prev => ({
          ...prev,
          currentStep: currentPhaseNumber
        }))
      }

      debug.ai('✅ Chat-v6 response processed successfully')
    } catch (error) {
      console.error('Error processing user input:', error)
      setError(error instanceof Error ? error.message : 'Failed to process message')
    }
  }

  /**
   * Send a message (user input)
   */
  const sendMessage = useCallback(async (content: string, options?: { hidden?: boolean }) => {
    if (!session.id) {
      // If no session exists, create one first
      const newSessionId = await startSession()
      if (!newSessionId) {
        setError('Failed to create session')
        return
      }
      // Wait a moment for session to be set
      await new Promise(resolve => setTimeout(resolve, 100))
    }

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date()
    }

    const updatedMessages = [...messages, userMessage]
    setMessages(updatedMessages)

    // Save user message to database
    await saveMessage(session.id!, userMessage)

    // Process the input with AI
    setIsTyping(true)
    try {
      await processUserInput(content, updatedMessages)
    } finally {
      setIsTyping(false)
    }
  }, [session, messages])

  /**
   * Update messages (for external modifications)
   */
  const updateMessages = useCallback((updater: (prevMessages: Message[]) => Message[]) => {
    setMessages(updater)
  }, [])

  // Alias functions for compatibility
  const createNewSession = startSession

  return {
    session,
    messages,
    sendMessage,
    startSession,
    createNewSession,
    startNewSession,
    resetSession,
    updateMessages,
    loading,
    error,
    isTyping,
    isPhaseTransitioning
  }
}
