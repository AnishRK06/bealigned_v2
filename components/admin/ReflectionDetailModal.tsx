import React, { useEffect, useState } from 'react'
import { View, Text, Modal, TouchableOpacity, StyleSheet, ScrollView, Pressable, Platform } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'
import { exportChatPDF } from '../../lib/exportChatPDF'
import AdminFeedbackButtons from '../AdminFeedbackButtons'
import { anonymizeUserName, anonymizeEmail } from '../../lib/anonymization'

interface Message {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  created_at: string
  metadata?: any
}

interface ConversationTrace {
  id: number
  phase: string
  user_input: string
  ai_response: string
  readiness: number
  phase_advanced: boolean
  reprompt_count: number
  created_at: string
}

interface ReflectionDetail {
  id: string
  title: string
  status: string
  created_at: string
  completed_at: string | null
  current_step: number
  owner_id: string
  user_email: string
  user_name: string
  duration_minutes: number
  message_count: number
  has_deep_think: boolean
  has_loop: boolean
  has_stuck: boolean
  start_phase: string
  end_phase: string
}

interface ReflectionDetailModalProps {
  visible: boolean
  reflectionId: string | null
  anonymized?: boolean
  onClose: () => void
}

export default function ReflectionDetailModal({ visible, reflectionId, anonymized = false, onClose }: ReflectionDetailModalProps) {
  const [loading, setLoading] = useState(true)
  const [reflection, setReflection] = useState<ReflectionDetail | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [traces, setTraces] = useState<ConversationTrace[]>([])
  const [flags, setFlags] = useState<string[]>([])

  useEffect(() => {
    if (visible && reflectionId) {
      loadReflectionDetails()
    }
  }, [visible, reflectionId])

  const getPhaseNumber = (metadata: any): number | null => {
    // First, check if next_phase is available (most reliable - already numeric)
    if (metadata?.next_phase) {
      return parseInt(metadata.next_phase)
    }

    // Second, check if phase is already numeric
    if (metadata?.phase && !isNaN(parseInt(metadata.phase))) {
      return parseInt(metadata.phase)
    }

    // Finally, map text phase names to numbers as fallback
    const phaseText = metadata?.phase?.toUpperCase()
    const phaseMap: Record<string, number> = {
      "LET'S NAME IT": 1,
      "ISSUE": 1,
      "WHAT'S BENEATH THAT": 2,
      "WHAT'S BENEATH THAT?": 2,
      "FEELINGS": 2,
      "YOUR WHY": 3,
      "WHY": 3,
      "STEP INTO YOUR CO-PARENT'S SHOES": 4,
      "SEE THROUGH YOUR CHILD'S EYES": 5,
      "EXPLORE ALIGNED OPTIONS": 6,
      "OPTIONS": 6,
      "CHOOSE + COMMUNICATE": 7,
      "MESSAGE": 7,
    }

    return phaseText && phaseMap[phaseText] ? phaseMap[phaseText] : null
  }

  const loadReflectionDetails = async () => {
    if (!reflectionId) return

    setLoading(true)
    try {
      // Load reflection session
      const { data: sessionData, error: sessionError } = await supabase
        .from('reflection_sessions')
        .select('*')
        .eq('id', reflectionId)
        .single()

      if (sessionError) throw sessionError

      // Load profile separately
      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('id', sessionData.owner_id)
        .single()

      if (profileError) {
        console.error('Error loading profile:', profileError)
      }

      // Add profile to session data
      const sessionWithProfile = {
        ...sessionData,
        profiles: profileData || null
      }

      // Load messages
      const { data: messagesData, error: messagesError } = await supabase
        .from('reflection_messages')
        .select('*')
        .eq('session_id', reflectionId)
        .order('created_at', { ascending: true })

      if (messagesError) throw messagesError

      // Load conversation traces
      const { data: tracesData, error: tracesError } = await supabase
        .from('conversation_traces')
        .select('*')
        .eq('session_id', reflectionId)
        .order('created_at', { ascending: true })

      if (tracesError) throw tracesError

      // Check for Deep Think triggers
      const { data: deepThinkData } = await supabase
        .from('aligned_insights_queue')
        .select('id')
        .eq('session_id', reflectionId)
        .limit(1)

      // Analyze for flags
      const detectedFlags: string[] = []

      // Check for Deep Think
      if (deepThinkData && deepThinkData.length > 0) {
        detectedFlags.push('🔴 Deep Think Triggered')
      }

      // Check for loops (same phase, high reprompt count)
      const loopDetected = tracesData?.some(t => t.reprompt_count >= 3)
      if (loopDetected) {
        detectedFlags.push('🟡 Loop Detected (3+ reprompts)')
      }

      // Check for stuck (multiple turns in same phase without advancing)
      if (tracesData && tracesData.length > 0) {
        const phaseStays = tracesData.reduce((acc, trace, index) => {
          if (index === 0) return acc
          if (trace.phase === tracesData[index - 1].phase && !trace.phase_advanced) {
            acc[trace.phase] = (acc[trace.phase] || 0) + 1
          }
          return acc
        }, {} as Record<string, number>)

        const stuckPhase = Object.entries(phaseStays).find(([_, count]) => count >= 5)
        if (stuckPhase) {
          detectedFlags.push(`🟠 Stuck in ${stuckPhase[0]} (${stuckPhase[1]} turns)`)
        }
      }

      // Check for abandonment
      // Calculate duration using last message timestamp for in-progress sessions
      const lastMessageTime = messagesData && messagesData.length > 0
        ? new Date(messagesData[messagesData.length - 1].created_at).getTime()
        : new Date().getTime()

      const duration = sessionWithProfile.completed_at
        ? (new Date(sessionWithProfile.completed_at).getTime() - new Date(sessionWithProfile.created_at).getTime()) / 1000 / 60
        : (lastMessageTime - new Date(sessionWithProfile.created_at).getTime()) / 1000 / 60

      if (sessionWithProfile.status !== 'completed' && duration < 5) {
        detectedFlags.push('⚪ Abandoned Early (<5 min)')
      }

      // Calculate phase progression
      let startPhase = 'Unknown'
      let endPhase = 'Unknown'

      if (tracesData && tracesData.length > 0) {
        // Use conversation traces (older system)
        const firstTracePhaseNum = getPhaseNumber({ phase: tracesData[0].phase })
        const lastTracePhaseNum = getPhaseNumber({ phase: tracesData[tracesData.length - 1].phase })
        startPhase = firstTracePhaseNum ? `Phase ${firstTracePhaseNum}` : tracesData[0].phase
        endPhase = lastTracePhaseNum ? `Phase ${lastTracePhaseNum}` : tracesData[tracesData.length - 1].phase
      } else {
        // Use messages metadata (newer system)
        // Filter for messages with either phase or next_phase
        const messagesWithPhase = messagesData?.filter(m =>
          m.metadata?.phase || m.metadata?.next_phase
        ) || []

        if (messagesWithPhase.length > 0) {
          const firstMessage = messagesWithPhase[0]
          const firstPhaseNum = getPhaseNumber(firstMessage.metadata)

          const lastMessage = messagesWithPhase[messagesWithPhase.length - 1]
          const lastPhaseNum = getPhaseNumber(lastMessage.metadata)

          startPhase = firstPhaseNum ? `Phase ${firstPhaseNum}` : 'Unknown'
          endPhase = lastPhaseNum ? `Phase ${lastPhaseNum}` : 'Unknown'
        }
      }

      const reflectionDetail: ReflectionDetail = {
        id: sessionWithProfile.id,
        title: sessionWithProfile.title || 'Untitled Reflection',
        status: sessionWithProfile.status,
        created_at: sessionWithProfile.created_at,
        completed_at: sessionWithProfile.completed_at,
        current_step: sessionWithProfile.current_step,
        owner_id: sessionWithProfile.owner_id,
        user_email: sessionWithProfile.profiles?.email || 'Unknown',
        user_name: `${sessionWithProfile.profiles?.first_name || ''} ${sessionWithProfile.profiles?.last_name || ''}`.trim() || 'Unknown User',
        duration_minutes: Math.round(duration),
        message_count: messagesData?.length || 0,
        has_deep_think: deepThinkData && deepThinkData.length > 0,
        has_loop: loopDetected,
        has_stuck: detectedFlags.some(f => f.includes('Stuck')),
        start_phase: startPhase,
        end_phase: endPhase,
      }

      setReflection(reflectionDetail)
      setMessages(messagesData || [])
      setTraces(tracesData || [])
      setFlags(detectedFlags)
    } catch (error) {
      console.error('Error loading reflection details:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return { icon: 'checkmark-circle', color: ds.colors.success.main, text: 'Completed' }
      case 'in_progress':
        return { icon: 'time-outline', color: ds.colors.warning.main, text: 'In Progress' }
      default:
        return { icon: 'close-circle', color: ds.colors.error.main, text: 'Abandoned' }
    }
  }

  const exportTranscript = async () => {
    if (!reflectionId) return

    await exportChatPDF({
      sessionId: reflectionId,
      firstMessage: messages[0]?.content
    })
  }

  if (!visible) return null

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Ionicons name="document-text" size={24} color={ds.colors.primary.main} />
              <Text style={styles.headerTitle}>Reflection Details</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={28} color={ds.colors.text.secondary} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <Text style={styles.loadingText}>Loading reflection details...</Text>
            </View>
          ) : reflection ? (
            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              {/* User Info */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>User Information</Text>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Name:</Text>
                  <Text style={styles.infoValue}>
                    {anonymized ? anonymizeUserName(reflection.id) : reflection.user_name}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email:</Text>
                  <Text style={styles.infoValue}>
                    {anonymized ? anonymizeEmail(reflection.id) : reflection.user_email}
                  </Text>
                </View>
              </View>

              {/* Session Info */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Session Information</Text>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Reflection ID:</Text>
                  <Text style={[styles.infoValue, styles.reflectionId]} selectable={true}>
                    {reflection.id}
                  </Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Started:</Text>
                  <Text style={styles.infoValue}>{formatDate(reflection.created_at)}</Text>
                </View>
                {reflection.completed_at && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Completed:</Text>
                    <Text style={styles.infoValue}>{formatDate(reflection.completed_at)}</Text>
                  </View>
                )}
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Duration:</Text>
                  <Text style={styles.infoValue}>{reflection.duration_minutes} minutes</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Status:</Text>
                  <View style={styles.statusBadge}>
                    <Ionicons
                      name={getStatusBadge(reflection.status).icon as any}
                      size={16}
                      color={getStatusBadge(reflection.status).color}
                    />
                    <Text style={[styles.statusText, { color: getStatusBadge(reflection.status).color }]}>
                      {getStatusBadge(reflection.status).text}
                    </Text>
                  </View>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Messages:</Text>
                  <Text style={styles.infoValue}>{reflection.message_count}</Text>
                </View>
              </View>

              {/* Phase Progression */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Phase Progression</Text>
                <View style={styles.phaseProgression}>
                  <View style={styles.phaseBox}>
                    <Text style={styles.phaseLabel}>Start</Text>
                    <Text style={styles.phaseValue}>{reflection.start_phase}</Text>
                  </View>
                  <Ionicons name="arrow-forward" size={20} color={ds.colors.text.tertiary} />
                  <View style={styles.phaseBox}>
                    <Text style={styles.phaseLabel}>End</Text>
                    <Text style={styles.phaseValue}>{reflection.end_phase}</Text>
                  </View>
                </View>
              </View>

              {/* Flags */}
              {flags.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Alerts & Flags</Text>
                  {flags.map((flag, index) => (
                    <View key={index} style={styles.flagItem}>
                      <Text style={styles.flagText}>{flag}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Full Conversation */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Full Conversation ({messages.length} messages)</Text>
                <View style={styles.conversationContainer}>
                  {messages.map((message, index) => (
                    <View
                      key={message.id}
                      style={[
                        styles.messageItem,
                        message.role === 'user' ? styles.userMessage : styles.assistantMessage
                      ]}
                    >
                      <Text style={styles.messageRole}>
                        {message.role === 'user' ? '👤 User' : '🤖 AI'}
                      </Text>
                      <Text style={styles.messageContent}>{message.content}</Text>
                      <Text style={styles.messageTime}>
                        {new Date(message.created_at).toLocaleTimeString()}
                      </Text>

                      {/* Alignment Feedback Buttons for AI Messages */}
                      {message.role === 'assistant' && (
                        <View style={styles.messageActions}>
                          <AdminFeedbackButtons
                            messageId={message.id}
                            sessionId={reflectionId!}
                            phaseNumber={getPhaseNumber(message.metadata) || 1}
                            messageContent={message.content}
                            userInput={index > 0 ? messages[index - 1]?.content : undefined}
                            isVisible={true}
                          />
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          ) : (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>Failed to load reflection details</Text>
            </View>
          )}

          {/* Footer Actions */}
          {reflection && (
            <View style={styles.footer}>
              <TouchableOpacity style={styles.exportButton} onPress={exportTranscript}>
                <Ionicons name="download-outline" size={20} color="#FFFFFF" />
                <Text style={styles.exportButtonText}>Export Transcript</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[4],
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    width: '100%',
    maxWidth: 800,
    maxHeight: '90%',
    overflow: 'hidden',
    ...ds.shadows.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
  },
  headerTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  closeButton: {
    padding: ds.spacing[2],
  },
  loadingContainer: {
    padding: ds.spacing[8],
    alignItems: 'center',
  },
  loadingText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  errorContainer: {
    padding: ds.spacing[8],
    alignItems: 'center',
  },
  errorText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.error.main,
  },
  content: {
    flex: 1,
    padding: ds.spacing[6],
  },
  section: {
    marginBottom: ds.spacing[6],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.heading,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: ds.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
  },
  infoLabel: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
  },
  infoValue: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  reflectionId: {
    fontFamily: Platform.OS === 'web' ? 'monospace' : 'Courier',
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    backgroundColor: ds.colors.neutral[50],
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.sm,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  statusText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
  },
  phaseProgression: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[4],
    padding: ds.spacing[4],
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.lg,
  },
  phaseBox: {
    alignItems: 'center',
    padding: ds.spacing[3],
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.md,
    minWidth: 100,
  },
  phaseLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    marginBottom: ds.spacing[1],
  },
  phaseValue: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.primary.main,
  },
  flagItem: {
    padding: ds.spacing[3],
    backgroundColor: ds.colors.warning.light,
    borderRadius: ds.borderRadius.md,
    marginBottom: ds.spacing[2],
  },
  flagText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  conversationContainer: {
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    maxHeight: 400,
  },
  messageItem: {
    marginBottom: ds.spacing[4],
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.md,
  },
  userMessage: {
    backgroundColor: '#E3F2FD',
    marginLeft: ds.spacing[4],
  },
  assistantMessage: {
    backgroundColor: '#FFFFFF',
    marginRight: ds.spacing[4],
  },
  messageRole: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
  },
  messageContent: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    lineHeight: 24,
    marginBottom: ds.spacing[2],
  },
  messageTime: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
  },
  messageActions: {
    marginTop: ds.spacing[2],
    paddingTop: ds.spacing[2],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[100],
  },
  footer: {
    padding: ds.spacing[6],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  exportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.full,
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
  },
})
