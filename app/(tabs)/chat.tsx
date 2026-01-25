import { View, Text, ScrollView, TextInput, Pressable, StyleSheet, KeyboardAvoidingView, Platform, useWindowDimensions, ActivityIndicator, Modal, Alert, Animated, Switch } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { SafeAreaView } from 'react-native-safe-area-context'
import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useFocusEffect } from '@react-navigation/native'
import { useReflectionSession } from '../../hooks/useReflectionSession'
import { usePhasePromptsEnhanced } from '../../hooks/usePhasePromptsEnhanced'
import { FeelingSelector } from '../../components/FeelingSelector'
import { NeedSelector } from '../../components/NeedSelector'
import { TypingIndicator } from '../../components/TypingIndicator'
import { MarkdownText } from '../../components/MarkdownText'
import { RichText } from '../../components/RichText'
import { CoachingFeedbackModal, CoachingFeedbackData } from '../../components/CoachingFeedbackModal'
import { PhaseMarker } from '../../components/PhaseMarker'
import { CountdownTimer } from '../../components/CountdownTimer'
import { supabase } from '../../lib/supabase'
import { useAdmin } from '../../contexts/AdminContext'
import InAppNavigationHeader from '../../components/InAppNavigationHeader'
import { PhaseResetDropdown } from '../../components/PhaseResetDropdown'
import ds from '../../styles/design-system'
import debug from '../../lib/debugLogger'
import { exportChatPDF } from '../../lib/exportChatPDF'
import { copyReflectionToClipboard } from '../../lib/copyReflection'
import { BeAlignedSurveyModal } from '../../components/Survey'
import ReflectionWelcomeModal from '../../components/ReflectionWelcomeModal'
import StuckReflectionModal from '../../components/StuckReflectionModal'
import { checkSurveyEligibility, buildReflectionDisplayContext, buildDeepThinkDisplayContext } from '../../utils/survey/checkSurveyEligibility'
import { useSurvey } from '../../hooks/useSurvey'
import type { SurveyTemplate, SurveyCampaign, SurveyDisplayContext } from '../../types/survey'

export default function Chat() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isTablet = width >= 768
  const { adminViewEnabled, isActualAdmin, setIsActualAdmin } = useAdmin()
  const [inputText, setInputText] = useState('')
  const [isSending, setIsSending] = useState(false) // Prevent double message sending
  const [showSteps, setShowSteps] = useState(false)
  const [showFeelingSelector, setShowFeelingSelector] = useState(false)
  const [showNeedSelector, setShowNeedSelector] = useState(false)
  const [selectedFeelings, setSelectedFeelings] = useState<string[]>([])
  const [selectedNeeds, setSelectedNeeds] = useState<string[]>([])
  const [sessionHistory, setSessionHistory] = useState<any[]>([])
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [deleteModalVisible, setDeleteModalVisible] = useState(false)
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null)
  const [softDeleteModalVisible, setSoftDeleteModalVisible] = useState(false)
  const [sessionToSoftDelete, setSessionToSoftDelete] = useState<string | null>(null)
  const [copiedSessionId, setCopiedSessionId] = useState<string | null>(null)
  const [isTyping, setIsTyping] = useState(false)
  const [showMobileHistory, setShowMobileHistory] = useState(false)
  const [showAdminFeedback, setShowAdminFeedback] = useState(false)
  const [adminFeedbackText, setAdminFeedbackText] = useState('')
  const [showAdminInput, setShowAdminInput] = useState(false)
  const [isSubmittingAdminFeedback, setIsSubmittingAdminFeedback] = useState(false)
  const [hoveredSessionId, setHoveredSessionId] = useState<string | null>(null)
  const [showCoachingFeedbackModal, setShowCoachingFeedbackModal] = useState(false)
  const [coachingFeedbackContext, setCoachingFeedbackContext] = useState<any>(null)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)
  const [showSlashCommands, setShowSlashCommands] = useState(false)
  const [slashCommandFilter, setSlashCommandFilter] = useState('')
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'success' | 'error'>('idle')
  const [clearMessageCopyStates, setClearMessageCopyStates] = useState<Record<string, 'idle' | 'copying' | 'success' | 'error'>>({})
  const [deepThinkDueAt, setDeepThinkDueAt] = useState<string | null>(null)
  const [showSurvey, setShowSurvey] = useState(false)
  const [surveyTemplate, setSurveyTemplate] = useState<SurveyTemplate | null>(null)
  const [surveyCampaign, setSurveyCampaign] = useState<SurveyCampaign | null>(null)
  const [surveyDisplayContext, setSurveyDisplayContext] = useState<SurveyDisplayContext | null>(null)
  const [surveyStarted, setSurveyStarted] = useState(false)
  const [completionDetectedAt, setCompletionDetectedAt] = useState<number | null>(null)
  const scrollViewRef = useRef<ScrollView>(null)
  const progressScrollViewRef = useRef<ScrollView>(null)
  const surveyCompletionInProgressRef = useRef(false)

  // Load enhanced phase prompts from database with fallback to hardcoded values
  const { phases, loading: phasesLoading, error: phasesError, enhancedPhases } = usePhasePromptsEnhanced()

  // Update session title in local state to avoid flashing
  const updateSessionHistory = useCallback((sessionId: string, updates: Partial<any>) => {
    setSessionHistory(prev => {
      const existingIndex = prev.findIndex(item => item.id === sessionId)
      
      if (existingIndex >= 0) {
        // Update existing session
        return prev.map(item => 
          item.id === sessionId 
            ? { ...item, ...updates }
            : item
        )
      } else {
        // Add new session to the beginning of the list
        return [updates, ...prev]
      }
    })
  }, [])
  
  // Environment check for staging-only features (welcome & stuck modals)
  const isStaging = process.env.EXPO_PUBLIC_ENVIRONMENT !== 'production'

  // Use vector-based knowledge system
  const {
    session,
    messages,
    loading,
    error,
    sendMessage,
    createNewSession,
    startNewSession,
    updateMessages,
    saveMessage,
    isTyping: aiTyping,
    isPhaseTransitioning,
    // Modal states for staging-only features
    showWelcomeModal,
    setShowWelcomeModal,
    hideWelcomeForever,
    recheckWelcomeModal,
    showStuckModal,
    setShowStuckModal,
    abandonAndStartNew,
  } = useReflectionSession(selectedSessionId, {
    onSessionUpdated: updateSessionHistory,
    onReflectionCompleted: async (sessionId: string) => {
      console.log('[Survey] Reflection completed callback triggered for session:', sessionId)

      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        console.log('[Survey] No authenticated user, skipping survey check')
        return
      }

      // Build display context for reflection completion
      const displayContext = await buildReflectionDisplayContext(user.id, sessionId)

      // Check survey eligibility
      const eligibility = await checkSurveyEligibility(user.id, displayContext)

      if (eligibility.eligible && eligibility.template && eligibility.campaign) {
        console.log('[Survey] User eligible for survey:', eligibility.campaign.name)
        console.log('[Survey] Storing completion info, waiting for user confirmation (next message)')

        // Store survey info but don't show yet - wait for user to respond
        setSurveyTemplate(eligibility.template)
        setSurveyCampaign(eligibility.campaign)
        setSurveyDisplayContext(displayContext)

        // Track when completion was detected
        setCompletionDetectedAt(messages.length)
      } else {
        console.log('[Survey] User not eligible:', eligibility.reason)
      }
    }
  }, phases)

  // Initialize survey hook
  const {
    startSurvey,
    submitResponse: submitSurveyResponse,
    responseId,
    isSubmitting: isSurveySubmitting
  } = useSurvey({
    trigger_location: surveyDisplayContext?.trigger_location || 'reflection_complete',
    context_type: surveyDisplayContext?.context_type || 'reflection',
    context_id: surveyDisplayContext?.context_id,
    auto_check: false  // Disable automatic eligibility checking - we do manual checks in onReflectionCompleted
  })

  // Call startSurvey when survey modal becomes visible
  useEffect(() => {
    if (showSurvey && surveyTemplate && surveyCampaign && !responseId && !surveyStarted) {
      console.log('[Survey] Modal appeared, starting survey response...')
      setSurveyStarted(true)
      startSurvey(surveyTemplate, surveyCampaign).catch(err => {
        console.error('[Survey] Failed to start survey:', err)
        setSurveyStarted(false) // Reset flag on error
      })
    }
  }, [showSurvey, surveyTemplate, surveyCampaign, responseId, surveyStarted])

  // STAGING ONLY: Keyboard shortcut to trigger stuck modal for testing
  // Press Ctrl+Shift+S (or Cmd+Shift+S on Mac) to show the stuck modal
  useEffect(() => {
    if (!isStaging) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'S') {
        e.preventDefault()
        console.log('🧪 TEST: Manually triggering stuck modal')
        setShowStuckModal(true)
      }
    }

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', handleKeyDown)
      return () => window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isStaging, setShowStuckModal])


  // Reset surveyStarted flag when modal closes
  useEffect(() => {
    if (!showSurvey) {
      setSurveyStarted(false)
    }
  }, [showSurvey])

  // Trigger survey after user responds post-completion
  useEffect(() => {
    // Check if we're waiting for user confirmation
    if (completionDetectedAt !== null && surveyTemplate && surveyCampaign && !showSurvey) {
      // Check if user has sent at least one message since completion was detected
      const userMessagesSinceCompletion = messages.slice(completionDetectedAt).filter(m => m.role === 'user')

      if (userMessagesSinceCompletion.length > 0) {
        console.log('[Survey] User responded after completion, showing survey now')
        setShowSurvey(true)
        setCompletionDetectedAt(null) // Reset tracker
      }
    }
  }, [messages, completionDetectedAt, surveyTemplate, surveyCampaign, showSurvey])

  // Handle survey submission
  const handleSurveySubmit = async (responses: any) => {
    if (!responseId) {
      console.error('[Survey] Cannot submit: no active survey response')
      throw new Error('No active survey response')
    }

    console.log('[Survey] Submitting survey response...')

    try {
      await submitSurveyResponse(responses)
      console.log('[Survey] Survey submitted successfully')
    } catch (error) {
      console.error('[Survey] Survey submission failed:', error)
      throw error
    }
  }

  // Handle survey completion (after thank you message)
  const handleSurveyComplete = async () => {
    // Guard against double execution
    if (surveyCompletionInProgressRef.current) {
      console.log('[Survey] Completion already in progress, skipping duplicate call')
      return
    }

    surveyCompletionInProgressRef.current = true
    console.log('[Survey] Survey completed, closing modal')

    // Add thank you message to chat
    const thankYouMessage = {
      id: Date.now().toString(),
      role: 'system' as const,
      content: '✨ Thank you for sharing your feedback! Your insights help us refine BeAligned to better support you and others on their co-parenting journey. We\'re grateful for your time.',
      timestamp: new Date(),
      metadata: {
        survey_completed: true
      }
    }

    // Persist to database first, then update UI
    if (session?.id) {
      try {
        await saveMessage(session.id, thankYouMessage)
        console.log('[Survey] Thank you message stored to database')

        // Update UI after successful database save
        updateMessages(prev => [...prev, thankYouMessage])
      } catch (error) {
        console.error('[Survey] Failed to store thank you message:', error)
      }
    }

    setShowSurvey(false)
    setSurveyTemplate(null)
    setSurveyCampaign(null)
    setSurveyDisplayContext(null)
    setCompletionDetectedAt(null)

    // Reset guard after a brief delay to allow state updates to complete
    setTimeout(() => {
      surveyCompletionInProgressRef.current = false
    }, 1000)
  }

  // Removed DEBUG logging


  const copyToClipboard = async (text: string) => {
    try {
      await Clipboard.setStringAsync(text)
      Alert.alert('Copied')
    } catch (error) {
      Alert.alert('Error', 'Failed to copy to clipboard')
    }
  }
  
  // Force loading to false after 5 seconds to prevent grey box
  const [forceHideLoading, setForceHideLoading] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      setForceHideLoading(true)
    }, 5000)
    return () => clearTimeout(timer)
  }, [])

  // Check if user is admin
  useEffect(() => {
    checkAdminStatus()
    loadSessionHistory()
  }, [])

  // Recheck welcome modal when screen gains focus (navigation returns)
  useFocusEffect(
    useCallback(() => {
      if (isStaging && recheckWelcomeModal) {
        recheckWelcomeModal()
      }
    }, [isStaging, recheckWelcomeModal])
  )

  // Auto-scroll progress menu when step changes
  useEffect(() => {
    if (session.currentStep && progressScrollViewRef.current) {
      // Calculate the position of the current step (each step is roughly 80px height)
      const stepHeight = 80
      const scrollToY = Math.max(0, (session.currentStep - 2) * stepHeight)

      setTimeout(() => {
        progressScrollViewRef.current?.scrollTo({
          y: scrollToY,
          animated: true
        })
      }, 300) // Delay to ensure the step has been rendered
    }
  }, [session.currentStep])

  // Refresh session list when active session updates (phase advancement or completion)
  useEffect(() => {
    if (session && session.id) {
      // Update the specific session in the list without reloading all sessions
      setSessionHistory(prev =>
        prev.map(s =>
          s.id === session.id
            ? {
                ...s,
                current_step: session.currentStep,
                status: session.isComplete ? 'completed' : 'in_progress',
                updated_at: new Date().toISOString()
              }
            : s
        )
      )
    }
  }, [session.currentStep, session.isComplete, session.id])

  // Fetch Deep Think due_at when session is in deep_think_pending status
  useEffect(() => {
    const fetchDeepThinkDueAt = async () => {
      if (session && session.id) {
        const currentSession = sessionHistory.find(s => s.id === session.id)
        if (currentSession?.status === 'deep_think_pending') {
          const { data } = await supabase
            .from('aligned_insights_queue')
            .select('due_at')
            .eq('session_id', session.id)
            .eq('status', 'pending')
            .single()

          if (data?.due_at) {
            setDeepThinkDueAt(data.due_at)
          }
        } else {
          setDeepThinkDueAt(null)
        }
      }
    }

    fetchDeepThinkDueAt()
  }, [session.id, sessionHistory])

  const checkAdminStatus = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      const { data: profile } = await supabase
        .from('profiles')
        .select('user_type, admin_view_enabled')
        .eq('id', user.id)
        .single()

      const isAdmin = profile?.user_type === 'admin' || profile?.user_type === 'super_admin'
      setIsActualAdmin(isAdmin)

      // Set super admin status separately
      const isSuperAdminUser = profile?.user_type === 'super_admin'
      setIsSuperAdmin(isSuperAdminUser)

      // Also update admin view enabled state from database
      if (isAdmin && profile?.admin_view_enabled) {
        // This will be synced via AdminContext
      }
    }
  }

  const loadSessionHistory = async () => {
    setLoadingHistory(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const query = supabase
        .from('reflection_sessions')
        .select('*')
        .in('status', ['in_progress', 'completed', 'deep_think_pending'])  // Show active, completed, and deep think sessions
        .eq('owner_id', user.id)  // ALWAYS filter by current user - never show other users' sessions
        .order('created_at', { ascending: false })
        .limit(50)

      const { data, error } = await query
      if (!error && data) {
        setSessionHistory(data)
      }
    } catch (error) {
      // Error loading session history
    } finally {
      setLoadingHistory(false)
    }
  }

  const handleDeleteSession = async (sessionId: string) => {
    setSessionToDelete(sessionId)
    setDeleteModalVisible(true)
  }

  const confirmDelete = async () => {
    if (!sessionToDelete) return
    
    const performDelete = async () => {
      try {
        const { error } = await supabase
          .from('reflection_sessions')
          .delete()
          .eq('id', sessionToDelete)
        
        if (error) {
          Alert.alert('Error', `Failed to delete session: ${error.message}`)
          return
        }

        await loadSessionHistory()
        if (sessionToDelete === session.id) {
          startNewSession()
        }
        setDeleteModalVisible(false)
        setSessionToDelete(null)
      } catch (error) {
        Alert.alert('Error', 'Failed to delete session')
      }
    }
    
    performDelete()
  }

  const handleArchiveSession = async (sessionId: string) => {
    setSessionToSoftDelete(sessionId)
    setSoftDeleteModalVisible(true)
  }

  const confirmSoftDelete = async () => {
    if (!sessionToSoftDelete) return

    const wasActiveSession = sessionToSoftDelete === session.id

    try {
      // Soft delete: set status to 'archived' (hidden from main view but recoverable)
      const { error } = await supabase
        .from('reflection_sessions')
        .update({ status: 'archived' })
        .eq('id', sessionToSoftDelete)

      if (error) throw error

      await loadSessionHistory()

      // If the deleted session was active, clear or switch
      if (wasActiveSession) {
        // Check if there are any remaining sessions
        const remainingSessions = sessionHistory.filter(s => s.id !== sessionToSoftDelete)

        if (remainingSessions.length > 0) {
          // Load the most recent remaining session
          setSelectedSessionId(remainingSessions[0].id)
        } else {
          // No sessions left - start fresh
          await startNewSession()
        }
      }

      console.log('✅ Reflection archived/deleted from view')
    } catch (error) {
      console.error('Failed to delete reflection:', error)
      Alert.alert('Error', 'Failed to delete reflection. Please try again.')
    } finally {
      setSoftDeleteModalVisible(false)
      setSessionToSoftDelete(null)
    }
  }


  // Slash commands configuration
  const slashCommands = [
    {
      command: '/skip_phase',
      description: 'Skip to the next phase',
      icon: 'play-skip-forward' as const,
      adminOnly: false
    },
    // Add more commands here in the future
  ]

  // Filter slash commands based on input
  const getFilteredCommands = () => {
    if (!slashCommandFilter) return slashCommands
    return slashCommands.filter(cmd =>
      cmd.command.toLowerCase().includes(slashCommandFilter.toLowerCase()) ||
      cmd.description.toLowerCase().includes(slashCommandFilter.toLowerCase())
    )
  }

  // Handle slash command execution
  const executeSlashCommand = async (command: string) => {
    setShowSlashCommands(false)
    setInputText('')

    switch (command) {
      case '/skip_phase':
        await handleSkipPhase()
        break
      // Add more command handlers here
    }
  }

  // Skip to next phase
  const handleSkipPhase = async () => {
    if (!session.id) return

    const currentPhase = session.currentStep
    const nextPhase = currentPhase + 1

    if (nextPhase > 7) {
      Alert.alert('Already at Final Phase', 'You are already on the final phase.')
      return
    }

    try {
      // Update session phase in database
      await supabase
        .from('reflection_sessions')
        .update({ current_step: nextPhase })
        .eq('id', session.id)

      // Add system message to indicate phase skip
      const systemMessage = {
        id: Date.now().toString(),
        role: 'system' as const,
        content: `⏭️ Skipped to Phase ${nextPhase}`,
        timestamp: new Date(),
        metadata: {
          phase: nextPhase,
          phase_changed: true
        }
      }

      updateMessages(prev => [...prev, systemMessage])

      // Reload the session to update UI
      window.location.reload()
    } catch (error) {
      Alert.alert('Error', 'Failed to skip phase. Please try again.')
    }
  }

  const handleSendMessage = async () => {
    if (!inputText.trim() || isSending) return // Guard against double sending

    // Check if this is a slash command (only when admin view is enabled)
    if (adminViewEnabled && inputText.startsWith('/')) {
      const matchingCommand = slashCommands.find(cmd =>
        cmd.command === inputText.trim()
      )
      if (matchingCommand) {
        await executeSlashCommand(matchingCommand.command)
        return
      }
    }

    setIsSending(true) // Set guard flag
    try {
      const message = inputText
      setInputText('') // Clear immediately for better UX
      setShowSlashCommands(false) // Hide menu if it was showing
      await sendMessage(message)
    } finally {
      setIsSending(false) // Always clear guard flag
    }
  }

  // Handle input text changes for slash command detection
  const handleInputChange = (text: string) => {
    setInputText(text)

    // Only show slash commands when admin view is enabled
    if (adminViewEnabled && text.startsWith('/')) {
      setShowSlashCommands(true)
      setSlashCommandFilter(text.slice(1)) // Remove the leading slash for filtering
    } else {
      setShowSlashCommands(false)
      setSlashCommandFilter('')
    }
  }

  const handleFeelingsSubmit = () => {
    if (selectedFeelings.length > 0) {
      const feelingsText = `I am feeling: ${selectedFeelings.join(', ')}`
      sendMessage(feelingsText)
      setShowFeelingSelector(false)
    }
  }

  const handleNeedsSubmit = () => {
    if (selectedNeeds.length > 0) {
      const needsText = `My needs are: ${selectedNeeds.join(', ')}`
      sendMessage(needsText)
      setShowNeedSelector(false)
    }
  }


  // Export chat as PDF using shared utility
  const handleExportPDF = async () => {
    debug.log('🔵 PDF Export button clicked!')

    if (!session.id || messages.length === 0) {
      debug.log('❌ No session or messages to export')
      Alert.alert('No Chat to Export', 'Start a chat session first to export it as PDF.')
      return
    }

    await exportChatPDF({
      sessionId: session.id,
      firstMessage: messages[0]?.content
    })
  }

  const handleCopyReflection = async () => {
    if (messages.length === 0) {
      return
    }

    setCopyState('copying')

    try {
      const result = await copyReflectionToClipboard(
        messages,
        session.id,
        session.created_at
      )

      if (result.success) {
        setCopyState('success')
        // Reset to idle after 2 seconds
        setTimeout(() => {
          setCopyState('idle')
        }, 2000)
      } else {
        setCopyState('error')
        console.error('Copy failed:', result.error)
        // Reset to idle after 2 seconds
        setTimeout(() => {
          setCopyState('idle')
        }, 2000)
      }
    } catch (error) {
      setCopyState('error')
      console.error('Copy error:', error)
      // Reset to idle after 2 seconds
      setTimeout(() => {
        setCopyState('idle')
      }, 2000)
    }
  }

  const handleCopyClearMessage = async (messageId: string, draftMessage: string) => {
    setClearMessageCopyStates(prev => ({ ...prev, [messageId]: 'copying' }))

    try {
      await Clipboard.setStringAsync(draftMessage)
      setClearMessageCopyStates(prev => ({ ...prev, [messageId]: 'success' }))
      // Reset to idle after 2 seconds
      setTimeout(() => {
        setClearMessageCopyStates(prev => ({ ...prev, [messageId]: 'idle' }))
      }, 2000)
    } catch (error) {
      console.error('Failed to copy CLEAR message:', error)
      setClearMessageCopyStates(prev => ({ ...prev, [messageId]: 'error' }))
      // Reset to idle after 2 seconds
      setTimeout(() => {
        setClearMessageCopyStates(prev => ({ ...prev, [messageId]: 'idle' }))
      }, 2000)
    }
  }


  const handleAdminFeedback = async () => {
    debug.log('🔵 handleAdminFeedback called')
    debug.log('🔍 adminFeedbackText:', adminFeedbackText)
    debug.log('🔍 session:', session?.id)

    // Prevent double submissions
    if (isSubmittingAdminFeedback) {
      debug.log('⚠️ Already submitting feedback, ignoring duplicate request')
      return
    }

    if (!adminFeedbackText.trim()) {
      debug.log('❌ Admin feedback is empty, not submitting')
      Alert.alert('Error', 'Please enter feedback before submitting.')
      return
    }

    if (!session?.id) {
      debug.log('❌ No active session found')
      Alert.alert('Error', 'No active session found. Please start a chat session first.')
      return
    }

    // Set loading state
    setIsSubmittingAdminFeedback(true)
    debug.log('🔄 Setting loading state to true')

    try {
      debug.log('🎯 Submitting admin feedback:', {
        sessionId: session.id,
        phase: session.currentStep,
        feedbackText: adminFeedbackText,
        textLength: adminFeedbackText.length
      })

      const result = await supabase.functions.invoke('process-admin-feedback', {
        body: {
          sessionId: session.id,
          feedbackType: 'content_improvement',
          feedbackContent: adminFeedbackText,
          sessionContext: {
            currentPhase: session.currentStep,
            totalMessages: messages.length,
            lastUserInput: messages.filter(m => m.role === 'user').slice(-1)[0]?.content,
            lastAIResponse: messages.filter(m => m.role === 'assistant').slice(-1)[0]?.content
          },
          messageContext: {
            phase: session.currentStep,
            messageType: 'ai_response',
            userInput: messages.filter(m => m.role === 'user').slice(-1)[0]?.content,
            aiResponse: messages.filter(m => m.role === 'assistant').slice(-1)[0]?.content
          },
          priorityLevel: 'high'
        }
      })

      debug.log('🔍 Raw result:', result)

      if (result.error) {
        Alert.alert('Error', `Failed to submit feedback: ${result.error.message || 'Unknown error'}`)
      } else {
        debug.log('✅ Admin feedback processed successfully:', result.data)
        debug.log('🔍 Response data structure:', JSON.stringify(result.data, null, 2))
        
        const data = result.data
        const actions = data.immediateActions || []
        const vectorResult = data.vectorUpdateResult
        
        let message = 'Feedback received and processed! ✨\n\n'
        
        // Show how it was categorized
        if (vectorResult?.updateType) {
          const categoryMap = {
            'emotional_harm_prevention': 'Critical Safety Issue 🚨',
            'conversational_improvement': 'Conversation Flow 💬',
            'user_improvement': 'Content Enhancement 📝',
            'negative_weighting': 'Content Correction ⚠️',
            'content_replacement': 'Content Addition ➕'
          }
          message += `Category: ${categoryMap[vectorResult.updateType] || vectorResult.updateType}\n\n`
        }
        
        // Show immediate actions taken
        if (actions.length > 0) {
          message += 'Actions Executed:\n'
          actions.slice(0, 3).forEach(action => {
            message += `• ${action}\n`
          })
          if (actions.length > 3) {
            message += `• ...and ${actions.length - 3} more actions\n`
          }
        } else {
          message += '• Feedback stored for learning patterns\n• Vector database updated\n'
        }
        
        // Step 3: If a corrected response was generated, replace the last AI message
        if (data.correctedResponse && data.isAboutLastResponse) {
          debug.log('🔄 Replacing last AI message with corrected response')

          const lastAIMessage = messages.filter(m => m.role === 'assistant').slice(-1)[0]
          if (lastAIMessage) {
            // Remove the last AI message and add the corrected one
            const correctedMessages = messages.filter(m => m.id !== lastAIMessage.id)
            
            const correctedAIMessage = {
              id: Date.now().toString(),
              role: 'assistant' as const,
              content: data.correctedResponse,
              timestamp: new Date(),
              corrected: true
            }
            
            updateMessages(() => [...correctedMessages, correctedAIMessage])
            
            // Save corrected message to database
            await supabase.from('reflection_messages').insert({
              session_id: session.id,
              role: 'assistant',
              content: data.correctedResponse,
              message_index: correctedMessages.length,
              metadata: { 
                corrected: true, 
                originalMessageId: lastAIMessage.id,
                feedbackId: data.feedbackId 
              }
            })
            
            // Show enhanced success message
            message += '\\n\\n🔄 Last AI response has been replaced with a corrected version!'
          }
        }

        // Show acknowledgment message
        const acknowledgeMessage = data.acknowledgmentMessage || message.trim()
        debug.log('🔔 Showing acknowledgment alert:', acknowledgeMessage)

        Alert.alert(
          'Feedback Processed ✅',
          acknowledgeMessage,
          [{ text: 'OK', onPress: () => debug.log('Alert dismissed') }]
        )
        setAdminFeedbackText('')
      }
    } catch (error) {
      Alert.alert('Error', `Failed to submit feedback: ${error.message || 'Network error'}`)
    } finally {
      // Always reset loading state
      setIsSubmittingAdminFeedback(false)
      debug.log('🔄 Setting loading state to false')
    }
  }

  const handleCoachingFeedback = async (feedbackData: CoachingFeedbackData) => {
    if (!coachingFeedbackContext) return

    try {
      const result = await supabase.functions.invoke('save-coaching-feedback', {
        body: {
          ...feedbackData,
          messageContext: coachingFeedbackContext,
          messageId: coachingFeedbackContext.messageId
        }
      })

      if (result.error) {
        Alert.alert('Error', 'Failed to submit feedback')
      } else {
        Alert.alert('Success', result.data.message || 'Coaching feedback saved!')
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to submit feedback')
    }
  }

  // Helper function to convert phase number to phase key
  const getPhaseKeyFromNumber = (num: number): string => {
    const keys = ['issue', 'feelings', 'why', 'coparent', 'child', 'choose', 'message']
    return keys[num - 1] || 'issue'
  }

  const renderMessage = (message: any, index: number) => {
    const isUser = message.role === 'user'
    const isLastMessage = index === messages.length - 1

    // Render phase headers with PhaseMarker component (but not for initial greetings or combined messages which need full content)
    if (message.metadata?.isPhaseHeader && !message.metadata?.isInitialGreeting && !message.metadata?.isCombinedPhaseMessage) {
      const phaseKey = getPhaseKeyFromNumber(message.metadata.phase)
      return (
        <PhaseMarker
          key={message.id}
          label={message.metadata.phase_label || `PHASE ${message.metadata.phase}`}
          emoji={message.metadata.phase_emoji}
          phase={phaseKey}
          style={{ marginVertical: 20 }}
        />
      )
    }

    // For combined phase messages (header + content), render as full message with special styling
    if (message.metadata?.isCombinedPhaseMessage) {
      // Fall through to render as normal message with the combined content
      // The content already includes the formatted header: **PHASE 2: ...**\n\nContent
    }

    // Get the previous user message for AI responses
    const messageIndex = messages.findIndex(m => m.id === message.id)
    const previousUserMessage = !isUser && messageIndex > 0
      ? messages[messageIndex - 1]?.content
      : undefined

    return (
      <View key={message.id}>
        <View
          style={[
            styles.messageContainer,
            isUser ? styles.userMessage : styles.assistantMessage,
          ]}
        >
          {isUser ? (
            <>
              <View style={styles.userMessageBubble}>
                <Text style={styles.userMessageText}>
                  {message.content || 'No content'}
                </Text>
                {isActualAdmin && (
                  <Pressable
                    style={styles.copyButton}
                    onPress={() => copyToClipboard(message.content || '')}
                  >
                    <Ionicons name="copy-outline" size={16} color="#2563EB" />
                  </Pressable>
                )}
              </View>
              {/* Awaiting Aligned Insight Indicator */}
              {isLastMessage && sessionHistory.find(s => s.id === session.id)?.status === 'deep_think_pending' && (
                <View style={styles.awaitingBadge}>
                  <Ionicons name="hourglass-outline" size={16} color="#78350F" />
                  <Text style={styles.awaitingText}>Awaiting Aligned Insight</Text>
                  {deepThinkDueAt && (
                    <CountdownTimer dueAt={deepThinkDueAt} style={styles.awaitingCountdown} />
                  )}
                </View>
              )}
            </>
          ) : (
            <View>
              {/* Aligned Insight - Special Treatment */}
              {message.metadata?.isAlignedInsight ? (
                <View style={styles.alignedInsightMessage}>
                  <View style={styles.alignedInsightHeader}>
                    <Ionicons name="bulb" size={20} color="#F59E0B" />
                    <Text style={styles.alignedInsightLabel}>🌿 Aligned Insight</Text>
                  </View>
                  <MarkdownText style={styles.alignedInsightText}>
                    {message.content || 'No content'}
                  </MarkdownText>
                  {message.metadata?.deliveredAt && (
                    <Text style={styles.alignedInsightFooter}>
                      Expert-crafted reflection delivered on {new Date(message.metadata.deliveredAt).toLocaleDateString()} at {new Date(message.metadata.deliveredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  )}
                </View>
              ) : (
                <View style={styles.assistantMessageBubble}>
                  {/* Render JSON structure if content is an object */}
                  {typeof message.content === 'object' && message.content !== null ? (
                  <View>
                    {/* Summary with rich text formatting */}
                    {message.content.summary && (
                      <RichText style={styles.assistantMessageText}>
                        {message.content.summary}
                      </RichText>
                    )}

                    {/* Prompts for user */}
                    {message.content.prompts_for_user && message.content.prompts_for_user.length > 0 && (
                      <View style={{ marginTop: 12 }}>
                        {message.content.prompts_for_user.map((prompt: string, i: number) => (
                          <RichText key={i} style={[styles.assistantMessageText, { fontStyle: 'italic', marginTop: i > 0 ? 8 : 0 }]}>
                            {prompt}
                          </RichText>
                        ))}
                      </View>
                    )}

                    {/* Grounding phrase (if resistance detected) */}
                    {message.content.grounding?.text && (
                      <View style={{ marginTop: 12, padding: 12, backgroundColor: '#F3F4F6', borderRadius: 8 }}>
                        <Text style={[styles.assistantMessageText, { fontWeight: '600', color: '#059669' }]}>
                          🌱 {message.content.grounding.text}
                        </Text>
                      </View>
                    )}

                    {/* Phase 7: Draft message */}
                    {message.content.phase === 'MESSAGE' && message.content.draft_message && (
                      <View style={{ marginTop: 12, padding: 12, backgroundColor: '#EFF6FF', borderRadius: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: '#3B82F6', marginBottom: 8 }}>
                          📝 Draft Message:
                        </Text>
                        <Text style={styles.assistantMessageText}>
                          {message.content.draft_message}
                        </Text>

                        {/* Copy CLEAR Message Button */}
                        <Pressable
                          style={styles.subtleCopyButton}
                          onPress={() => handleCopyClearMessage(message.id, message.content.draft_message)}
                          disabled={clearMessageCopyStates[message.id] === 'copying'}
                        >
                          <Ionicons
                            name={
                              clearMessageCopyStates[message.id] === 'success' ? 'checkmark-circle' :
                              clearMessageCopyStates[message.id] === 'error' ? 'alert-circle' :
                              'copy-outline'
                            }
                            size={16}
                            color={
                              clearMessageCopyStates[message.id] === 'success' ? '#10B981' :
                              clearMessageCopyStates[message.id] === 'error' ? '#EF4444' :
                              '#3B82F6'
                            }
                          />
                          <Text style={[
                            styles.subtleCopyButtonText,
                            clearMessageCopyStates[message.id] === 'success' && { color: '#10B981' },
                            clearMessageCopyStates[message.id] === 'error' && { color: '#EF4444' }
                          ]}>
                            {clearMessageCopyStates[message.id] === 'copying' ? 'Copying...' :
                             clearMessageCopyStates[message.id] === 'success' ? 'Copied!' :
                             clearMessageCopyStates[message.id] === 'error' ? 'Failed' :
                             'Copy Message'}
                          </Text>
                        </Pressable>
                      </View>
                    )}

                    {/* Notes for alignment (expandable in admin view) */}
                    {adminViewEnabled && message.content.notes_for_alignment && message.content.notes_for_alignment.length > 0 && (
                      <View style={{ marginTop: 12, padding: 8, backgroundColor: '#FEF3C7', borderRadius: 6 }}>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#92400E', marginBottom: 4 }}>
                          Alignment Notes:
                        </Text>
                        {message.content.notes_for_alignment.map((note: string, i: number) => (
                          <Text key={i} style={{ fontSize: 11, color: '#78350F', marginTop: 2 }}>
                            • {note}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                  ) : (
                    /* Fallback: render as text */
                    <MarkdownText style={styles.assistantMessageText}>
                      {message.content || 'No content'}
                    </MarkdownText>
                  )}

                  {/* Deep Think Mode Choice Options */}
                {message.metadata?.deepThinkOffer && !message.metadata?.deepThinkResponded && (
                  <View style={styles.deepThinkChoices}>
                    <Pressable
                      style={styles.deepThinkChoice}
                      onPress={async () => {
                        // User chose to reflect together - send message
                        await sendMessage('💧 Reflect Together')
                      }}
                    >
                      <Text style={styles.deepThinkChoiceText}>
                        💧 <Text style={styles.deepThinkChoiceLabel}>Reflect Together (Generate Now)</Text>
                        <Text style={styles.deepThinkChoiceSubtext}>{'\n'}Let's explore possibilities together right now.</Text>
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.deepThinkChoice}
                      onPress={async () => {
                        // User chose Deep Think - invoke the Edge Function
                        try {
                          const { data, error } = await supabase.functions.invoke('request-deep-think', {
                            body: {
                              sessionId: session.id,
                              trigger: 'user-selected',
                              context: 'User selected Deep Think Mode from AI offer',
                              recentMessages: messages.slice(-5).map(m => ({
                                role: m.role,
                                content: m.content
                              }))
                            }
                          })

                          if (error) {
                            Alert.alert('Error', 'Failed to request Deep Think. Please try again.')
                          } else {
                            // Reload session history to show updated status
                            await loadSessionHistory()

                            // Show success alert
                            Alert.alert(
                              '🌿 Deep Think Mode Activated',
                              'Your reflection is being held with care. You\'ll receive a thoughtful Aligned Insight within 48 hours.',
                              [
                                {
                                  text: 'OK',
                                  onPress: async () => {
                                    // After alert is dismissed, check survey eligibility
                                    console.log('[Survey] Deep Think activated, checking survey eligibility...')

                                    const { data: { user } } = await supabase.auth.getUser()
                                    if (!user) {
                                      console.log('[Survey] No authenticated user')
                                      return
                                    }

                                    // Build display context for Deep Think invocation
                                    const displayContext = await buildDeepThinkDisplayContext(user.id, session.id)

                                    // Check survey eligibility
                                    const eligibility = await checkSurveyEligibility(user.id, displayContext)

                                    if (eligibility.eligible && eligibility.template && eligibility.campaign) {
                                      console.log('[Survey] User eligible for Deep Think survey:', eligibility.campaign.name)
                                      setSurveyTemplate(eligibility.template)
                                      setSurveyCampaign(eligibility.campaign)
                                      setShowSurvey(true)
                                    } else {
                                      console.log('[Survey] User not eligible:', eligibility.reason)
                                    }
                                  }
                                }
                              ]
                            )
                          }
                        } catch (error) {
                          Alert.alert('Error', 'Failed to request Deep Think.')
                        }
                      }}
                    >
                      <Text style={styles.deepThinkChoiceText}>
                        🌿 <Text style={styles.deepThinkChoiceLabel}>Deep Think Mode (Get an Aligned Insight)</Text>
                        <Text style={styles.deepThinkChoiceSubtext}>{'\n'}I'd like an expert to spend time reflecting on this with care.</Text>
                      </Text>
                    </Pressable>
                  </View>
                )}
                {isActualAdmin && adminViewEnabled && (
                  <>
                    <Pressable
                      style={styles.copyButton}
                      onPress={() => copyToClipboard(typeof message.content === 'object' ? JSON.stringify(message.content, null, 2) : (message.content || ''))}
                    >
                      <Ionicons name="copy-outline" size={16} color={ds.colors.text.secondary} />
                    </Pressable>
                    <Pressable
                      style={styles.coachingButton}
                      onPress={() => {
                        // Extract the user input from previous message
                        const prevUserMessage = messageIndex > 0 ? messages[messageIndex - 1] : null
                        const userInput = prevUserMessage?.role === 'user' ? prevUserMessage.content : ''
                        const aiResponse = typeof message.content === 'object' ? JSON.stringify(message.content) : message.content

                        setCoachingFeedbackContext({
                          userInput,
                          aiResponse,
                          phase: session.currentStep,
                          sessionId: session.id,
                          messageId: message.id
                        })
                        setShowCoachingFeedbackModal(true)
                      }}
                    >
                      <Ionicons name="school-outline" size={16} color={ds.colors.primary.main} />
                    </Pressable>
                    {/* Response Type Indicator */}
                    <View style={[
                      styles.responseTypeIndicator,
                      message.metadata?.source === 'openai_assistant'
                        ? styles.openaiIndicator
                        : (message.metadata?.responseType === 'ai_vector' || message.metadata?.responseType === 'ai_json')
                          ? styles.aiIndicator
                          : styles.fallbackIndicator
                    ]} />
                  </>
                )}
                </View>
              )}
            </View>
          )}
        </View>

      </View>
    )
  }

  const renderSessionHistoryPanel = () => {
    return (
      <View style={[styles.historyPanel, !isTablet && styles.mobileHistoryPanel]}>
        <View style={styles.historyHeader}>
          <Text style={styles.historyTitle}>🗂 Recent Sessions</Text>
          <View style={styles.historyActions}>
            {!isTablet && (
              <Pressable onPress={() => setShowMobileHistory(false)} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={ds.colors.neutral[600]} />
              </Pressable>
            )}
            <Pressable onPress={loadSessionHistory} style={styles.refreshButton}>
              <Ionicons name="refresh" size={20} color={ds.colors.primary.main} />
            </Pressable>
          </View>
        </View>
        
        {loadingHistory ? (
          <ActivityIndicator size="small" color={ds.colors.primary.main} />
        ) : (
          <ScrollView style={styles.historyList} showsVerticalScrollIndicator={false}>
            {sessionHistory.map((sessionItem) => {
              // Only highlight the actually loaded session
              const isActive = sessionItem.id === session.id
              const isLoading = sessionItem.id === selectedSessionId && sessionItem.id !== session.id
              const isArchived = sessionItem.status === 'archived'
              const createdDate = new Date(sessionItem.created_at)
              
              return (
                <Pressable
                  key={sessionItem.id}
                  style={[
                    styles.sessionItem,
                    isActive && styles.activeSessionItem,
                    isLoading && styles.loadingSessionItem,
                    isArchived && styles.archivedSessionItem
                  ]}
                  onPress={() => {
                    setSelectedSessionId(sessionItem.id)
                    if (!isTablet) setShowMobileHistory(false)
                  }}
                  onMouseEnter={() => setHoveredSessionId(sessionItem.id)}
                  onMouseLeave={() => setHoveredSessionId(null)}
                >
                  <View style={styles.sessionContent}>
                    <View style={styles.sessionInfo}>
                      {sessionItem.title ? (
                        <Text style={[styles.sessionTitle, isActive && styles.activeText]} numberOfLines={2}>
                          {isActive ? '▶ ' : ''}{isLoading ? '⏳ ' : ''}{sessionItem.title}
                        </Text>
                      ) : (
                        <Text style={[styles.sessionTitle, styles.untitledSession, isActive && styles.activeText]}>
                          {isActive ? '▶ ' : ''}{isLoading ? '⏳ ' : ''}{sessionItem.status === 'in_progress' ? '✨ New Reflection' : '📝 Untitled Session'}
                        </Text>
                      )}
                      <Text style={[styles.sessionDate, isActive && styles.activeText]}>
                        {createdDate.toLocaleDateString()} {createdDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                      <Text style={[styles.sessionStatus, isActive && styles.activeText]}>
                        🌊 Step {sessionItem.current_step}/7 • {
                          sessionItem.status === 'deep_think_pending' ? 'Deep Think' :
                          sessionItem.status === 'in_progress' ? 'Active' :
                          sessionItem.status
                        }
                      </Text>
                      {sessionItem.owner_name && (
                        <Text style={styles.sessionOwner}>{sessionItem.owner_name}</Text>
                      )}
                      {/* Copyable Session ID - always shown */}
                      <View style={styles.sessionIdContainer}>
                        {copiedSessionId === sessionItem.id && (
                          <View style={styles.copiedOverlay}>
                            <Text style={styles.copiedText}>Copied</Text>
                          </View>
                        )}
                        <Pressable
                          onPress={(e) => {
                            e?.stopPropagation?.()
                            if (typeof navigator !== 'undefined' && navigator.clipboard) {
                              navigator.clipboard.writeText(sessionItem.id)
                              setCopiedSessionId(sessionItem.id)
                              setTimeout(() => setCopiedSessionId(null), 2000)
                            }
                          }}
                          style={styles.sessionIdButton}
                        >
                          <Text style={styles.sessionIdText} numberOfLines={1}>Reflection ID: {sessionItem.id.substring(0, 16)}...</Text>
                        </Pressable>
                      </View>
                    </View>

                    {/* Admin hard delete button (only for admins) */}
                    {!isArchived && isActualAdmin && adminViewEnabled && (
                      <Pressable
                        onPress={(e) => {
                          e?.stopPropagation?.()
                          handleDeleteSession(sessionItem.id)
                        }}
                        style={styles.adminButton}
                      >
                        <Ionicons name="trash-outline" size={18} color={ds.colors.error} />
                      </Pressable>
                    )}
                  </View>

                  {/* Delete button - absolutely positioned in top right corner */}
                  {!isArchived && (
                    <View style={styles.deleteButtonContainer} pointerEvents="box-none">
                      <Pressable
                        onPress={(e) => {
                          e?.stopPropagation?.()
                          console.log('Delete button clicked for session:', sessionItem.id)
                          handleArchiveSession(sessionItem.id)
                        }}
                        style={styles.deleteButton}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Ionicons name="close" size={16} color={ds.colors.neutral[400]} />
                      </Pressable>
                    </View>
                  )}
                </Pressable>
              )
            })}
          </ScrollView>
        )}
      </View>
    )
  }

  const renderStepsPanel = () => {
    const stepStatuses = phases.map(step => ({
      ...step,
      completed: session.isComplete ? true : step.number < session.currentStep,
      current: session.isComplete ? false : step.number === session.currentStep
    }))

    // Calculate overall progress percentage
    const progressPercentage = session.isComplete ? 100 : ((session.currentStep - 1) / 7) * 100

    return (
      <View style={styles.stepsPanel}>
        <View style={styles.stepsPanelHeader}>
          <Text style={styles.stepsPanelTitle}>🌊 Your Progress</Text>
          <Text style={styles.stepsPanelSubtitle}>7-Step BeAligned Process</Text>
        </View>
        
        {/* Progress bar */}
        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarTrack}>
            <View 
              style={[
                styles.progressBarFill,
                { width: `${progressPercentage}%` }
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {Math.round(progressPercentage)}% Complete • Step {session.currentStep}/7
          </Text>
        </View>

        {/* Steps list */}
        <ScrollView 
          ref={progressScrollViewRef}
          style={styles.stepsScrollContainer}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.stepsScrollContent}
        >
          {stepStatuses.map((step) => (
            <View
              key={step.number}
              style={[
                styles.stepItem,
                step.current && styles.currentStep,
                step.completed && styles.completedStep,
              ]}
            >
              <View style={styles.stepIndicator}>
                <View style={[
                  styles.stepNumber, 
                  step.completed && styles.stepNumberCompleted,
                  step.current && styles.stepNumberCurrent
                ]}>
                  {step.completed ? (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  ) : (
                    <Text style={[
                      styles.stepNumberText,
                      step.current && styles.stepNumberTextCurrent
                    ]}>{step.number}</Text>
                  )}
                </View>
                {step.number < 7 && (
                  <View style={[
                    styles.stepConnector,
                    step.completed && styles.stepConnectorCompleted
                  ]} />
                )}
              </View>
              <View style={styles.stepContent}>
                <Text style={[
                  styles.stepTitle,
                  step.current && styles.stepTitleCurrent,
                  step.completed && styles.stepTitleCompleted
                ]}>{step.title.replace(/^[^\s]+\s/, '').replace(/PHASE \d+:\s*/i, '').toLowerCase().replace(/(^|\s)\w/g, l => l.toUpperCase())}</Text>
                {step.current && (
                  <Text style={styles.stepDescription}>{step.description}</Text>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <InAppNavigationHeader onLogoPress={() => router.push('/dashboard')} />


      <View style={[styles.reflectionHeader, !isTablet && styles.mobileReflectionHeader]}>
        <View style={styles.reflectionHeaderContent}>
          <View style={styles.titleRow}>
            {isTablet && (
              <Text style={[styles.reflectionTitle, !isTablet && styles.mobileReflectionTitle]}>
                {session && messages.length > 1 ? '💭 Continue Reflection' : '✨ Start New Reflection'}
              </Text>
            )}
            {session && session.id && isActualAdmin && adminViewEnabled && (
              <Text style={styles.sessionIdDisplay}>
                Session ID: {session.id.slice(-8)}
              </Text>
            )}

          </View>

          {/* Phase headers now exclusively database-driven via conversation messages */}
        </View>
        <View style={styles.headerButtons}>
          {/* Admin-only phase reset */}
          {session && messages.length > 0 && isActualAdmin && adminViewEnabled && (
            <>
              <PhaseResetDropdown
                sessionId={session.id}
                currentPhase={session.currentStep}
                onResetComplete={async () => {
                  // Save the current session ID before refresh
                  const currentSessionId = session.id

                  // Refresh session history to get updated data
                  await loadSessionHistory()

                  // Force reload by temporarily switching to empty, then back to current session
                  // Use a unique temporary value to ensure useEffect detects the change
                  setSelectedSessionId('__RELOADING__')

                  // Small delay to ensure the state update completes
                  await new Promise(resolve => setTimeout(resolve, 50))

                  // Now switch back to the actual session ID
                  setSelectedSessionId(currentSessionId)
                }}
              />
            </>
          )}

          {/* Export PDF - only show for completed sessions */}
          {session?.isComplete && (
            <Pressable
              onPress={handleExportPDF}
              style={styles.exportButton}
            >
              <Ionicons name="download-outline" size={24} color={ds.colors.primary.main} />
              <Text style={styles.exportButtonText}>Export PDF</Text>
            </Pressable>
          )}

          {/* New - always visible */}
          <Pressable
            onPress={async () => {
              setInputText('')
              // Pass selected version to preserve user's choice
              const newSessionId = await startNewSession()
              // Switch to the new session automatically
              if (newSessionId) {
                setSelectedSessionId(newSessionId)
              }
            }}
            style={styles.newSessionButton}
          >
            <Ionicons name="add-circle-outline" size={24} color={ds.colors.primary.main} />
            <Text style={styles.newSessionText}>New</Text>
          </Pressable>
          
          
          {!isTablet && (
            <>
              <Pressable
                onPress={() => setShowMobileHistory(!showMobileHistory)}
                style={styles.stepsToggle}
              >
                <Ionicons name="menu" size={24} color={ds.colors.primary.main} />
                <Text style={styles.toggleText}>History</Text>
              </Pressable>
              <Pressable
                onPress={() => setShowSteps(!showSteps)}
                style={styles.stepsToggle}
              >
                <Ionicons name="list" size={24} color={ds.colors.primary.main} />
                <Text style={styles.toggleText}>Steps</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>

      <View style={styles.content}>
        {/* Deep Think Status Indicator */}
        {session.id && sessionHistory.find(s => s.id === session.id)?.status === 'deep_think_pending' && (
          <View style={styles.deepThinkBanner}>
            <View style={styles.deepThinkContent}>
              <Ionicons name="bulb" size={24} color="#F59E0B" />
              <View style={styles.deepThinkText}>
                <Text style={styles.deepThinkTitle}>🌿 Deep Think Mode Active</Text>
                <Text style={styles.deepThinkDescription}>
                  Your reflection is being held with care. You'll receive a thoughtful Aligned Insight{deepThinkDueAt ? ':' : ' within 48 hours.'}
                </Text>
                {deepThinkDueAt && (
                  <CountdownTimer dueAt={deepThinkDueAt} style={styles.deepThinkCountdown} />
                )}
              </View>
            </View>
          </View>
        )}

        {/* Session History on the left - only show on tablet or when mobile menu is open */}
        {(isTablet || showMobileHistory) && renderSessionHistoryPanel()}
        
        {/* Mobile backdrop when history is open */}
        {!isTablet && showMobileHistory && (
          <Pressable
            style={styles.mobileBackdrop}
            onPress={() => setShowMobileHistory(false)}
          />
        )}
        
        {/* Chat interface in the middle */}
        <KeyboardAvoidingView
          style={styles.chatContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={100}
        >
          <ScrollView
            ref={scrollViewRef}
            style={styles.messagesContainer}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() =>
              scrollViewRef.current?.scrollToEnd({ animated: true })
            }
          >
            {loading && !forceHideLoading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color={ds.colors.primary.main} />
              </View>
            ) : (
              <>
                {messages.map((message, index) => renderMessage(message, index))}
                {(aiTyping || isPhaseTransitioning) && <TypingIndicator visible={aiTyping || isPhaseTransitioning} />}

                {/* Copy Reflection Button - appears after last message */}
                {messages.length > 0 && !aiTyping && (
                  <View style={{ alignItems: 'center', paddingVertical: 16 }}>
                    <Pressable
                      style={styles.subtleCopyButton}
                      onPress={handleCopyReflection}
                      disabled={copyState === 'copying'}
                    >
                      <Ionicons
                        name={
                          copyState === 'success' ? 'checkmark-circle' :
                          copyState === 'error' ? 'alert-circle' :
                          'copy-outline'
                        }
                        size={16}
                        color={
                          copyState === 'success' ? '#10B981' :
                          copyState === 'error' ? '#EF4444' :
                          '#93C5FD'
                        }
                      />
                      <Text style={[
                        styles.subtleCopyButtonText,
                        copyState === 'success' && { color: '#10B981' },
                        copyState === 'error' && { color: '#EF4444' }
                      ]}>
                        {copyState === 'copying' ? 'Copying...' :
                         copyState === 'success' ? 'Copied!' :
                         copyState === 'error' ? 'Failed' :
                         'Copy Reflection'}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </ScrollView>

          {isActualAdmin && adminViewEnabled && (
            <View style={styles.adminToggleContainer}>
              <Pressable
                style={styles.adminToggleButton}
                onPress={() => {
                  debug.log('🔄 Admin toggle pressed, current state:', showAdminInput)
                  setShowAdminInput(!showAdminInput)
                }}
              >
                <Ionicons
                  name={showAdminInput ? "chevron-down" : "chevron-up"}
                  size={16}
                  color={ds.colors.primary.main}
                />
                <Text style={styles.adminToggleText}>
                  {showAdminInput ? 'Hide' : 'Show'} Admin Feedback
                </Text>
              </Pressable>
            </View>
          )}

          {isActualAdmin && adminViewEnabled && showAdminInput && (
            <View style={styles.adminInputContainer}>
              <TextInput
                style={styles.adminInput}
                value={adminFeedbackText}
                onChangeText={setAdminFeedbackText}
                placeholder={`Admin feedback (real-time learning)...`}
                multiline
                maxLength={1000}
                onSubmitEditing={handleAdminFeedback}
                blurOnSubmit={true}
              />
              
              
              <Pressable
                style={[
                  styles.adminSendButton,
                  (!adminFeedbackText.trim() || isSubmittingAdminFeedback) && styles.sendButtonDisabled
                ]}
                onPress={() => {
                  debug.log('🔵 Admin send button pressed')
                  handleAdminFeedback()
                }}
                disabled={!adminFeedbackText.trim() || isSubmittingAdminFeedback}
              >
                {isSubmittingAdminFeedback ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="send" size={16} color="#fff" />
                )}
              </Pressable>
            </View>
          )}
          
          <View style={styles.inputContainer}>
            {/* Slash Command Menu */}
            {showSlashCommands && (
              <View style={styles.slashCommandMenu}>
                {getFilteredCommands().length > 0 ? (
                  getFilteredCommands().map((cmd) => (
                    <Pressable
                      key={cmd.command}
                      style={styles.slashCommandItem}
                      onPress={() => executeSlashCommand(cmd.command)}
                    >
                      <Ionicons
                        name={cmd.icon}
                        size={18}
                        color={ds.colors.primary.main}
                      />
                      <View style={styles.slashCommandText}>
                        <Text style={styles.slashCommandName}>{cmd.command}</Text>
                        <Text style={styles.slashCommandDesc}>{cmd.description}</Text>
                      </View>
                    </Pressable>
                  ))
                ) : (
                  <View style={styles.slashCommandEmpty}>
                    <Text style={styles.slashCommandEmptyText}>
                      No commands match "{slashCommandFilter}"
                    </Text>
                  </View>
                )}
              </View>
            )}

            <TextInput
              style={styles.input}
              value={inputText}
              onChangeText={handleInputChange}
              placeholder={
                sessionHistory.find(s => s.id === session.id)?.status === 'deep_think_pending'
                  ? "Session paused for Deep Think..."
                  : adminViewEnabled ? "Type your message... (or / for commands)" : "Type your message..."
              }
              multiline
              maxLength={1000}
              blurOnSubmit={false}
              onKeyPress={(e) => {
                if (e.nativeEvent.key === 'Enter' && !e.nativeEvent.shiftKey) {
                  e.preventDefault()
                  handleSendMessage()
                }
              }}
              editable={sessionHistory.find(s => s.id === session.id)?.status !== 'deep_think_pending'}
            />
            {session.currentStep === 3 && (
              <Pressable
                style={styles.iconButton}
                onPress={() => setShowFeelingSelector(true)}
              >
                <Ionicons name="heart-outline" size={20} color={ds.colors.primary.main} />
              </Pressable>
            )}
            {session.currentStep === 4 && (
              <Pressable
                style={styles.iconButton}
                onPress={() => setShowNeedSelector(true)}
              >
                <Ionicons name="list-outline" size={20} color={ds.colors.primary.main} />
              </Pressable>
            )}
            <Pressable
              style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
              onPress={handleSendMessage}
              disabled={!inputText.trim()}
            >
              <Ionicons name="send" size={24} color="#fff" />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
        
        {/* Steps Progress Panel on the right */}
        {isTablet && renderStepsPanel()}
        
        {/* Mobile overlay for steps */}
        {!isTablet && showSteps && (
          <View style={styles.mobileStepsOverlay}>
            <Pressable
              style={styles.overlayClose}
              onPress={() => setShowSteps(false)}
            >
              <Ionicons name="close" size={24} color="#1F2937" />
            </Pressable>
            {renderStepsPanel()}
          </View>
        )}
      </View>

      <Modal
        visible={showFeelingSelector}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>How are you feeling?</Text>
              <Pressable
                onPress={() => setShowFeelingSelector(false)}
                style={styles.modalClose}
              >
                <Ionicons name="close" size={24} color="#6B7280" />
              </Pressable>
            </View>
            <FeelingSelector
              selectedFeelings={selectedFeelings}
              onSelectionChange={setSelectedFeelings}
            />
            <Pressable
              style={[styles.modalButton, selectedFeelings.length === 0 && styles.modalButtonDisabled]}
              onPress={handleFeelingsSubmit}
              disabled={selectedFeelings.length === 0}
            >
              <Text style={styles.modalButtonText}>Submit Feelings</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showNeedSelector}
        animationType="slide"
        transparent={true}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>What are your needs?</Text>
              <Pressable
                onPress={() => setShowNeedSelector(false)}
                style={styles.modalClose}
              >
                <Ionicons name="close" size={24} color="#6B7280" />
              </Pressable>
            </View>
            <NeedSelector
              selectedNeeds={selectedNeeds}
              onSelectionChange={setSelectedNeeds}
            />
            <Pressable
              style={[styles.modalButton, selectedNeeds.length === 0 && styles.modalButtonDisabled]}
              onPress={handleNeedsSubmit}
              disabled={selectedNeeds.length === 0}
            >
              <Text style={styles.modalButtonText}>Submit Needs</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        transparent
        visible={deleteModalVisible}
        animationType="fade"
        onRequestClose={() => setDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModal}>
            <View style={styles.deleteModalHeader}>
              <Ionicons name="warning-outline" size={48} color={ds.colors.error} />
              <Text style={styles.deleteModalTitle}>Delete Session</Text>
            </View>
            
            <Text style={styles.deleteModalMessage}>
              Are you sure you want to delete this session? This action cannot be undone.
            </Text>
            
            <View style={styles.deleteModalButtons}>
              <Pressable
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setDeleteModalVisible(false)
                  setSessionToDelete(null)
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>
              
              <Pressable
                style={[styles.modalButton, styles.deleteButton]}
                onPress={confirmDelete}
              >
                <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
                <Text style={styles.deleteButtonText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Soft Delete Confirmation Modal */}
      <Modal
        transparent
        visible={softDeleteModalVisible}
        animationType="fade"
        onRequestClose={() => setSoftDeleteModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.deleteModal}>
            <View style={styles.deleteModalHeader}>
              <Ionicons name="alert-circle-outline" size={48} color={ds.colors.warning.main} />
              <Text style={styles.deleteModalTitle}>Delete Reflection</Text>
            </View>

            <Text style={styles.deleteModalMessage}>
              Are you sure you want to delete this reflection? This cannot be undone.
            </Text>

            <View style={styles.deleteModalButtons}>
              <Pressable
                style={styles.cancelButton}
                onPress={() => {
                  setSoftDeleteModalVisible(false)
                  setSessionToSoftDelete(null)
                }}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={styles.confirmDeleteButton}
                onPress={confirmSoftDelete}
              >
                <Ionicons name="close-circle-outline" size={20} color="#FFFFFF" style={{ marginRight: ds.spacing[2] }} />
                <Text style={styles.deleteButtonText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Coaching Feedback Modal */}
      {coachingFeedbackContext && (
        <CoachingFeedbackModal
          visible={showCoachingFeedbackModal}
          onClose={() => {
            setShowCoachingFeedbackModal(false)
            setCoachingFeedbackContext(null)
          }}
          onSubmit={handleCoachingFeedback}
          messageContext={coachingFeedbackContext}
          messageId={coachingFeedbackContext.messageId}
        />
      )}

      {/* Survey Modal */}
      <BeAlignedSurveyModal
        visible={showSurvey}
        survey={surveyTemplate}
        onSubmit={handleSurveySubmit}
        onComplete={handleSurveyComplete}
        isSubmitting={isSurveySubmitting}
      />

      {/* Staging-only: Welcome Modal */}
      {isStaging && (
        <ReflectionWelcomeModal
          visible={showWelcomeModal}
          onClose={() => setShowWelcomeModal(false)}
          onDontShowAgain={hideWelcomeForever}
        />
      )}

      {/* Staging-only: Stuck Reflection Modal */}
      {isStaging && (
        <StuckReflectionModal
          visible={showStuckModal}
          onClose={() => setShowStuckModal(false)}
          onStartNew={abandonAndStartNew}
        />
      )}

    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.secondary,
  },
  reflectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[4],
    backgroundColor: ds.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  mobileReflectionHeader: {
    flexDirection: 'column',
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    gap: ds.spacing[3],
  },
  reflectionHeaderContent: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    flex: 1,
    gap: ds.spacing[3],
  },
  reflectionTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    flexShrink: 1,
  },
  sessionIdDisplay: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.mono,
    marginLeft: ds.spacing[4],
    opacity: 0.7,
  },
  mobileReflectionTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    flexShrink: 1,
  },
  // Phase indicator styles removed - phase headers now database-driven via conversation messages
  stepsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    padding: ds.spacing[2],
  },
  toggleText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    flexWrap: 'wrap',
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.success + '10', // Light green background
  },
  exportButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.success,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  newSessionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.primary.lightest,
  },
  newSessionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  adminButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.lg,
    backgroundColor: 'rgba(92, 195, 234, 0.1)',
  },
  adminButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  adminSettingsModal: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  adminSettingsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: 'white',
  },
  adminCloseButton: {
    padding: 8,
    marginRight: 8,
  },
  adminSettingsTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
  },
  insertedPromptContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  insertedPromptLabel: {
    fontSize: 11,
    color: '#9CA3AF',
    fontStyle: 'italic',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  historyPanel: {
    width: 300,
    backgroundColor: ds.colors.background.primary,
    borderRightWidth: 1,
    borderRightColor: ds.colors.neutral[200],
    padding: ds.spacing[4],
  },
  mobileHistoryPanel: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '100%',
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
  },
  mobileBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 999,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[4],
  },
  historyTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  historyActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  refreshButton: {
    padding: ds.spacing[2],
  },
  closeButton: {
    padding: ds.spacing[2],
  },
  clearAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.sm,
    backgroundColor: ds.colors.error + '10',
  },
  clearAllText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.error,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  historyList: {
    flex: 1,
  },
  sessionItem: {
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[3],
    backgroundColor: ds.colors.background.secondary,
    borderWidth: 1,
    borderColor: 'transparent',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
    position: 'relative',
    overflow: 'visible',
  },
  deleteButtonContainer: {
    position: 'absolute',
    top: ds.spacing[2],
    right: ds.spacing[2],
    zIndex: 10,
  },
  deleteButton: {
    padding: ds.spacing[1],
    opacity: 0.5,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeSessionItem: {
    backgroundColor: ds.colors.primary.lightest,
    borderColor: ds.colors.primary.main,
    borderWidth: 2,
    shadowColor: ds.colors.primary.main,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  loadingSessionItem: {
    backgroundColor: ds.colors.neutral[100],
    borderColor: ds.colors.neutral[400],
    borderWidth: 1,
    opacity: 0.8,
  },
  archivedSessionItem: {
    opacity: 0.6,
  },
  sessionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingRight: ds.spacing[6], // Make room for delete button in top right
  },
  sessionInfo: {
    flex: 1,
  },
  sessionControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    paddingLeft: ds.spacing[2],
  },
  archiveButton: {
    padding: ds.spacing[2],
    borderRadius: ds.borderRadius.sm,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  sessionDate: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1],
  },
  sessionStatus: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
  sessionOwner: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
  },
  sessionIdContainer: {
    marginTop: ds.spacing[1],
    position: 'relative',
  },
  sessionIdButton: {
    paddingVertical: ds.spacing[0.5],
  },
  sessionIdText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.neutral[500],
    fontFamily: ds.typography.fontFamily.mono || 'monospace',
    opacity: 0.7,
  },
  copiedOverlay: {
    position: 'absolute',
    top: -22,
    right: 0,
    backgroundColor: ds.colors.success.lightest || '#e8f5e9',
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.md,
    zIndex: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  copiedText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.success.dark || '#2e7d32',
    fontFamily: ds.typography.fontFamily.base,
    fontWeight: ds.typography.fontWeight.medium,
  },
  sessionId: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.quaternary,
    fontFamily: ds.typography.fontFamily.mono || ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
  },
  activeText: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  adminControls: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    marginTop: ds.spacing[2],
  },
  adminButton: {
    padding: ds.spacing[2],
    borderRadius: ds.borderRadius.sm,
    backgroundColor: ds.colors.background.primary,
  },
  stepsPanel: {
    width: 280,
    backgroundColor: ds.colors.background.primary,
    borderLeftWidth: 1,
    borderLeftColor: ds.colors.neutral[200],
    padding: ds.spacing[5],
  },
  stepsPanelHeader: {
    marginBottom: ds.spacing[3], // Reduced from ds.spacing[4] to save space
  },
  stepsPanelTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[1] * 0.5, // Reduced to save space  
    fontFamily: ds.typography.fontFamily.heading,
    textAlign: 'center',
  },
  stepsPanelSubtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
    fontWeight: '500',
  },
  progressBarContainer: {
    marginBottom: ds.spacing[6],
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: ds.colors.neutral[200],
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: ds.spacing[2],
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: ds.colors.primary.main,
    borderRadius: 4,
    transition: 'width 0.3s ease',
  },
  progressText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
    fontWeight: '600',
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[1] * 0.5, // Reduced from ds.spacing[1] to fit all 7 steps
  },
  currentStep: {
    // Current step styling handled in children
  },
  completedStep: {
    // Completed step styling handled in children
  },
  stepIndicator: {
    alignItems: 'center',
    marginRight: ds.spacing[3],
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: ds.colors.neutral[300],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  stepNumberCompleted: {
    backgroundColor: ds.colors.success,
    borderColor: ds.colors.success,
  },
  stepNumberCurrent: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
    // Add subtle pulsing animation for current step
    shadowColor: ds.colors.primary.main,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  stepNumberText: {
    color: ds.colors.neutral[600],
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.bold,
    fontFamily: ds.typography.fontFamily.base,
  },
  stepNumberTextCurrent: {
    color: ds.colors.text.inverse,
  },
  stepConnector: {
    width: 2,
    height: 30,
    backgroundColor: ds.colors.neutral[200],
    marginTop: ds.spacing[1],
  },
  stepConnectorCompleted: {
    backgroundColor: ds.colors.success,
  },
  stepContent: {
    flex: 1,
    paddingTop: ds.spacing[1],
  },
  stepTitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1],
    fontWeight: '500',
  },
  stepTitleCurrent: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  stepTitleCompleted: {
    color: ds.colors.success,
  },
  stepDescription: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.xs.lineHeight,
    fontStyle: 'italic',
  },
  chatContainer: {
    flex: 1,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 20,
    paddingTop: 30,
  },
  // Preamble greeting card - elegant and significant
  preambleCard: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ds.spacing[8], // Increased from 6
    paddingHorizontal: ds.spacing[10], // Increased from 8
    marginTop: ds.spacing[4], // Added top margin
    marginBottom: ds.spacing[6], // Increased from 4
    marginHorizontal: ds.spacing[4],
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius['2xl'], // Increased from xl
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 }, // Increased from 4
    shadowOpacity: 0.15, // Increased from 0.12
    shadowRadius: 16, // Increased from 12
    elevation: 8, // Increased from 5
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  preambleTextCard: {
    fontSize: ds.typography.fontSize.xl.size, // Increased from lg
    fontWeight: ds.typography.fontWeight.semibold, // Increased from medium
    color: '#1A1A1A', // Darker for more presence
    textAlign: 'center',
    lineHeight: 32, // Increased from 26
    fontFamily: ds.typography.fontFamily.base,
    letterSpacing: 0.5, // Increased from 0.3
  },
  // Subtle Copy Button Styles (used for both Copy Reflection and Copy CLEAR Message)
  subtleCopyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: ds.spacing[2],
    paddingHorizontal: ds.spacing[3],
    backgroundColor: 'transparent',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#93C5FD',
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  subtleCopyButtonText: {
    fontSize: 13,
    color: '#93C5FD',
    fontFamily: ds.typography.fontFamily.base,
    marginLeft: 4,
  },
  messageContainer: {
    maxWidth: '85%',
    marginBottom: 20,
  },
  userMessage: {
    alignSelf: 'flex-end',
  },
  assistantMessage: {
    alignSelf: 'flex-start',
  },
  userMessageBubble: {
    backgroundColor: '#5EC3EA', // BeAligned blue for user messages
    padding: 16,
    borderRadius: 20,
    marginLeft: 40, // Indent user messages more
    borderWidth: 1,
    borderColor: '#4FAED1',
    shadowColor: '#5EC3EA',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    position: 'relative',
  },
  userMessageText: {
    fontSize: 16,
    color: '#FFFFFF', // White text on blue background
    lineHeight: 22,
    fontWeight: '500',
  },
  assistantMessageBubble: {
    backgroundColor: '#FFFFFF', // Clean white for AI responses
    padding: 16,
    borderRadius: 20,
    marginRight: 40, // Indent AI messages more
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    position: 'relative',
  },
  assistantMessageText: {
    fontSize: 16,
    color: '#1F2937', // Dark gray for excellent readability
    lineHeight: 24,
    fontWeight: '400',
  },
  inputContainer: {
    position: 'relative',
    flexDirection: 'row',
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    alignItems: 'flex-end',
    gap: 12,
  },
  slashCommandMenu: {
    position: 'absolute',
    bottom: '100%',
    left: 20,
    right: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    marginBottom: 8,
    maxHeight: 200,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
      },
      default: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
      },
    }),
  },
  slashCommandItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
  },
  slashCommandText: {
    flex: 1,
  },
  slashCommandName: {
    fontSize: 14,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    marginBottom: 2,
  },
  slashCommandDesc: {
    fontSize: 12,
    color: ds.colors.text.secondary,
  },
  slashCommandEmpty: {
    padding: 16,
    alignItems: 'center',
  },
  slashCommandEmptyText: {
    fontSize: 13,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
  },
  input: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    maxHeight: 120,
    fontSize: 16,
    backgroundColor: '#F9FAFB',
    lineHeight: 22,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ds.colors.primary.main, // BeAligned blue
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ds.colors.primary.main,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  mobileStepsOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '80%',
    backgroundColor: '#fff',
    boxShadow: '-2px 0px 8px rgba(0, 0, 0, 0.1)',
    elevation: 5,
    padding: 20,
  },
  overlayClose: {
    alignSelf: 'flex-end',
    padding: 8,
    marginBottom: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconButton: {
    marginLeft: 8,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: ds.colors.primary.main, // BeAligned blue
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1F2937',
  },
  modalClose: {
    padding: 4,
  },
  modalButton: {
    backgroundColor: ds.colors.primary.main, // BeAligned blue
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  modalButtonDisabled: {
    opacity: 0.5,
  },
  modalButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  deleteModal: {
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[6],
    width: '90%',
    maxWidth: 400,
    ...ds.shadows.lg,
  },
  deleteModalHeader: {
    alignItems: 'center',
    marginBottom: ds.spacing[4],
  },
  deleteModalTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginTop: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.heading,
  },
  deleteModalMessage: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[6],
    lineHeight: ds.typography.fontSize.base.lineHeight,
    fontFamily: ds.typography.fontFamily.base,
  },
  deleteModalButtons: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  cancelButton: {
    flex: 1,
    backgroundColor: ds.colors.neutral[200],
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: ds.colors.text.primary,
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  confirmDeleteButton: {
    flex: 1,
    backgroundColor: '#FF6B6B', // Coral red
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 8,
    gap: ds.spacing[2],
  },
  deleteButtonText: {
    color: ds.colors.text.inverse,
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  // A/B Mode Selector Styles
  modeSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
    marginLeft: 'auto',
    marginRight: ds.spacing[4],
  },
  modeSelectorLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  modeSelectorToggle: {
    flexDirection: 'row',
    backgroundColor: ds.colors.neutral[100],
    borderRadius: ds.borderRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  modeOption: {
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[2],
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeOptionLeft: {
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
  },
  modeOptionMiddle: {
    borderRadius: 0,
    borderLeftWidth: 1,
    borderLeftColor: ds.colors.neutral[200],
    borderRightWidth: 1,
    borderRightColor: ds.colors.neutral[200],
  },
  modeOptionMiddleRight: {
    borderRadius: 0,
    borderLeftWidth: 1,
    borderLeftColor: ds.colors.neutral[200],
    borderRightWidth: 1,
    borderRightColor: ds.colors.neutral[200],
  },
  modeOptionMiddleRight2: {
    borderRadius: 0,
    borderLeftWidth: 1,
    borderLeftColor: ds.colors.neutral[200],
    borderRightWidth: 1,
    borderRightColor: ds.colors.neutral[200],
  },
  modeOptionRight: {
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    borderLeftWidth: 1,
    borderLeftColor: ds.colors.neutral[200],
  },
  modeOptionActive: {
    backgroundColor: ds.colors.primary.main,
  },
  modeOptionText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  modeOptionTextActive: {
    color: ds.colors.text.inverse,
  },
  modeOptionSubtext: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: 2,
  },
  modeOptionSubtextActive: {
    color: ds.colors.text.inverse,
    opacity: 0.8,
  },
  // Admin Feedback Styles
  adminToggleContainer: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  adminToggleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  adminToggleText: {
    fontSize: 14,
    color: ds.colors.primary.main,
    fontWeight: '500',
  },
  adminInputContainer: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#FFF8F0', // Light orange tint to distinguish from regular input
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  adminInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#F59E0B', // Orange border to distinguish admin input
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    maxHeight: 100,
    fontSize: 16,
    backgroundColor: '#FFFBF5',
  },
  adminSendButton: {
    backgroundColor: '#F59E0B', // Orange admin send button
    borderRadius: 16,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  stepsScrollContainer: {
    flex: 1,
    maxHeight: '100%',
  },
  stepsScrollContent: {
    paddingBottom: ds.spacing[4],
  },
  copyButton: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    padding: 8,
    borderRadius: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    zIndex: 1,
  },
  coachingButton: {
    position: 'absolute',
    bottom: 8,
    right: 40,
    padding: 8,
    borderRadius: 16,
    backgroundColor: ds.colors.primary.lightest,
    zIndex: 1,
  },
  responseTypeIndicator: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    zIndex: 2,
  },
  aiIndicator: {
    backgroundColor: '#10B981', // 🟢 Green for AI/Vector
  },
  openaiIndicator: {
    backgroundColor: '#8B5CF6', // 🟣 Purple for OpenAI Assistant
  },
  fallbackIndicator: {
    backgroundColor: '#EF4444', // 🔴 Red for Fallback
  },
  phaseTransition: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[4],
  },
  phaseTransitionLine: {
    flex: 1,
    height: 1,
    backgroundColor: ds.colors.primary.main + '40', // 40% opacity
  },
  phaseTransitionText: {
    marginHorizontal: ds.spacing[3],
    fontSize: ds.typography.fontSize.sm.size,
    fontFamily: ds.typography.fontFamily.medium,
    fontWeight: '600',
    color: ds.colors.primary.main,
    textAlign: 'center',
  },
  completeReflectionContainer: {
    alignItems: 'center',
    paddingVertical: ds.spacing[6],
    paddingHorizontal: ds.spacing[4],
  },
  completeReflectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    borderRadius: ds.borderRadius.full,
    backgroundColor: '#D1FAE5', // Gentle green background
    borderWidth: 2,
    borderColor: '#10B981', // Success green border
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 3,
  },
  completeReflectionText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#065F46', // Dark green text for contrast
    fontFamily: ds.typography.fontFamily.heading,
  },
  // Deep Think Banner Styles
  deepThinkBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FEF3C7', // Light amber background
    borderBottomWidth: 2,
    borderBottomColor: '#F59E0B', // Amber border
    zIndex: 100,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  deepThinkContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ds.spacing[4],
    gap: ds.spacing[3],
  },
  deepThinkText: {
    flex: 1,
  },
  deepThinkTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#92400E', // Dark amber text
    fontFamily: ds.typography.fontFamily.heading,
    marginBottom: ds.spacing[1],
  },
  deepThinkDescription: {
    fontSize: ds.typography.fontSize.sm.size,
    color: '#78350F', // Darker amber
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.sm.lineHeight,
  },
  deepThinkCountdown: {
    marginTop: ds.spacing[2],
    fontSize: ds.typography.fontSize.base.size,
    color: '#92400E', // Even darker amber
    fontWeight: ds.typography.fontWeight.semibold,
  },
  // Awaiting Aligned Insight Badge (shown on last user message)
  awaitingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginTop: ds.spacing[2],
    padding: ds.spacing[3],
    backgroundColor: '#FFFBEB', // Very light amber
    borderRadius: ds.borderRadius.md,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
  },
  awaitingText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: '#78350F',
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  awaitingCountdown: {
    fontSize: ds.typography.fontSize.sm.size,
    color: '#92400E',
    fontWeight: ds.typography.fontWeight.semibold,
  },
  // Aligned Insight Message Styling
  alignedInsightMessage: {
    backgroundColor: '#FFFBEB', // Warm amber background
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginVertical: ds.spacing[2],
  },
  alignedInsightHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginBottom: ds.spacing[3],
    paddingBottom: ds.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  alignedInsightLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#92400E',
    fontFamily: ds.typography.fontFamily.heading,
  },
  alignedInsightText: {
    fontSize: ds.typography.fontSize.base.size,
    color: '#78350F',
    lineHeight: ds.typography.fontSize.base.lineHeight,
    fontFamily: ds.typography.fontFamily.base,
  },
  alignedInsightFooter: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
    marginTop: ds.spacing[3],
    paddingTop: ds.spacing[2],
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  // Deep Think Choice Options (elegant inline format)
  deepThinkChoices: {
    marginTop: ds.spacing[4],
    gap: ds.spacing[2],
  },
  deepThinkChoice: {
    paddingVertical: ds.spacing[2],
  },
  deepThinkChoiceText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.base.lineHeight * 1.4,
  },
  deepThinkChoiceLabel: {
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
  },
  deepThinkChoiceSubtext: {
    color: ds.colors.text.secondary,
    fontStyle: 'normal',
  },
})