import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native'
import { Brain, Clock, CheckCircle2, XCircle } from 'lucide-react-native'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'

interface DeepThinkItem {
  id: string
  session_id: string
  requested_at: string
  due_at: string
  status: 'pending' | 'in_review' | 'delivered' | 'cancelled'
  payload: {
    trigger?: string
    context?: string
    threeWhyRecap?: {
      userWhy?: string
      coParentWhy?: string
      childNeed?: string
    }
    recentMessages?: Array<{
      role: string
      content: string
    }>
  }
  created_at: string
  updated_at: string
}

interface SessionInfo {
  owner_id: string
  current_step: number
  flow_state?: {
    context?: {
      why?: string
      coparent_perspective?: string
      child_need?: string
      issue?: string
      emotions?: string
    }
  }
  profiles?: {
    first_name?: string
    last_name?: string
    email?: string
  }
}

export default function DeepThinkQueue() {
  const [queueItems, setQueueItems] = useState<DeepThinkItem[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedItem, setSelectedItem] = useState<DeepThinkItem | null>(null)
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null)
  const [messages, setMessages] = useState<any[]>([])
  const [alignedInsight, setAlignedInsight] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [filterStatus, setFilterStatus] = useState<string>('pending')

  useEffect(() => {
    loadQueueItems()
  }, [filterStatus])

  useEffect(() => {
    if (selectedItem) {
      loadSessionDetails(selectedItem.session_id)
    }
  }, [selectedItem])

  const loadQueueItems = async () => {
    try {
      setLoading(true)
      console.log('🔍 Loading queue items with filter:', filterStatus)

      let query = supabase
        .from('aligned_insights_queue')
        .select('*')
        .order('requested_at', { ascending: false })

      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus)
      }

      const { data, error } = await query

      console.log('📊 Queue query result:', { data, error })

      if (error) {
        console.error('❌ Queue query error:', error)
        throw error
      }

      console.log(`✅ Loaded ${data?.length || 0} queue items`)
      setQueueItems(data || [])
    } catch (error) {
      console.error('❌ Error loading queue:', error)
      if (Platform.OS === 'web') {
        window.alert(`Failed to load Deep Think queue: ${error.message}`)
      } else {
        Alert.alert('Error', 'Failed to load Deep Think queue')
      }
    } finally {
      setLoading(false)
    }
  }

  const loadSessionDetails = async (sessionId: string) => {
    try {
      console.log('🔍 Loading session details for:', sessionId)

      // Load session info with flow state
      const { data: session, error: sessionError } = await supabase
        .from('reflection_sessions')
        .select('owner_id, current_step, flow_state')
        .eq('id', sessionId)
        .single()

      if (sessionError) {
        console.error('❌ Session query error:', sessionError)
        throw sessionError
      }

      console.log('✅ Session loaded:', session)

      // Load profile separately (owner_id references auth.users, not profiles directly)
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('id', session.owner_id)
        .single()

      if (profileError) {
        console.error('❌ Profile query error:', profileError)
        // Don't throw - we can still show session without profile
      }

      console.log('✅ Profile loaded:', profile)

      // Combine session and profile data
      const sessionWithProfile: SessionInfo = {
        ...session,
        profiles: profile || undefined
      }

      setSessionInfo(sessionWithProfile)

      // Load session messages
      const { data: msgs, error: msgsError } = await supabase
        .from('reflection_messages')
        .select('*')
        .eq('session_id', sessionId)
        .order('created_at', { ascending: true })

      if (msgsError) throw msgsError
      setMessages(msgs || [])
    } catch (error) {
      console.error('Error loading session details:', error)
    }
  }

  const updateStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase
        .from('aligned_insights_queue')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', id)

      if (error) throw error

      await loadQueueItems()

      if (Platform.OS === 'web') {
        window.alert('Status updated successfully')
      } else {
        Alert.alert('Success', 'Status updated successfully')
      }
    } catch (error) {
      console.error('Error updating status:', error)
      if (Platform.OS === 'web') {
        window.alert('Failed to update status')
      } else {
        Alert.alert('Error', 'Failed to update status')
      }
    }
  }

  const submitAlignedInsight = async () => {
    if (!selectedItem || !alignedInsight.trim()) {
      if (Platform.OS === 'web') {
        window.alert('Please enter an Aligned Insight')
      } else {
        Alert.alert('Error', 'Please enter an Aligned Insight')
      }
      return
    }

    try {
      setSubmitting(true)

      // Call the deliver-aligned-insight Edge Function
      const { data, error } = await supabase.functions.invoke('deliver-aligned-insight', {
        body: {
          queueItemId: selectedItem.id,
          sessionId: selectedItem.session_id,
          alignedInsight: alignedInsight.trim(),
        }
      })

      if (error) throw error

      if (Platform.OS === 'web') {
        window.alert('Aligned Insight delivered successfully!')
      } else {
        Alert.alert('Success', 'Aligned Insight delivered successfully!')
      }

      setAlignedInsight('')
      setSelectedItem(null)
      await loadQueueItems()
    } catch (error) {
      console.error('Error submitting insight:', error)
      if (Platform.OS === 'web') {
        window.alert('Failed to deliver Aligned Insight')
      } else {
        Alert.alert('Error', 'Failed to deliver Aligned Insight')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending':
        return ds.colors.warning.main
      case 'in_review':
        return ds.colors.info.main
      case 'delivered':
        return ds.colors.success.main
      case 'cancelled':
        return ds.colors.error.main
      default:
        return ds.colors.neutral[400]
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return Clock
      case 'in_review':
        return Brain
      case 'delivered':
        return CheckCircle2
      case 'cancelled':
        return XCircle
      default:
        return Clock
    }
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ds.colors.primary.main} />
        <Text style={styles.loadingText}>Loading Deep Think Queue...</Text>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Brain size={28} color={ds.colors.primary.main} strokeWidth={2} />
        <View style={styles.headerText}>
          <Text style={styles.title}>Deep Think Queue</Text>
          <Text style={styles.subtitle}>
            Review and respond to deep reflection requests with expert Aligned Insights
          </Text>
        </View>
      </View>

      {/* Status Filter */}
      <View style={styles.filterContainer}>
        {['all', 'pending', 'in_review', 'delivered', 'cancelled'].map((status) => (
          <Pressable
            key={status}
            style={[styles.filterButton, filterStatus === status && styles.filterButtonActive]}
            onPress={() => setFilterStatus(status)}
          >
            <Text style={[styles.filterButtonText, filterStatus === status && styles.filterButtonTextActive]}>
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.content}>
        {/* Queue List */}
        <View style={styles.queueList}>
          <Text style={styles.sectionTitle}>Queue Items ({queueItems.length})</Text>
          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {queueItems.length === 0 ? (
              <View style={styles.emptyState}>
                <Brain size={48} color={ds.colors.neutral[300]} strokeWidth={1.5} />
                <Text style={styles.emptyStateText}>No items in queue</Text>
              </View>
            ) : (
              queueItems.map((item) => {
                const StatusIcon = getStatusIcon(item.status)
                return (
                  <Pressable
                    key={item.id}
                    style={[
                      styles.queueItem,
                      selectedItem?.id === item.id && styles.queueItemSelected
                    ]}
                    onPress={() => setSelectedItem(item)}
                  >
                    <View style={styles.queueItemHeader}>
                      <StatusIcon
                        size={20}
                        color={getStatusColor(item.status)}
                        strokeWidth={2}
                      />
                      <View style={styles.queueItemInfo}>
                        <Text style={styles.queueItemTitle}>
                          Trigger: {item.payload?.trigger || 'User-requested'}
                        </Text>
                        <Text style={styles.queueItemMeta}>
                          Requested: {formatDate(item.requested_at)}
                        </Text>
                        {item.due_at && (
                          <Text style={styles.queueItemMeta}>
                            Due: {formatDate(item.due_at)}
                          </Text>
                        )}
                      </View>
                    </View>
                  </Pressable>
                )
              })
            )}
          </ScrollView>
        </View>

        {/* Detail Panel */}
        {selectedItem ? (
          <View style={styles.detailPanel}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.detailHeader}>
                <Text style={styles.detailTitle}>Deep Think Details</Text>
                <View style={styles.statusButtons}>
                  <Pressable
                    style={[styles.statusButton, styles.statusButtonReview]}
                    onPress={() => updateStatus(selectedItem.id, 'in_review')}
                  >
                    <Text style={styles.statusButtonText}>Mark In Review</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.statusButton, styles.statusButtonCancel]}
                    onPress={() => updateStatus(selectedItem.id, 'cancelled')}
                  >
                    <Text style={styles.statusButtonText}>Cancel</Text>
                  </Pressable>
                </View>
              </View>

              {/* User Info */}
              {sessionInfo && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>User Information</Text>
                  <Text style={styles.infoText}>
                    {sessionInfo.profiles?.first_name} {sessionInfo.profiles?.last_name}
                  </Text>
                  <Text style={styles.infoTextSmall}>{sessionInfo.profiles?.email}</Text>
                  <Text style={styles.infoTextSmall}>Current Phase: {sessionInfo.current_step}</Text>
                </View>
              )}

              {/* Issue Summary */}
              {sessionInfo?.flow_state?.context?.issue && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>Situation Overview</Text>
                  <View style={styles.whyItem}>
                    <Text style={styles.whyText}>{sessionInfo.flow_state.context.issue}</Text>
                  </View>
                </View>
              )}

              {/* Three-Why Recap from Flow State */}
              {sessionInfo?.flow_state?.context && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>Three-Why Recap</Text>
                  {sessionInfo.flow_state.context.why && (
                    <View style={styles.whyItem}>
                      <Text style={styles.whyLabel}>User's Why:</Text>
                      <Text style={styles.whyText}>{sessionInfo.flow_state.context.why}</Text>
                    </View>
                  )}
                  {sessionInfo.flow_state.context.coparent_perspective && (
                    <View style={styles.whyItem}>
                      <Text style={styles.whyLabel}>Co-Parent's Perspective:</Text>
                      <Text style={styles.whyText}>{sessionInfo.flow_state.context.coparent_perspective}</Text>
                    </View>
                  )}
                  {sessionInfo.flow_state.context.child_need && (
                    <View style={styles.whyItem}>
                      <Text style={styles.whyLabel}>Child's Need:</Text>
                      <Text style={styles.whyText}>{sessionInfo.flow_state.context.child_need}</Text>
                    </View>
                  )}
                  {sessionInfo.flow_state.context.emotions && (
                    <View style={styles.whyItem}>
                      <Text style={styles.whyLabel}>Emotional Layer:</Text>
                      <Text style={styles.whyText}>{sessionInfo.flow_state.context.emotions}</Text>
                    </View>
                  )}
                </View>
              )}

              {/* Full Conversation - Now prominently displayed */}
              {messages.length > 0 && (
                <View style={styles.section}>
                  <Text style={styles.sectionLabel}>Complete Reflection Transcript ({messages.length} messages)</Text>
                  <Text style={styles.insightGuidance}>
                    Full conversation showing user's journey through all phases
                  </Text>
                  <ScrollView style={styles.messagesScrollExpanded} nestedScrollEnabled>
                    {messages.map((msg) => (
                      <View key={msg.id} style={styles.fullMessage}>
                        <Text style={styles.fullMessageRole}>
                          {msg.role === 'user' ? '👤 User' : '🤖 AI'}
                        </Text>
                        <Text style={styles.fullMessageContent}>{msg.content}</Text>
                        <Text style={styles.fullMessageTime}>
                          {formatDate(msg.created_at)}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Aligned Insight Form */}
              <View style={styles.section}>
                <Text style={styles.sectionLabel}>Craft Aligned Insight</Text>
                <Text style={styles.insightGuidance}>
                  Provide a thoughtful, creative response that honors the user's reflection and offers
                  aligned options grounded in BeH2O® principles.
                </Text>
                <TextInput
                  style={styles.insightInput}
                  placeholder="Write your Aligned Insight here..."
                  placeholderTextColor={ds.colors.neutral[400]}
                  value={alignedInsight}
                  onChangeText={setAlignedInsight}
                  multiline
                  numberOfLines={12}
                  textAlignVertical="top"
                />
                <Pressable
                  style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                  onPress={submitAlignedInsight}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <CheckCircle2 size={20} color="#FFFFFF" strokeWidth={2} />
                      <Text style={styles.submitButtonText}>Deliver Aligned Insight</Text>
                    </>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        ) : (
          <View style={styles.emptyDetail}>
            <Brain size={64} color={ds.colors.neutral[200]} strokeWidth={1} />
            <Text style={styles.emptyDetailText}>
              Select an item from the queue to review and respond
            </Text>
          </View>
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.secondary,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: ds.colors.background.secondary,
  },
  loadingText: {
    marginTop: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ds.colors.background.primary,
    padding: ds.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
    gap: ds.spacing[4],
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  subtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
  },
  filterContainer: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    padding: ds.spacing[4],
    backgroundColor: ds.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  filterButton: {
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.background.secondary,
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
  },
  filterButtonActive: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  filterButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
  },
  content: {
    flex: 1,
    flexDirection: 'row',
  },
  queueList: {
    width: '35%',
    borderRightWidth: 1,
    borderRightColor: ds.colors.neutral[200],
    backgroundColor: ds.colors.background.primary,
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    padding: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  scrollView: {
    flex: 1,
  },
  emptyState: {
    padding: ds.spacing[8],
    alignItems: 'center',
  },
  emptyStateText: {
    marginTop: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
  queueItem: {
    padding: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
    backgroundColor: ds.colors.background.primary,
  },
  queueItemSelected: {
    backgroundColor: ds.colors.primary.light,
    borderLeftWidth: 3,
    borderLeftColor: ds.colors.primary.main,
  },
  queueItemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ds.spacing[3],
  },
  queueItemInfo: {
    flex: 1,
  },
  queueItemTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  queueItemMeta: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
  },
  detailPanel: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
    padding: ds.spacing[6],
  },
  emptyDetail: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[8],
  },
  emptyDetailText: {
    marginTop: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[6],
  },
  detailTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  statusButtons: {
    flexDirection: 'row',
    gap: ds.spacing[2],
  },
  statusButton: {
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
  },
  statusButtonReview: {
    backgroundColor: ds.colors.info.main,
  },
  statusButtonCancel: {
    backgroundColor: ds.colors.error.main,
  },
  statusButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: '#FFFFFF',
    fontFamily: ds.typography.fontFamily.base,
  },
  section: {
    marginBottom: ds.spacing[6],
  },
  sectionLabel: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[3],
  },
  infoText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  infoTextSmall: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
  },
  whyItem: {
    marginBottom: ds.spacing[3],
    padding: ds.spacing[3],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.md,
  },
  whyLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1],
  },
  whyText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  messageItem: {
    marginBottom: ds.spacing[3],
    padding: ds.spacing[3],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.md,
  },
  messageRole: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1],
  },
  messageContent: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  messagesScroll: {
    maxHeight: 400,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[3],
  },
  messagesScrollExpanded: {
    maxHeight: 600,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[4],
    backgroundColor: ds.colors.background.secondary,
  },
  fullMessage: {
    marginBottom: ds.spacing[4],
    paddingBottom: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  fullMessageRole: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[2],
  },
  fullMessageContent: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[2],
  },
  fullMessageTime: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
  insightGuidance: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[3],
    fontStyle: 'italic',
  },
  insightInput: {
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    backgroundColor: ds.colors.background.secondary,
    minHeight: 240,
    marginBottom: ds.spacing[4],
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.md,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#FFFFFF',
    fontFamily: ds.typography.fontFamily.base,
  },
})
