import { View, Text, ScrollView, Pressable, StyleSheet, ActivityIndicator, Alert, useWindowDimensions } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useState, useEffect } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'
import { useAdmin } from '../../contexts/AdminContext'
import InAppNavigationHeader from '../../components/InAppNavigationHeader'
import ds from '../../styles/design-system'

interface DraftExemplar {
  id: string
  phase: string
  why: string
  input_snippet: string
  response_snippet: string
  tags: string[]
  steward: string
  status: string
  version_tag: string
  created_at: string
  source_ref: string | null
}

export default function CoachingReviewScreen() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isTablet = width >= 768
  const { isActualAdmin } = useAdmin()

  const [drafts, setDrafts] = useState<DraftExemplar[]>([])
  const [loading, setLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<'draft' | 'approved'>('draft')

  useEffect(() => {
    if (!isActualAdmin) {
      Alert.alert('Access Denied', 'This page is for admins only')
      router.back()
      return
    }

    loadDrafts()
  }, [isActualAdmin, viewMode])

  const loadDrafts = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('v3_vector.exemplars')
        .select('*')
        .eq('status', viewMode)
        .contains('tags', ['coaching'])
        .order('created_at', { ascending: false })

      if (error) {
        console.error('Error loading coaching feedback:', error)
        Alert.alert('Error', 'Failed to load coaching feedback')
      } else {
        setDrafts(data || [])
      }
    } catch (error) {
      console.error('Exception loading coaching feedback:', error)
      Alert.alert('Error', 'Failed to load coaching feedback')
    } finally {
      setLoading(false)
    }
  }

  const handleApprove = async (id: string) => {
    setProcessingId(id)
    try {
      const { data, error } = await supabase.functions.invoke('approve-coaching-exemplar', {
        body: { id }
      })

      if (error) {
        console.error('Error approving:', error)
        Alert.alert('Error', 'Failed to approve coaching feedback')
      } else {
        console.log('Approved successfully:', data)
        Alert.alert('Success', data.message || 'Coaching feedback approved and embedded!')
        await loadDrafts()
      }
    } catch (error) {
      console.error('Exception approving:', error)
      Alert.alert('Error', 'Failed to approve coaching feedback')
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (id: string) => {
    setProcessingId(id)
    try {
      const { data, error } = await supabase.functions.invoke('reject-coaching-exemplar', {
        body: { id }
      })

      if (error) {
        console.error('Error rejecting:', error)
        Alert.alert('Error', 'Failed to reject coaching feedback')
      } else {
        console.log('Rejected successfully:', data)
        Alert.alert('Success', 'Coaching feedback rejected')
        await loadDrafts()
      }
    } catch (error) {
      console.error('Exception rejecting:', error)
      Alert.alert('Error', 'Failed to reject coaching feedback')
    } finally {
      setProcessingId(null)
    }
  }

  const renderDraftCard = (draft: DraftExemplar) => {
    const isProcessing = processingId === draft.id
    const severityColor =
      draft.tags.includes('critical') ? '#EF4444' :
      draft.tags.includes('moderate') ? '#F59E0B' :
      '#10B981'

    return (
      <View key={draft.id} style={[styles.card, isTablet && styles.cardTablet]}>
        {/* Header with Phase and Tags */}
        <View style={styles.cardHeader}>
          <View style={styles.phaseContainer}>
            <Ionicons name="layers-outline" size={16} color={ds.colors.primary.main} />
            <Text style={styles.phaseText}>{draft.phase}</Text>
          </View>
          <View style={styles.tagsContainer}>
            {draft.tags.map((tag, i) => (
              <View
                key={i}
                style={[
                  styles.tag,
                  (tag === 'critical' || tag === 'moderate' || tag === 'minor') && { backgroundColor: severityColor + '20' }
                ]}
              >
                <Text style={[styles.tagText, { color: (tag === 'critical' || tag === 'moderate' || tag === 'minor') ? severityColor : ds.colors.text.secondary }]}>
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Feedback Content */}
        <View style={styles.feedbackSection}>
          <Text style={styles.sectionLabel}>Feedback:</Text>
          <Text style={styles.feedbackText}>{draft.why}</Text>
        </View>

        {/* Message Context */}
        <View style={styles.contextSection}>
          <Text style={styles.sectionLabel}>Message Context:</Text>
          <View style={styles.contextItem}>
            <Text style={styles.contextRole}>User Input:</Text>
            <Text style={styles.contextText} numberOfLines={3}>{draft.input_snippet || 'N/A'}</Text>
          </View>
          <View style={styles.contextItem}>
            <Text style={styles.contextRole}>AI Response:</Text>
            <Text style={styles.contextText} numberOfLines={3}>{draft.response_snippet || 'N/A'}</Text>
          </View>
        </View>

        {/* Metadata */}
        <View style={styles.metadata}>
          <Text style={styles.metadataText}>
            <Ionicons name="person-outline" size={12} /> {draft.steward}
          </Text>
          <Text style={styles.metadataText}>
            <Ionicons name="calendar-outline" size={12} /> {new Date(draft.created_at).toLocaleDateString()}
          </Text>
          {draft.source_ref && (
            <Text style={styles.metadataText}>
              <Ionicons name="link-outline" size={12} /> {draft.source_ref}
            </Text>
          )}
        </View>

        {/* Actions */}
        {viewMode === 'draft' && (
          <View style={styles.actions}>
            <Pressable
              style={[styles.actionButton, styles.approveButton, isProcessing && styles.actionButtonDisabled]}
              onPress={() => handleApprove(draft.id)}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>Approve & Embed</Text>
                </>
              )}
            </Pressable>
            <Pressable
              style={[styles.actionButton, styles.rejectButton, isProcessing && styles.actionButtonDisabled]}
              onPress={() => handleReject(draft.id)}
              disabled={isProcessing}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="close-circle" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>Reject</Text>
                </>
              )}
            </Pressable>
          </View>
        )}

        {/* Approved Metadata */}
        {viewMode === 'approved' && (draft as any).reviewed_by && (
          <View style={styles.approvedMetadata}>
            <Text style={styles.approvedText}>
              <Ionicons name="checkmark-circle" size={14} color="#10B981" />
              Approved by {(draft as any).reviewed_by} on {new Date((draft as any).reviewed_at).toLocaleDateString()}
            </Text>
          </View>
        )}
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <InAppNavigationHeader onLogoPress={() => router.push('/dashboard')} />

      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Coaching Feedback Review</Text>
          <Text style={styles.subtitle}>
            Review and approve coaching feedback to improve AI responses
          </Text>
        </View>
        <Pressable onPress={loadDrafts} style={styles.refreshButton}>
          <Ionicons name="refresh" size={24} color={ds.colors.primary.main} />
        </Pressable>
      </View>

      {/* View Mode Toggle */}
      <View style={styles.toggleContainer}>
        <Pressable
          style={[styles.toggleButton, viewMode === 'draft' && styles.toggleButtonActive]}
          onPress={() => setViewMode('draft')}
        >
          <Text style={[styles.toggleButtonText, viewMode === 'draft' && styles.toggleButtonTextActive]}>
            Pending Review ({drafts.length})
          </Text>
        </Pressable>
        <Pressable
          style={[styles.toggleButton, viewMode === 'approved' && styles.toggleButtonActive]}
          onPress={() => setViewMode('approved')}
        >
          <Text style={[styles.toggleButtonText, viewMode === 'approved' && styles.toggleButtonTextActive]}>
            Approved
          </Text>
        </Pressable>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={styles.contentContainer}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={ds.colors.primary.main} />
            <Text style={styles.loadingText}>Loading coaching feedback...</Text>
          </View>
        ) : drafts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="checkmark-done-circle-outline" size={64} color={ds.colors.text.tertiary} />
            <Text style={styles.emptyText}>
              {viewMode === 'draft'
                ? 'No coaching feedback pending review'
                : 'No approved coaching feedback yet'
              }
            </Text>
            <Text style={styles.emptySubtext}>
              {viewMode === 'draft'
                ? 'Coaching feedback will appear here after submission'
                : 'Approved feedback will be used to improve AI responses'
              }
            </Text>
          </View>
        ) : (
          drafts.map((draft) => renderDraftCard(draft))
        )}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.secondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[4],
    backgroundColor: ds.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  title: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  subtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginTop: ds.spacing[1],
  },
  refreshButton: {
    padding: ds.spacing[2],
  },
  toggleContainer: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[3],
    backgroundColor: ds.colors.background.primary,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  toggleButton: {
    flex: 1,
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.background.secondary,
    borderWidth: 2,
    borderColor: 'transparent',
    alignItems: 'center',
  },
  toggleButtonActive: {
    backgroundColor: ds.colors.primary.lightest,
    borderColor: ds.colors.primary.main,
  },
  toggleButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.secondary,
  },
  toggleButtonTextActive: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: ds.spacing[6],
    gap: ds.spacing[4],
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: ds.spacing[10],
    gap: ds.spacing[3],
  },
  loadingText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: ds.spacing[10],
    gap: ds.spacing[3],
  },
  emptyText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    textAlign: 'center',
  },
  emptySubtext: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    textAlign: 'center',
    maxWidth: 400,
  },
  card: {
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[5],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  cardTablet: {
    maxWidth: 800,
    alignSelf: 'center',
    width: '100%',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[4],
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  phaseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.lightest,
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
  },
  phaseText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    textTransform: 'capitalize',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[1],
  },
  tag: {
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.sm,
    backgroundColor: ds.colors.neutral[100],
  },
  tagText: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.secondary,
    textTransform: 'capitalize',
  },
  feedbackSection: {
    marginBottom: ds.spacing[4],
  },
  sectionLabel: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: ds.spacing[2],
  },
  feedbackText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    fontWeight: ds.typography.fontWeight.medium,
  },
  contextSection: {
    marginBottom: ds.spacing[4],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.md,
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
  metadata: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[4],
  },
  metadataText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
  },
  actions: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  approveButton: {
    backgroundColor: '#10B981',
  },
  rejectButton: {
    backgroundColor: '#EF4444',
  },
  actionButtonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#fff',
  },
  approvedMetadata: {
    paddingTop: ds.spacing[3],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  approvedText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: '#10B981',
    fontWeight: ds.typography.fontWeight.medium,
  },
})
