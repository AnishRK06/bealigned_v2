import { View, Text, TextInput, Pressable, StyleSheet, Modal, ActivityIndicator, ScrollView } from 'react-native'
import { useState, useEffect } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import ds from '../styles/design-system'

interface CoachingFeedbackModalProps {
  visible: boolean
  onClose: () => void
  onSubmit: (feedback: CoachingFeedbackData) => Promise<void>
  messageContext: {
    userInput: string
    aiResponse: string
    phase: string | number
    sessionId: string
  }
  messageId?: string
}

interface FeedbackHistoryItem {
  id: string
  feedbackType: string
  severity: string
  feedbackText: string
  steward: string
  status: string
  createdAt: string
}

export interface CoachingFeedbackData {
  feedbackText: string
  feedbackType: 'tone' | 'content' | 'timing' | 'other'
  severity: 'minor' | 'moderate' | 'critical'
}

export function CoachingFeedbackModal({ visible, onClose, onSubmit, messageContext, messageId }: CoachingFeedbackModalProps) {
  const [feedbackText, setFeedbackText] = useState('')
  const [feedbackType, setFeedbackType] = useState<CoachingFeedbackData['feedbackType']>('content')
  const [severity, setSeverity] = useState<CoachingFeedbackData['severity']>('moderate')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedbackHistory, setFeedbackHistory] = useState<FeedbackHistoryItem[]>([])
  const [isLoadingHistory, setIsLoadingHistory] = useState(false)

  // Fetch feedback history when modal opens
  useEffect(() => {
    console.log('🎯 Modal visibility or messageId changed:', { visible, messageId })
    if (visible && messageId) {
      fetchFeedbackHistory()
    }
  }, [visible, messageId])

  const fetchFeedbackHistory = async () => {
    if (!messageId) {
      console.log('🔍 No messageId provided, skipping history fetch')
      return
    }

    console.log('🔍 Fetching feedback history for messageId:', messageId)
    setIsLoadingHistory(true)
    try {
      const { data, error } = await supabase.functions.invoke('get-coaching-feedback-history', {
        body: { messageId }
      })

      if (error) {
        console.error('❌ Error fetching feedback history:', error)
      } else if (data?.success) {
        console.log('✅ Fetched feedback history:', data.history?.length || 0, 'items')
        console.log('📋 History data:', JSON.stringify(data.history, null, 2))
        setFeedbackHistory(data.history || [])
      }
    } catch (error) {
      console.error('❌ Exception fetching feedback history:', error)
    } finally {
      setIsLoadingHistory(false)
    }
  }

  const handleSubmit = async () => {
    if (!feedbackText.trim()) return

    console.log('💾 Submitting coaching feedback for messageId:', messageId)
    setIsSubmitting(true)
    try {
      await onSubmit({
        feedbackText: feedbackText.trim(),
        feedbackType,
        severity
      })
      console.log('✅ Feedback submitted successfully')

      // Reset form
      setFeedbackText('')
      setFeedbackType('content')
      setSeverity('moderate')

      // Refresh history to show the newly added feedback
      if (messageId) {
        console.log('🔄 Refreshing feedback history after submit...')
        await fetchFeedbackHistory()
        console.log('✅ History refreshed, current count:', feedbackHistory.length)
      }

      onClose()
    } catch (error) {
      console.error('❌ Error submitting coaching feedback:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const typeOptions: Array<{ value: CoachingFeedbackData['feedbackType']; label: string; icon: string }> = [
    { value: 'tone', label: 'Tone', icon: 'musical-notes-outline' },
    { value: 'content', label: 'Content', icon: 'chatbubble-outline' },
    { value: 'timing', label: 'Timing', icon: 'time-outline' },
    { value: 'other', label: 'Other', icon: 'ellipsis-horizontal-outline' }
  ]

  const severityOptions: Array<{ value: CoachingFeedbackData['severity']; label: string; color: string }> = [
    { value: 'minor', label: 'Minor', color: '#10B981' },
    { value: 'moderate', label: 'Moderate', color: '#F59E0B' },
    { value: 'critical', label: 'Critical', color: '#EF4444' }
  ]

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
              <Ionicons name="school-outline" size={24} color={ds.colors.primary.main} />
              <Text style={styles.headerTitle}>Coaching Feedback</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={ds.colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {/* Feedback History */}
            {messageId && (
              <View style={styles.historySection}>
                <View style={styles.historySectionHeader}>
                  <Ionicons name="time-outline" size={18} color={ds.colors.text.secondary} />
                  <Text style={styles.sectionLabel}>Previous Feedback ({feedbackHistory.length})</Text>
                </View>

                {isLoadingHistory ? (
                  <View style={styles.historyLoading}>
                    <ActivityIndicator size="small" color={ds.colors.primary.main} />
                    <Text style={styles.historyLoadingText}>Loading history...</Text>
                  </View>
                ) : feedbackHistory.length === 0 ? (
                  <View style={styles.historyEmpty}>
                    <Ionicons name="document-outline" size={32} color={ds.colors.text.tertiary} />
                    <Text style={styles.historyEmptyText}>No previous feedback for this message</Text>
                  </View>
                ) : (
                  <View style={styles.historyList}>
                    {feedbackHistory.map((item) => (
                      <View key={item.id} style={styles.historyItem}>
                        <View style={styles.historyItemHeader}>
                          <View style={styles.historyItemBadges}>
                            <View style={[styles.historyBadge, styles.historyBadgeType]}>
                              <Text style={styles.historyBadgeText}>{item.feedbackType}</Text>
                            </View>
                            <View style={[
                              styles.historyBadge,
                              item.severity === 'critical' && styles.historyBadgeCritical,
                              item.severity === 'moderate' && styles.historyBadgeModerate,
                              item.severity === 'minor' && styles.historyBadgeMinor
                            ]}>
                              <Text style={styles.historyBadgeText}>{item.severity}</Text>
                            </View>
                          </View>
                          <Text style={styles.historyTimestamp}>
                            {new Date(item.createdAt).toLocaleDateString()} {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </Text>
                        </View>
                        <Text style={styles.historyFeedbackText}>{item.feedbackText}</Text>
                        <Text style={styles.historySteward}>— {item.steward}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.historySeparator} />
              </View>
            )}

            {/* Context Preview */}
            <View style={styles.contextSection}>
              <Text style={styles.sectionLabel}>Message Context:</Text>
              <View style={styles.contextPreview}>
                <View style={styles.contextItem}>
                  <Text style={styles.contextRole}>User:</Text>
                  <Text style={styles.contextText} numberOfLines={2}>
                    {messageContext.userInput}
                  </Text>
                </View>
                <View style={styles.contextItem}>
                  <Text style={styles.contextRole}>AI Response:</Text>
                  <Text style={styles.contextText} numberOfLines={3}>
                    {messageContext.aiResponse}
                  </Text>
                </View>
                <Text style={styles.contextPhase}>
                  Phase {messageContext.phase}
                </Text>
              </View>
            </View>

            {/* Feedback Type Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Feedback Type:</Text>
              <View style={styles.typeGrid}>
                {typeOptions.map((option) => (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.typeOption,
                      feedbackType === option.value && styles.typeOptionActive
                    ]}
                    onPress={() => setFeedbackType(option.value)}
                  >
                    <Ionicons
                      name={option.icon as any}
                      size={20}
                      color={feedbackType === option.value ? ds.colors.primary.main : ds.colors.text.secondary}
                    />
                    <Text style={[
                      styles.typeLabel,
                      feedbackType === option.value && styles.typeLabelActive
                    ]}>
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Severity Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Severity:</Text>
              <View style={styles.severityRow}>
                {severityOptions.map((option) => (
                  <Pressable
                    key={option.value}
                    style={[
                      styles.severityOption,
                      severity === option.value && { borderColor: option.color, backgroundColor: option.color + '10' }
                    ]}
                    onPress={() => setSeverity(option.value)}
                  >
                    <View style={[styles.severityDot, { backgroundColor: option.color }]} />
                    <Text style={[
                      styles.severityLabel,
                      severity === option.value && { color: option.color }
                    ]}>
                      {option.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Feedback Text */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Your Feedback:</Text>
              <TextInput
                style={styles.feedbackInput}
                value={feedbackText}
                onChangeText={setFeedbackText}
                placeholder="What should be improved? Be specific about what worked and what didn't..."
                placeholderTextColor={ds.colors.text.tertiary}
                multiline
                maxLength={500}
                textAlignVertical="top"
              />
              <Text style={styles.charCount}>{feedbackText.length}/500</Text>
            </View>

            {/* Submit Button */}
            <Pressable
              style={[
                styles.submitButton,
                (!feedbackText.trim() || isSubmitting) && styles.submitButtonDisabled
              ]}
              onPress={handleSubmit}
              disabled={!feedbackText.trim() || isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="send" size={20} color="#fff" />
                  <Text style={styles.submitButtonText}>Submit Coaching Feedback</Text>
                </>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: ds.colors.background.primary,
    borderTopLeftRadius: ds.borderRadius.xl,
    borderTopRightRadius: ds.borderRadius.xl,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[5],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  headerTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  closeButton: {
    padding: ds.spacing[2],
  },
  content: {
    padding: ds.spacing[5],
  },
  section: {
    marginBottom: ds.spacing[5],
  },
  sectionLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  contextSection: {
    marginBottom: ds.spacing[5],
  },
  contextPreview: {
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  contextItem: {
    marginBottom: ds.spacing[3],
  },
  contextRole: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[1],
  },
  contextText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.sm.lineHeight,
  },
  contextPhase: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    marginTop: ds.spacing[2],
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  typeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    borderWidth: 2,
    borderColor: ds.colors.neutral[200],
    backgroundColor: ds.colors.background.primary,
    minWidth: 100,
  },
  typeOptionActive: {
    borderColor: ds.colors.primary.main,
    backgroundColor: ds.colors.primary.lightest,
  },
  typeLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
  },
  typeLabelActive: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  severityRow: {
    flexDirection: 'row',
    gap: ds.spacing[2],
  },
  severityOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    borderWidth: 2,
    borderColor: ds.colors.neutral[200],
    backgroundColor: ds.colors.background.primary,
  },
  severityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  severityLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
  },
  feedbackInput: {
    borderWidth: 2,
    borderColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    minHeight: 120,
    backgroundColor: ds.colors.background.primary,
  },
  charCount: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    textAlign: 'right',
    marginTop: ds.spacing[1],
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginTop: ds.spacing[2],
    marginBottom: ds.spacing[4],
  },
  submitButtonDisabled: {
    opacity: 0.5,
  },
  submitButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#fff',
  },
  historySection: {
    marginBottom: ds.spacing[5],
  },
  historySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginBottom: ds.spacing[3],
  },
  historyLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[5],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
  },
  historyLoadingText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  historyEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: ds.spacing[6],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
    gap: ds.spacing[2],
  },
  historyEmptyText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
  },
  historyList: {
    gap: ds.spacing[3],
  },
  historyItem: {
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    borderLeftWidth: 3,
    borderLeftColor: ds.colors.primary.main,
  },
  historyItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[2],
  },
  historyItemBadges: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    flex: 1,
  },
  historyBadge: {
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.sm,
    backgroundColor: ds.colors.neutral[200],
  },
  historyBadgeType: {
    backgroundColor: ds.colors.primary.lightest,
  },
  historyBadgeCritical: {
    backgroundColor: '#FEE2E2',
  },
  historyBadgeModerate: {
    backgroundColor: '#FEF3C7',
  },
  historyBadgeMinor: {
    backgroundColor: '#D1FAE5',
  },
  historyBadgeText: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textTransform: 'capitalize',
  },
  historyTimestamp: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    marginLeft: ds.spacing[2],
  },
  historyFeedbackText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.sm.lineHeight,
    marginBottom: ds.spacing[2],
  },
  historySteward: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
  },
  historySeparator: {
    height: 1,
    backgroundColor: ds.colors.neutral[200],
    marginTop: ds.spacing[4],
    marginBottom: ds.spacing[2],
  },
})
