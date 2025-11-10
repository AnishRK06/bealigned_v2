import { useState, useCallback, useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { checkPhaseCompletion, generateAIResponse } from '../lib/aiServiceKnowledgeBased'
import { getRandomWelcomePrompt, getAIGeneratedWelcome } from '../lib/welcomePrompts'
import { generateSimplePhase7Response, SimplePhase7Context } from '../lib/simplifiedPhase7'
import { getChatFunctionName } from '../lib/versionRouter'
import { useRouter } from 'expo-router'
import debug from '../lib/debugLogger'
import { useAdmin } from '../contexts/AdminContext'

// Helper function to convert phase number to phase name for chat-v2
function getPhaseNameFromNumber(phaseNum: number): string {
  const phaseNames: Record<number, string> = {
    1: 'issue',
    2: 'feelings',
    3: 'why',
    4: 'coparent',
    5: 'child',
    6: 'options',
    7: 'message'
  }
  return phaseNames[phaseNum] || 'issue'
}

// Helper function to convert phase name to phase number for UI
function getPhaseNumberFromName(phaseName: string): number {
  const phaseNumbers: Record<string, number> = {
    'issue': 1,
    'feelings': 2,
    'why': 3,
    'coparent': 4,
    'child': 5,
    'options': 6,
    'message': 7
  }
  return phaseNumbers[phaseName] || 1
}

export interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: Date
  metadata?: {
    isGreeting?: boolean
    isPhaseHeader?: boolean
    phase?: number
    // Phase label metadata for UI display
    phase_label?: string
    phase_emoji?: string
    phase_changed?: boolean
    next_phase_hint?: string | null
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
  flowState?: {
    readiness: number
    context: Record<string, any>
    lastPrompt: string
    lastResponse: string
    conversationHistory: Array<{
      role: 'user' | 'assistant'
      content: string
      readiness?: number
      timestamp: string
    }>
  }
}

interface UseReflectionSessionReturn {
  session: ReflectionSession
  messages: Message[]
  sendMessage: (content: string) => Promise<void>
  startSession: () => Promise<void>
  createNewSession: () => Promise<void>
  startNewSession: () => Promise<void>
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
  const router = useRouter()
  const { isActualAdmin, adminViewEnabled } = useAdmin()
  const [session, setSession] = useState<ReflectionSession>({
    id: null,
    currentStep: 1,
    chatVersion: 3, // Default to v3
    responses: {},
    isComplete: false,
    threadId: null
  })

  const [messages, setMessages] = useState<Message[]>([])
  const [isTyping, setIsTyping] = useState(false)
  const [isPhaseTransitioning, setIsPhaseTransitioning] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [isCreatingSession, setIsCreatingSession] = useState(false)
  const [isSending, setIsSending] = useState(false)

  // In-memory deduplication guard to prevent race conditions
  // Maps message content hash to boolean "currently saving" flag
  const savingMessagesRef = useRef<Map<string, boolean>>(new Map())

  // Check if user is admin on mount
  useEffect(() => {
    checkAdminStatus()
  }, [])

  // Helper function to check and update first reflection completion
  const checkFirstReflectionCompletion = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return false

      // Use the current user's ID
      const effectiveUserId = user.id

      // Check if user has already completed their first reflection
      const { data: profile } = await supabase
        .from('profiles')
        .select('first_reflection_completed_at')
        .eq('id', effectiveUserId)
        .single()

      if (profile && !profile.first_reflection_completed_at) {
        // This is the user's first reflection completion
        const now = new Date().toISOString()

        const { error } = await supabase
          .from('profiles')
          .update({ first_reflection_completed_at: now })
          .eq('id', effectiveUserId)

        if (error) {
          return false
        }

        debug.session('✅ First reflection completion recorded!')

        // Redirect to dashboard after first reflection
        setTimeout(() => {
          router.replace('/(tabs)/dashboard')
        }, 5000) // Wait 5 seconds to let user see completion message

        return true
      }

      return false
    } catch (error) {
      return false
    }
  }

  // Load or create session when sessionId changes (including initial mount)
  useEffect(() => {
    if (sessionId) {
      loadSpecificSession(sessionId)
    } else {
      // If no specific session selected, load the default (most recent)
      loadOrCreateSession()
    }
  }, [sessionId])

  const loadOrCreateSession = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        return
      }

      // Use the current user's ID
      const effectiveUserId = user.id

      // Check for existing session (in_progress or completed)
      const { data: existingSessions, error: sessionError } = await supabase
        .from('reflection_sessions')
        .select('*')
        .eq('owner_id', effectiveUserId)
        .in('status', ['in_progress', 'completed'])
        .order('updated_at', { ascending: false })
        .limit(1)

      if (sessionError) {
        // Error checking for existing sessions
      }

      if (existingSessions && existingSessions.length > 0) {
        // Load existing session
        const existingSession = existingSessions[0]
        const chatVersion = existingSession.chat_version ?? 7

        // Load messages for this session first to check if it has any
        const { data: messages, error: messagesError } = await supabase
          .from('reflection_messages')
          .select('*')
          .eq('session_id', existingSession.id)
          .order('created_at', { ascending: true })

        if (messagesError) {
          // Error loading messages
        }

        // If the session has no messages, it's essentially empty - start fresh instead
        if (!messages || messages.length === 0) {
          // Delete the empty session
          await supabase
            .from('reflection_sessions')
            .delete()
            .eq('id', existingSession.id)

          // Start a new session
          await startSession()
          return
        }

        // Auto-fix inconsistent completion state (Phase 7 but not marked complete)
        if (existingSession.current_step === 7 && existingSession.status !== 'completed') {
          debug.session('⚠️ Auto-fixing inconsistent state: Phase 7 but not completed')
          await supabase
            .from('reflection_sessions')
            .update({
              status: 'completed',
              completed_at: new Date().toISOString()
            })
            .eq('id', existingSession.id)

          existingSession.status = 'completed'
        }

        // Session has messages, load it normally
        setSession({
          id: existingSession.id,
          currentStep: existingSession.current_step || 1,
          chatVersion,
          responses: existingSession.step_data || {},
          isComplete: existingSession.status === 'completed',
          threadId: existingSession.thread_id || null,
          flowState: existingSession.flow_state || {
            readiness: 0.0,
            context: {},
            lastPrompt: "",
            lastResponse: "",
            conversationHistory: []
          }
        })

        setMessages(messages.map(m => ({
          id: m.id,
          role: m.role as 'user' | 'assistant',
          content: m.content,
          timestamp: new Date(m.created_at),
          metadata: m.metadata
        })))
      } else {
        // Start new session automatically
        await startSession()
      }
    } catch (error) {
      // Error in loadOrCreateSession
    }
  }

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

      // Use the current user's ID
      const effectiveUserId = user.id

      // Load the specific session
      const { data: sessionData, error: sessionError } = await supabase
        .from('reflection_sessions')
        .select('*')
        .eq('id', specificSessionId)
        .eq('owner_id', effectiveUserId)
        .single()

      if (sessionError) {
        // Error loading specific session
      }

      if (sessionData) {
        setSession({
          id: sessionData.id,
          currentStep: sessionData.current_step || 1,
          chatVersion: sessionData.chat_version ?? 2,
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
          // Error loading messages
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
      // Error loading specific session - clear messages to prevent stale data
      setMessages([])
    }
  }

  const checkAdminStatus = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('user_type')
          .eq('id', user.id)
          .single()

        setIsAdmin(data?.user_type === 'admin' || data?.user_type === 'super_admin')
      } catch (error) {
        // If profiles table doesn't exist or user doesn't have access, assume not admin
        debug.log('Admin check failed, assuming non-admin user')
        setIsAdmin(false)
      }
    }
  }

  const resetSession = useCallback(() => {
    setSession({
      id: null,
      currentStep: 1,
      chatVersion: 3, // Default to v3
      responses: {},
      isComplete: false,
      threadId: null
    })
    setMessages([])
    setError(null)
  }, [])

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

      // Use the current user's ID
      const effectiveUserId = user.id

      // Always use version 7 (now called 'chat')
      const defaultVersion = 7
      console.log('🔍 BEFORE SESSION CREATE: defaultVersion =', defaultVersion)
      debug.session(`📌 Creating new session with version ${defaultVersion}`)

      // Create new session in database
      const { data, error: sessionError } = await supabase
        .from('reflection_sessions')
        .insert({
          owner_id: effectiveUserId,
          chat_version: defaultVersion,
          current_step: 1,
          step_data: {},
          status: 'in_progress'
        })
        .select()
        .single()

      if (sessionError) throw sessionError

      console.log('🔍 AFTER SESSION CREATE: data.chat_version =', data.chat_version)

      setSession({
        id: data.id,
        currentStep: 1,
        chatVersion: data.chat_version || defaultVersion,
        responses: {},
        isComplete: false,
        threadId: null
      })

      console.log('🔍 CHECKING VERSION FOR AUTO-INIT: defaultVersion =', defaultVersion, 'checking if === 5 or 6:', defaultVersion === 5 || defaultVersion === 6)

      // v5/v6 (OpenAI APIs): Different handling per version
      // v2/v3: Generate static Phase 1 greeting
      if (defaultVersion === 5) {
        console.log('✅ ENTERING V5 AUTO-INIT BLOCK')
        debug.session(`🤖 v5: User will start the conversation naturally...`)

        // Don't create static welcome - let AI generate natural first message
        // Initialize with empty messages
        setMessages([])

        // No auto-init for v5 - user will start the conversation naturally
        // v5: First user message will initialize the OpenAI thread
        console.log(`✅ V5 session ready - waiting for user input`)
      } else if (defaultVersion === 6) {
        console.log('✅ ENTERING V6 AUTO-INIT BLOCK')
        debug.session(`🤖 v6: Auto-triggering Phase 1 prompt...`)

        // Initialize with empty messages
        setMessages([])

        // Auto-send visible message to trigger AI Phase 1 response
        setTimeout(async () => {
          console.log('🚀 V6: Auto-sending visible trigger message')
          await sendMessage("I'm ready to start reflecting...")
        }, 500) // Small delay to ensure session is fully initialized

        console.log(`✅ V6 session ready - auto-loading Phase 1`)
      } else {
        // v2/v3: Generate natural Phase 1 greeting using enhanced BeH2O-powered welcome system
        debug.session('🎯 Using enhanced BeH2O welcome system...')

        // Try AI-generated welcome with BeH2O methodology first
        let greetingContent
        try {
          greetingContent = await getAIGeneratedWelcome()
          debug.ai('✅ AI welcome generation succeeded:', greetingContent?.substring(0, 100))
        } catch (welcomeError) {
          greetingContent = getRandomWelcomePrompt()
          debug.ai('✅ Using fallback welcome:', greetingContent?.substring(0, 100))
        }

        debug.log('🔍 DEBUG: Enhanced welcome content =', greetingContent)
        const phase1 = phases?.[0] || { title: "PHASE 1: LET'S NAME IT" } // Database-driven fallback
        debug.phase('🔍 DEBUG: Phase 1 title =', phase1.title)

        // Check if this is actually AI-generated or a static fallback
        // Static welcome patterns from the welcome prompts file
        const staticWelcomePatterns = [
          "You made it here—that's something",
          "You showed up—that's already progress",
          "Some days feel like too much",
          "Being here isn't about having all the answers",
          "Sometimes the hardest part is slowing down",
          "This is your pause button",
          "You don't need to fix everything at once",
          "Have at me. Bring the mess",
          "Lay it on me",
          "Hit me with it",
          "This space isn't about judgment",
          "Carrying a heavy load today",
          "I'm not here to hand you answers",
          "Let's take a moment to explore what's on your mind" // Emergency fallback
        ]

        const isStaticFallback = greetingContent ? (staticWelcomePatterns.some(pattern =>
          greetingContent.includes(pattern)
        ) || greetingContent.length < 30) : true

        const responseType = isStaticFallback ? 'fallback' : 'ai_vector'

        debug.ai('🔍 Welcome message analysis:', {
          greetingContent: greetingContent ? greetingContent.substring(0, 50) + '...' : 'undefined',
          isStaticFallback,
          responseType,
          matchedPattern: greetingContent ? staticWelcomePatterns.find(pattern => greetingContent.includes(pattern)) : 'none'
        })

        const phase1Message: Message = {
          id: Date.now().toString(),
          role: 'assistant',
          content: `**${phase1.title}**\n\n${greetingContent || "It's great that you're here. What's the situation on your mind that you'd like to delve into today?"}`,
          timestamp: new Date(),
          metadata: {
            isPhaseHeader: true,
            phase: 1,
            functionUsed: 'chat',
            isInitialGreeting: true,
            responseType // 🟢 AI-generated or 🔴 fallback
          }
        }
        debug.ai('🔍 DEBUG: Final greeting message with response type:', responseType)
        debug.chat('🔍 DEBUG: Final greeting content =', phase1Message.content)

        setMessages([phase1Message])

        await saveMessage(data.id, phase1Message)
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
      setError(err.message)
      return null
    } finally {
      setLoading(false)
      setIsCreatingSession(false)
    }
  }

  const getPhaseQuestion = (phase: number): string | null => {
    const phaseQuestions = {
      2: "What feelings come up when you think about this? Sometimes anger masks hurt, or control masks fear. What might be underneath that for you?",
      3: "What is it about this that feels important to you? What are you hoping for — for your child, for yourself, or for the relationship?",
      4: "If your co-parent described this, how might they see it? What do you imagine they're feeling or needing?",
      5: "What might your child be noticing? How might they be feeling? What might they need right now?",
      6: null, // Phase 6 is adaptive - AI handles both open-ended questions and structured options directly
      7: "Would you like help crafting a message that reflects this shared purpose — either for yourself, your child, or your co-parent?"
    }
    return phaseQuestions[phase] || null
  }

  const saveMessage = async (sessionId: string, message: Message) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    // Use the current user's ID
    const effectiveUserId = user.id

    // Create a unique key for this message (sessionId + role + content)
    const messageKey = `${sessionId}:${message.role}:${message.content}`

    // IN-MEMORY CHECK: Prevent race condition by checking if we're already saving this exact message
    // Use boolean flag instead of timestamp to eliminate race condition window
    if (savingMessagesRef.current.get(messageKey) === true) {
      debug.db('⚠️ Duplicate message blocked by in-memory guard (race condition prevented)')
      return
    }

    // Mark this message as currently being saved (set flag immediately to block concurrent calls)
    savingMessagesRef.current.set(messageKey, true)

    try {
      // DATABASE CHECK: Belt-and-suspenders - also check database for recent duplicates
      const twoSecondsAgo = new Date(Date.now() - 2000).toISOString()
      const { data: recentMessages } = await supabase
        .from('reflection_messages')
        .select('id')
        .eq('session_id', sessionId)
        .eq('role', message.role)
        .eq('content', message.content)
        .gte('created_at', twoSecondsAgo)
        .limit(1)

      if (recentMessages && recentMessages.length > 0) {
        debug.db('⚠️ Duplicate message detected by database check, skipping save')
        return
      }

      const { data, error } = await supabase
        .from('reflection_messages')
        .insert({
          session_id: sessionId,
          owner_id: effectiveUserId,
          role: message.role,
          content: message.content,
          metadata: message.metadata || {}
        })

      if (error) {
        // Failed to save message to database
      } else {
        debug.db('✅ Message saved to database successfully')
      }
    } catch (err) {
      // Database error when saving message
    } finally {
      // Clear the "saving" flag to allow future saves of the same message
      // Use setTimeout to keep flag for 2 seconds to prevent immediate re-saves
      setTimeout(() => {
        savingMessagesRef.current.delete(messageKey)
      }, 2000)
    }
  }

  // Generate a dynamic session title based on user input
  const generateSessionTitle = (userInput: string, currentStep: number): string => {
    const cleanInput = userInput.trim()
    
    // Extract key phrases or topics from the user's input
    if (cleanInput.length < 10) return 'New Reflection'
    
    // For Phase 1, use the main issue/situation
    if (currentStep === 1) {
      const lowerInput = cleanInput.toLowerCase()
      
      // Look for emotional patterns first
      if (lowerInput.includes('feeling') || lowerInput.includes('feel')) {
        // Extract "feeling X" or "feel X" patterns
        const feelingMatch = lowerInput.match(/feel(?:ing)?\s+(\w+)/i)
        if (feelingMatch) {
          const emotion = feelingMatch[1]
          return `Feeling ${emotion.charAt(0).toUpperCase() + emotion.slice(1)}`
        }
      }
      
      // Look for common emotional words and create descriptive titles
      const emotionalWords = {
        grateful: 'Feeling Grateful',
        angry: 'Dealing With Anger', 
        frustrated: 'Feeling Frustrated',
        sad: 'Feeling Sad',
        hurt: 'Feeling Hurt',
        worried: 'Feeling Worried',
        anxious: 'Feeling Anxious',
        overwhelmed: 'Feeling Overwhelmed',
        disappointed: 'Feeling Disappointed',
        confused: 'Feeling Confused',
        stressed: 'Feeling Stressed',
        upset: 'Feeling Upset'
      }
      
      for (const [word, title] of Object.entries(emotionalWords)) {
        if (lowerInput.includes(word)) {
          return title
        }
      }
      
      // Look for relationship patterns
      if (lowerInput.includes('husband') || lowerInput.includes('wife') || lowerInput.includes('spouse')) {
        return 'Relationship Issue'
      }
      if (lowerInput.includes('child') || lowerInput.includes('kid') || lowerInput.includes('daughter') || lowerInput.includes('son')) {
        return 'Parenting Issue'
      }
      if (lowerInput.includes('work') || lowerInput.includes('job') || lowerInput.includes('boss')) {
        return 'Work Issue'
      }
      if (lowerInput.includes('money') || lowerInput.includes('financial')) {
        return 'Financial Issue'
      }
      
      // Fallback: take first meaningful phrase (up to 25 characters)
      const sentences = cleanInput.split(/[.!?]/)
      const firstSentence = sentences[0].trim()
      if (firstSentence.length <= 25) {
        return firstSentence.charAt(0).toUpperCase() + firstSentence.slice(1)
      } else {
        return firstSentence.substring(0, 22) + '...'
      }
    }
    
    // For other phases, keep the title shorter and more general
    if (cleanInput.length > 30) {
      return cleanInput.substring(0, 27) + '...'
    }
    
    return cleanInput.charAt(0).toUpperCase() + cleanInput.slice(1)
  }

  const updateSessionTitle = async (sessionId: string, title: string) => {
    try {
      await supabase
        .from('reflection_sessions')
        .update({ title })
        .eq('id', sessionId)

      debug.session(`Session title updated to: "${title}"`)

      // Update local session history to avoid flashing
      if (options?.onSessionUpdated) {
        options.onSessionUpdated(sessionId, { title })
      }
    } catch (error) {
      // Error updating session title
    }
  }

  // Generate AI-based session title for v5 sessions
  const generateAISessionTitle = async (sessionId: string, conversationMessages: Message[]): Promise<string> => {
    try {
      // Prepare messages for edge function
      const messages = conversationMessages
        .filter(msg => !msg.metadata?.isPhaseHeader)
        .map(msg => ({
          role: msg.role,
          content: msg.content
        }))

      const { data: { session: authSession } } = await supabase.auth.getSession()
      if (!authSession) {
        throw new Error('No auth session')
      }

      // Call edge function to generate title
      const { data, error } = await supabase.functions.invoke('generate-session-title', {
        body: {
          sessionId,
          messages
        }
      })

      if (error) {
        throw error
      }

      const title = data?.title || 'New Reflection'
      debug.session(`AI-generated title: "${title}"`)
      return title

    } catch (error) {
      console.error('Error generating AI title:', error)
      debug.error('Error generating AI title:', error)
      return 'New Reflection'
    }
  }

  const sendMessage = useCallback(async (content: string, options?: { hidden?: boolean }) => {
    if (!session.id) return

    // Prevent duplicate sends from rapid clicks/double-taps
    if (isSending) {
      debug.db('⚠️ Message send already in progress, blocking duplicate')
      return
    }

    setIsSending(true)
    try {
      // Add user message optimistically to UI
      // NOTE: Database insert handled by Edge Function to prevent duplicates
      const userMessage: Message = {
        id: Date.now().toString(),
        role: 'user',
        content,
        timestamp: new Date(),
        metadata: options?.hidden ? { hidden: true } : undefined
      }
      const updatedMessages = [...messages, userMessage]
      setMessages(updatedMessages)

      // Edge Function will save user message to database
      // No client-side saveMessage() call to prevent duplicate inserts

      // Show typing indicator and process message
      setIsTyping(true)
      try {
        await processUserInput(content, updatedMessages)
      } catch (processError) {
        // If Edge Function fails, remove optimistic user message from UI
        debug.error('❌ Failed to process message, removing optimistic update')
        setMessages(prev => prev.filter(msg => msg.id !== userMessage.id))
        throw processError
      } finally {
        setIsTyping(false)
      }
    } finally {
      setIsSending(false)
    }
  }, [session, messages, isSending])

  const processUserInput = async (input: string, currentMessages?: Message[]) => {
    debug.chat('🚀 PROCESSING USER INPUT [CODE VERSION: 2.0 - FIXED]:', {
      input: input.substring(0, 50),
      currentStep: session.currentStep,
      sessionId: session.id
    })
    
    // Update session responses
    const updatedResponses = { ...session.responses }
    const stepKey = `step${session.currentStep}`
    
    if (!updatedResponses[stepKey]) {
      updatedResponses[stepKey] = {}
    }
    
    updatedResponses[stepKey].userInput = input

    // Update session title based on conversation content
    const isV5OrAboveSession = session.chatVersion >= 5
    const isAutoInitMessage = input === 'Let\'s start a reflection together.'
    const messagesToUse = currentMessages || messages

    if (session.currentStep === 1 && input.trim().length > 10 && !isAutoInitMessage) {
      if (isV5OrAboveSession) {
        // For v5/v6/v7: Generate AI-based title after meaningful conversation (4+ messages)
        // This means at least 2 exchanges (user -> assistant -> user -> assistant)
        const messageCount = messagesToUse.length
        if (messageCount >= 4) {
          const aiTitle = await generateAISessionTitle(session.id!, messagesToUse)
          await updateSessionTitle(session.id!, aiTitle)
        }
      } else {
        // For v2/v3: Use keyword-based title generation
        const sessionTitle = generateSessionTitle(input, session.currentStep)
        await updateSessionTitle(session.id!, sessionTitle)
      }
    }

    // Build conversation history EXCLUDING the current user input (which is sent separately)
    const conversationHistory = messagesToUse
      .filter(msg => !msg.metadata?.isPhaseHeader) // Don't include phase headers
      .filter(msg => !msg.metadata?.isGreeting) // Don't include greeting messages
      .filter(msg => msg.content !== input) // Don't include current user input (sent separately)
      .map(msg => ({
        role: msg.role as 'user' | 'assistant' | 'system',
        content: msg.content,
        metadata: msg.metadata // ✅ CRITICAL: Include metadata for phase advancement
      }))
    
    debug.chat('📊 CONVERSATION HISTORY DEBUG:', {
      oldMessagesLength: messages.length,
      currentMessagesLength: messagesToUse.length,
      conversationHistoryLength: conversationHistory.length,
      lastMessage: (() => {
        const lastMsg = conversationHistory[conversationHistory.length - 1]?.content
        return typeof lastMsg === 'object'
          ? (lastMsg.summary?.substring(0, 50) || JSON.stringify(lastMsg).substring(0, 50))
          : (lastMsg ? lastMsg.substring(0, 50) + '...' : 'empty')
      })(),
      filteredOutPhaseHeaders: messagesToUse.filter(msg => msg.metadata?.isPhaseHeader).length,
      filteredOutGreetings: messagesToUse.filter(msg => msg.metadata?.isGreeting).length,
      filteredOutCurrentInput: messagesToUse.filter(msg => msg.content === input).length,
      allOriginalMessages: messagesToUse.map(msg => ({
        role: msg.role,
        content: typeof msg.content === 'string' ? msg.content.substring(0, 40) + '...' : 'non-string',
        isPhaseHeader: msg.metadata?.isPhaseHeader,
        isGreeting: msg.metadata?.isGreeting,
        matchesInput: msg.content === input
      })),
      finalConversationHistory: conversationHistory.map(msg => ({
        role: msg.role,
        content: typeof msg.content === 'object'
          ? (msg.content.summary?.substring(0, 30) || JSON.stringify(msg.content).substring(0, 30))
          : (msg.content ? msg.content.substring(0, 30) + '...' : 'empty')
      }))
    })

    // Show typing indicator
    setIsTyping(true)

    try {
      debug.ai('🤖 GENERATING AI RESPONSE using Enhanced Vector Assistant...')
      debug.ai('📤 Request payload:', {
        userInput: input,
        currentPhase: session.currentStep,
        conversationHistory: conversationHistory
      })

      // Log last AI response metadata to verify it's being sent
      const lastAIMsg = conversationHistory.filter(m => m.role === 'assistant').slice(-1)[0]
      debug.ai('🔍 Last AI message metadata being sent:', lastAIMsg?.metadata)
      debug.phase('🔍 next_recommended_phase in last AI metadata:', lastAIMsg?.metadata?.next_recommended_phase)
      
      // COMMENTED OUT: Old Fast Assistant that was bypassing our enhanced prompts
      // Vector-based AI with knowledge retrieval (primary model)
      // Using default preferences since we're sending simplified requests
      const userPreferences = { showPhasePrompts: false, autoAdvanceSteps: true }

      // Get the correct function name (always 'chat' now)
      const functionName = await getChatFunctionName()
      debug.ai(`🎯 Using ${functionName} with readiness-based progression`)

      // Invoke version-specific chat function
      const response = await supabase.functions.invoke(functionName, {
        body: {
          userInput: input,
          currentPhase: getPhaseNameFromNumber(session.currentStep),
          flowState: session.flowState || {
            readiness: 0.0,
            context: {},
            lastPrompt: "",
            lastResponse: "",
            conversationHistory: []
          },
          sessionId: session.id,
          chatVersion: session.chatVersion ?? 2  // Include version for backend validation
        }
      })

      const { data, error } = response
      debug.ai('📥 Function response - data:', data, 'error:', error)
      debug.log('🔍 DEBUG: data.response =', data?.response)
      debug.log('🔍 DEBUG: data.content =', data?.content)
      debug.log('🔍 DEBUG: data.currentPhase =', data?.currentPhase)
      debug.log('🔍 DEBUG: data.phase =', data?.phase)
      debug.log('🔍 DEBUG: typeof data =', typeof data)
      debug.log('🔍 DEBUG: data keys =', data ? Object.keys(data) : 'no data')

      if (error) {
        // Try to get the actual error response from the function
        let detailedError = 'Unknown function error'

        if (error.context && error.context.body) {
          try {
            // Try to read the response body to get our detailed error
            const responseText = await error.context.text()

            const responseData = JSON.parse(responseText)
            if (responseData.error) {
              detailedError = `${responseData.error} (${responseData.name || 'Unknown'})`
            }
          } catch (parseError) {
            detailedError = `HTTP ${error.context.status}: ${error.context.statusText}`
          }
        } else {
          detailedError = error.message || error.details || 'Function returned non-2xx status'
        }

        throw new Error(`Function Error: ${detailedError}`)
      }
      
      debug.ai('✅ Assistant Response:', data)

      // Update thread ID for future messages
      if (data.threadId && !session.threadId) {
        setSession(prev => ({ ...prev, threadId: data.threadId }))

        // Save threadId to database (gracefully handle if table doesn't exist)
        try {
          await supabase
            .from('reflection_sessions')
            .update({ thread_id: data.threadId })
            .eq('id', session.id)
        } catch (dbError) {
          // reflection_sessions table not found (skipping database update)
        }
      }

      // Update flowState from chat-v2 response
      if (data.flow_state) {
        setSession(prev => ({ ...prev, flowState: data.flow_state }))
        debug.ai('🔄 Updated flowState:', { readiness: data.flow_state.readiness, contextKeys: Object.keys(data.flow_state.context) })
      }

      // Handle multi-message responses (separate bubbles for distillation + phase entry)
      if (data.messages && Array.isArray(data.messages)) {
        debug.ai('✅ MULTI-MESSAGE RESPONSE:', { count: data.messages.length })
        setIsTyping(false)

        const nextPhase = typeof data.current_phase === 'string'
          ? getPhaseNumberFromName(data.current_phase)
          : (data.next_phase || data.current_phase || session.currentStep)

        // Add each message as a separate bubble
        for (const msg of data.messages) {
          const assistantMessage: Message = {
            id: `${Date.now()}-${Math.random()}`,
            role: 'assistant',
            content: msg.content,
            timestamp: new Date(),
            metadata: {
              ...msg.metadata,
              functionUsed: 'chat',
              timestamp: new Date().toISOString(),
              phase_advanced: data.phase_advanced,
              next_phase: nextPhase,
            }
          }

          setMessages(prev => [...prev, assistantMessage])
          await saveMessage(session.id!, assistantMessage)
        }

        // Update session phase if advanced
        if (data.phase_advanced && nextPhase !== session.currentStep) {
          try {
            await supabase
              .from('reflection_sessions')
              .update({ current_step: nextPhase })
              .eq('id', session.id)

            setSession(prev => ({ ...prev, currentStep: nextPhase }))
          } catch (dbError) {
            // Failed to update session
          }
        }

        return
      }

      // Handle response format based on version
      // v5 (OpenAI Assistant): Uses 'response' field, handles own phase tracking
      // v2/v3: Uses 'content' field, server-driven phase advancement
      const isV5 = session.chatVersion === 5
      const aiContent = isV5 ? data.response : (data.content || data.response)
      const phaseAdvanced = isV5 ? false : (data.phase_advanced || false) // v5 handles phases internally

      // Convert phase names to numbers for UI (chat-v2 uses names like 'feelings', UI uses numbers like 2)
      // v5 returns numeric phase directly
      const currentPhaseFromResponse = isV5
        ? (typeof data.currentPhase === 'string' ? parseInt(data.currentPhase) : data.currentPhase)
        : (typeof data.current_phase === 'string'
          ? getPhaseNumberFromName(data.current_phase)
          : (data.current_phase || data.currentPhase || session.currentStep))

      // Priority: Use metadata.phaseNumber if available (AI provides this correctly)
      const nextPhase = data.metadata?.phaseNumber
        || (isV5
          ? currentPhaseFromResponse // v5 doesn't pre-calculate next phase
          : (typeof data.current_phase === 'string'
            ? getPhaseNumberFromName(data.current_phase)
            : (data.next_phase || data.current_phase || session.currentStep)))

      const aiResponse = {
        content: aiContent,
        phase: currentPhaseFromResponse,
        metadata: {
          ...data.metadata,
          functionUsed: 'chat',
          timestamp: new Date().toISOString(),
          phase_status: data.phase_status,
          phase_advanced: phaseAdvanced,
          original_phase: data.original_phase,
          next_phase: nextPhase,
          // Phase metadata for UI display
          phase_label: data.phase_label,
          phase_emoji: data.phase_emoji,
          phase_changed: data.phase_changed,
          next_phase_hint: data.next_phase_hint,
          // v5-specific metadata
          ...(isV5 && {
            readiness: data.readiness,
            json_mode: data.metadata?.json_mode
          })
        }
      }

      debug.ai('✅ STRUCTURED AI RESPONSE:', {
        content: aiContent?.substring(0, 100) + '...',
        phase_advanced: phaseAdvanced,
        current_phase: data.current_phase,
        next_phase: nextPhase,
        phase_status: data.phase_status
      })

      // Hide typing indicator
      setIsTyping(false)

      debug.phase('🔍 PHASE ADVANCEMENT CHECK:', {
        phase_advanced: phaseAdvanced,
        current_phase: data.current_phase,
        next_phase: nextPhase,
        session_current_step: session.currentStep,
        phase_status: data.phase_status
      })

      // Add AI response (but only if NOT advancing to new phase - we'll combine with header if advancing)
      const shouldCombineWithHeader = phaseAdvanced && (data.phase_label || data.phase_data?.title)

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: aiResponse.content, // Store JSON object (phase header already included by AI)
        timestamp: new Date(),
        metadata: {
          ...aiResponse.metadata,
          responseType: 'structured_json',
          functionUsed: 'chat',
          phaseAdvanced: phaseAdvanced,
          newPhase: phaseAdvanced ? nextPhase : undefined,
          phase_status: data.phase_status,
          next_recommended_phase: nextPhase
        }
      }

      // Only add the assistant message if we're NOT going to combine it with phase header
      if (!shouldCombineWithHeader) {
        setMessages(prev => [...prev, assistantMessage])
        await saveMessage(session.id!, assistantMessage)
      }

      // Check for Phase 7 completion (blue heart emoji indicates session complete)
      if (session.currentStep === 7 && aiContent?.includes('💙')) {
        debug.session('💙 Blue heart detected - session completing')

        // Optimistically mark as complete immediately for instant UI update
        setSession(prev => ({
          ...prev,
          isComplete: true
        }))

        // Verify backend updated (async, but don't block on it)
        supabase
          .from('reflection_sessions')
          .select('status, completed_at')
          .eq('id', session.id)
          .single()
          .then(({ data: updatedSession, error }) => {
            if (error || updatedSession?.status !== 'completed') {
              debug.session('⚠️ Backend completion not confirmed, checking again...')
              // If backend hasn't updated yet, revert optimistic update
              setSession(prev => ({ ...prev, isComplete: false }))
            } else {
              debug.session('✅ Session completion confirmed by backend')
            }
          })
          .catch(err => {
            debug.session('❌ Error verifying completion:', err)
          })
      }

      // Check if phase is complete - pass full messages with metadata including current response
      const allMessages = [...messagesToUse, assistantMessage]
      const aiResponsePreview = typeof aiResponse.content === 'object'
        ? aiResponse.content.summary?.substring(0, 100) || JSON.stringify(aiResponse.content).substring(0, 100)
        : String(aiResponse.content || 'empty').substring(0, 100)

      debug.phase('🔍 CALLING checkPhaseCompletion:', {
        input: input.substring(0, 100),
        currentPhase: session.currentStep,
        aiResponse: aiResponsePreview,
        messageCount: allMessages.length
      })
      
      // DISABLED: AI now handles phase transitions internally
      // const isPhaseComplete = await checkPhaseCompletion(
      //   input,
      //   session.currentStep,
      //   aiResponse.content,
      //   allMessages.map(msg => ({
      //     role: msg.role as 'user' | 'assistant' | 'system',
      //     content: msg.content,
      //     metadata: msg.metadata
      //   }))
      // )

      // Log phase analysis (using variables calculated earlier)
      debug.phase('🎯 STRUCTURED PHASE ANALYSIS:', {
        aiResponsePhase: aiResponse.phase,
        sessionCurrentStep: session.currentStep,
        nextPhase,
        phaseAdvanced,
        phase_status: data.phase_status,
        aiResponseStructure: Object.keys(aiResponse || {}),
        metadataStructure: Object.keys(aiResponse.metadata || {}),
        fullMetadata: aiResponse.metadata
      })

      // Update session state for phase advancement
      // v5: Assistant controls phase progression, update if phase changed
      // v2/v3: Server-driven phase advancement via phase_advanced flag
      const shouldUpdatePhase = isV5
        ? (currentPhaseFromResponse !== session.currentStep && currentPhaseFromResponse < 8)
        : (phaseAdvanced && nextPhase < 8)

      if (shouldUpdatePhase) {
        const targetPhase = isV5 ? currentPhaseFromResponse : nextPhase

        debug.phase('🔄 UPDATING SESSION STATE for phase advancement:', {
          version: isV5 ? 'v5 (Assistant-driven)' : 'v2/v3 (Server-driven)',
          from: session.currentStep,
          to: targetPhase,
          sessionId: session.id
        })
        debug.phase('🚀 PHASE ADVANCEMENT TRIGGERED:', {
          from: session.currentStep,
          to: targetPhase,
          sessionId: session.id
        })

        debug.phase('📈 Phase advanced from', session.currentStep, 'to', targetPhase)

        // Update session in database (gracefully handle if table doesn't exist)
        try {
          await supabase
            .from('reflection_sessions')
            .update({
              current_step: targetPhase,
              step_data: updatedResponses
            })
            .eq('id', session.id)
        } catch (dbError) {
          // reflection_sessions table not found (skipping phase update)
        }

        // Fetch updated session status to check if backend marked it complete
        try {
          const { data: updatedSession } = await supabase
            .from('reflection_sessions')
            .select('status, completed_at')
            .eq('id', session.id)
            .single()

          setSession(prev => ({
            ...prev,
            currentStep: targetPhase,
            responses: updatedResponses,
            isComplete: updatedSession?.status === 'completed'
          }))

          if (updatedSession?.status === 'completed') {
            debug.session('✅ Session marked as complete by backend')
          }
        } catch (fetchError) {
          // Fallback if fetch fails - just update without completion status
          setSession(prev => ({
            ...prev,
            currentStep: targetPhase,
            responses: updatedResponses
          }))
        }

        // Progressive title update at key narrative milestones
        // Update title when reaching phases 3, 5, or 7 for v5+ sessions
        if (isV5OrAboveSession && [3, 5, 7].includes(targetPhase)) {
          try {
            debug.session('📝 Regenerating title for phase', targetPhase)
            // Get current messages including the new assistant response
            const updatedMessages = [...messages, aiResponse]
            const aiTitle = await generateAISessionTitle(session.id!, updatedMessages)
            await updateSessionTitle(session.id!, aiTitle)
            debug.session('✅ Title updated:', aiTitle)
          } catch (titleError) {
            debug.session('⚠️ Failed to update title:', titleError)
            // Non-critical error, continue with session
          }
        }

        // Generate combined phase header + opening content (like Phase 1 pattern)
        // ONLY when phase actually advanced
        debug.phase('🔍 Phase advancement check:', {
          hasPhaseLabel: !!data.phase_label,
          hasPhaseData: !!data.phase_data?.title,
          phaseAdvanced: data.phase_advanced,
          phase_label: data.phase_label,
          title: data.phase_data?.title
        })

        // Check for phase_label (chat-v3) OR phase_data.title (legacy)
        if ((data.phase_label || data.phase_data?.title) && data.phase_advanced) {
          const phaseTitle = data.phase_label || data.phase_data?.title
          debug.phase('✅ Adding combined phase header + content for Phase', nextPhase, 'with title:', phaseTitle)

          // Show phase transition indicator
          setIsPhaseTransitioning(true)

          // Add combined header + AI's transition message immediately (like Phase 1)
          try {
            // Combine phase header with the AI's response content
            const aiContentText = aiResponse.content || ''
            const combinedContent = `**${phaseTitle}**\n\n${aiContentText}`

            const phaseHeaderMessage: Message = {
              id: `phase-header-${nextPhase}-${Date.now()}`,
              role: 'assistant',
              content: combinedContent,
              timestamp: new Date(),
              metadata: {
                isPhaseHeader: true,
                phase: nextPhase,
                phase_label: data.phase_label,
                phase_emoji: data.phase_emoji,
                functionUsed: 'chat',
                isCombinedPhaseMessage: true
              }
            }

            debug.phase('📋 Adding combined phase header + content:', {
              phase: nextPhase,
              headerTitle: phaseTitle,
              phase_label: data.phase_label,
              phase_emoji: data.phase_emoji,
              hasContent: !!aiResponse.content,
              contentLength: aiContentText.length
            })

            setMessages(prev => [...prev, phaseHeaderMessage])
            await saveMessage(session.id!, phaseHeaderMessage)
          } catch (error) {
            // Failed to add phase header
          } finally {
            // Hide phase transition indicator
            setIsPhaseTransitioning(false)
          }
        }
      } else if (session.currentStep === 7 && nextPhase >= 7 && session.chatVersion === 3) {
        // Session complete - add comprehensive Phase 7 completion sequence
        // NOTE: This is ONLY for chat-v3. chat-v2 and v5 provide their own complete drafts.

        // Extract context from session responses for personalized completion
        const context: SimplePhase7Context = {
          issue: updatedResponses.step1?.userInput,
          feelings: updatedResponses.step2?.userInput,
          why: updatedResponses.step3?.userInput,
          childNeeds: updatedResponses.step5?.userInput,
          chosenOption: updatedResponses.step6?.userInput || updatedResponses.step7?.userInput
        }

        // Generate simplified Phase 7 response matching GPT gold standard
        const phase7Response = generateSimplePhase7Response(context)

        // Add CLEAR message draft
        setTimeout(async () => {
          const clearMessage: Message = {
            id: `clear-message-${Date.now()}`,
            role: 'assistant',
            content: `## 📝 Your CLEAR Message Draft\n\n"${phase7Response.clearMessage}"\n\n*Feel free to adapt this language to match your voice and situation.*`,
            timestamp: new Date(),
            metadata: { isCompletion: true }
          }

          setMessages(prev => [...prev, clearMessage])
          await saveMessage(session.id!, clearMessage)
        }, 1000)
        
        // Add brief closing reflection
        setTimeout(async () => {
          const closingMessage: Message = {
            id: `closing-${Date.now()}`,
            role: 'assistant',
            content: phase7Response.closingReflection,
            timestamp: new Date(),
            metadata: { isCompletion: true, isFinal: true }
          }
          
          setMessages(prev => [...prev, closingMessage])
          await saveMessage(session.id!, closingMessage)
          
          // Mark session complete
          await supabase
            .from('reflection_sessions')
            .update({
              status: 'completed',
              step_data: updatedResponses
            })
            .eq('id', session.id)

          setSession(prev => ({
            ...prev,
            isComplete: true,
            responses: updatedResponses
          }))

          // Check if this is the user's first reflection completion
          await checkFirstReflectionCompletion()
        }, 3000) // Single 3-second delay for closing
      }
    } catch (error) {
      setIsTyping(false)
      
      // Add detailed error message for debugging
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Unknown error'} - Please try again or contact support.`,
        timestamp: new Date()
      }
      
      setMessages(prev => [...prev, errorMessage])
    }
  }


  // Function to start a completely new session (clears everything first)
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

      // Start a fresh session (always version 7)
      const newSessionId = await startSession()
      return newSessionId
    } catch (error) {
      setError('Failed to start new session')
      return null
    }
  }

  // Alias functions for compatibility
  const createNewSession = startSession
  
  const updateMessages = useCallback((updater: (prevMessages: Message[]) => Message[]) => {
    setMessages(updater)
  }, [])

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
    isPhaseTransitioning,
  }
}

// Removed deprecated generateContextualPhaseQuestion function that used chat-direct

// Helper function to get phase prompts (fallback guidance)
async function getPhasePrompt(phase: number, conversationHistory?: Message[]): Promise<string> {
  // For Phase 1, let the AI generate natural varied greetings
  if (phase === 1) {
    // This will trigger the AI to use the enhanced greeting guidance from the vector function
    return "GENERATE_WARM_PHASE1_GREETING"
  }
  
  
  const prompts = {
    1: "*Hi there!* What's the situation that's been sticking with you lately?", // Fallback for Phase 1
    2: "What feelings come up when you think about this?",
    3: "What is it about this that feels important to you?",
    4: "If your co-parent described this, how might they see it?",
    5: "What might your child be noticing about this?",
    6: "Thank you. Based on everything you've shared, here are aligned options that reflect your values, your co-parent's possible motivations, and your child's needs:",
    7: "Which of these feels most aligned with everyone's needs?"
  }
  return prompts[phase] || prompts[1] || "What's on your mind?"
}