/**
 * Survey Response Detail Modal
 *
 * Displays detailed information about a single survey response including:
 * - User information
 * - Survey template and campaign details
 * - Individual question responses
 * - Context and metadata
 * - Timestamps and duration
 */

import React, { useState, useEffect } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import StandardModal from '../StandardModal'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'

// ================================================================
// TYPES
// ================================================================

interface SurveyResponseDetailModalProps {
  visible: boolean
  response: {
    id: string
    user_id: string | null
    user_name: string
    user_email: string
    user_alignment_code: string | null
    template_id: string
    template_name: string
    campaign_id: string | null
    campaign_name: string | null
    trigger_location: string
    context_type: string | null
    context_id: string | null
    responses: any
    user_snapshot: any
    started_at: string
    completed_at: string | null
    created_at: string
    device_type: string | null
    user_agent: string | null
    is_admin: boolean
    is_testing_user: boolean
    duration_minutes: number | null
  }
  onClose: () => void
}

interface SurveyTemplate {
  id: string
  name: string
  title: string
  description: string | null
  questions: any[]
}

// ================================================================
// MAIN COMPONENT
// ================================================================

export function SurveyResponseDetailModal({
  visible,
  response,
  onClose
}: SurveyResponseDetailModalProps) {
  const [template, setTemplate] = useState<SurveyTemplate | null>(null)
  const [loading, setLoading] = useState(true)

  // Load survey template to display questions
  useEffect(() => {
    if (!visible || !response) return

    const loadTemplate = async () => {
      setLoading(true)
      try {
        const { data, error } = await supabase
          .from('survey_templates')
          .select('*')
          .eq('id', response.template_id)
          .single()

        if (error) throw error
        setTemplate(data)
      } catch (err) {
        console.error('Error loading survey template:', err)
      } finally {
        setLoading(false)
      }
    }

    loadTemplate()
  }, [visible, response])

  // ================================================================
  // FORMATTING HELPERS
  // ================================================================

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  const formatTriggerLocation = (location: string) => {
    return location.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  }

  const getQuestionText = (questionId: string): string => {
    if (!template) return questionId
    const question = template.questions.find((q: any) => q.id === questionId)
    return question?.question || questionId
  }

  const formatQuestionResponse = (questionId: string, responseData: any): string => {
    if (!responseData || !responseData.value) return 'No response'

    const value = responseData.value

    // Array values (checkboxes)
    if (Array.isArray(value)) {
      return value.length > 0 ? value.join(', ') : 'No selections'
    }

    // String or number values
    return String(value)
  }

  // ================================================================
  // RENDER
  // ================================================================

  return (
    <StandardModal
      visible={visible}
      onClose={onClose}
      title="Survey Response Details"
      subtitle={`Response ID: ${response.id.slice(0, 8)}...`}
      headerIcon="document-text"
      maxWidth={800}
      buttons={[
        {
          text: 'Close',
          onPress: onClose,
          variant: 'secondary'
        }
      ]}
    >
      <ScrollView style={styles.container}>
        {loading ? (
          <View style={styles.loadingContainer}>
            <Text style={styles.loadingText}>Loading details...</Text>
          </View>
        ) : (
          <View style={styles.content}>
            {/* User Information */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>User Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Name:</Text>
                  <Text style={styles.infoValue}>{response.user_name}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Email:</Text>
                  <Text style={styles.infoValue}>{response.user_email}</Text>
                </View>
                {response.user_alignment_code && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Alignment Code:</Text>
                    <Text style={styles.infoValue}>{response.user_alignment_code}</Text>
                  </View>
                )}
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>User Type:</Text>
                  <View style={styles.badgeContainer}>
                    {response.is_admin && <Text style={styles.adminBadge}>Admin</Text>}
                    {response.is_testing_user && <Text style={styles.testBadge}>Test User</Text>}
                    {!response.is_admin && !response.is_testing_user && (
                      <Text style={styles.infoValue}>Standard User</Text>
                    )}
                  </View>
                </View>
              </View>
            </View>

            {/* Survey Information */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Survey Information</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Template:</Text>
                  <Text style={styles.infoValue}>{response.template_name}</Text>
                </View>
                {response.campaign_name && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Campaign:</Text>
                    <Text style={styles.infoValue}>{response.campaign_name}</Text>
                  </View>
                )}
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Trigger Location:</Text>
                  <Text style={styles.infoValue}>
                    {formatTriggerLocation(response.trigger_location)}
                  </Text>
                </View>
                {response.context_type && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Context Type:</Text>
                    <Text style={styles.infoValue}>{response.context_type}</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Timestamps */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Timeline</Text>
              <View style={styles.infoGrid}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Started:</Text>
                  <Text style={styles.infoValue}>{formatDateTime(response.started_at)}</Text>
                </View>
                {response.completed_at ? (
                  <>
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>Completed:</Text>
                      <Text style={styles.infoValue}>{formatDateTime(response.completed_at)}</Text>
                    </View>
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>Duration:</Text>
                      <Text style={styles.infoValue}>{response.duration_minutes} minutes</Text>
                    </View>
                    <View style={styles.infoRow}>
                      <Text style={styles.infoLabel}>Status:</Text>
                      <Text style={[styles.infoValue, styles.completedStatus]}>✓ Completed</Text>
                    </View>
                  </>
                ) : (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Status:</Text>
                    <Text style={[styles.infoValue, styles.abandonedStatus]}>⏱️ Abandoned</Text>
                  </View>
                )}
              </View>
            </View>

            {/* Survey Responses */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Survey Responses</Text>
              {response.responses && Object.keys(response.responses).length > 0 ? (
                <View style={styles.responsesContainer}>
                  {Object.entries(response.responses).map(([questionId, responseData]: [string, any], index) => (
                    <View key={questionId} style={styles.questionBlock}>
                      <Text style={styles.questionNumber}>Question {index + 1}</Text>
                      <Text style={styles.questionText}>{getQuestionText(questionId)}</Text>
                      <Text style={styles.responseText}>
                        {formatQuestionResponse(questionId, responseData)}
                      </Text>
                      {responseData?.followUp && (
                        <View style={styles.followUpContainer}>
                          <Text style={styles.followUpLabel}>Follow-up:</Text>
                          <Text style={styles.followUpText}>{responseData.followUp}</Text>
                        </View>
                      )}
                    </View>
                  ))}
                </View>
              ) : (
                <Text style={styles.noDataText}>No responses recorded</Text>
              )}
            </View>

            {/* Context & Metadata */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Context & Metadata</Text>
              <View style={styles.infoGrid}>
                {response.device_type && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Device:</Text>
                    <Text style={styles.infoValue}>{response.device_type}</Text>
                  </View>
                )}
                {response.context_id && (
                  <View style={styles.infoRow}>
                    <Text style={styles.infoLabel}>Context ID:</Text>
                    <Text style={styles.infoValueMono}>{response.context_id.slice(0, 24)}...</Text>
                  </View>
                )}
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Response ID:</Text>
                  <Text style={styles.infoValueMono}>{response.id}</Text>
                </View>
              </View>

              {/* User Snapshot */}
              {response.user_snapshot && Object.keys(response.user_snapshot).length > 0 && (
                <View style={styles.snapshotContainer}>
                  <Text style={styles.snapshotTitle}>User Snapshot (at response time):</Text>
                  {Object.entries(response.user_snapshot).map(([key, value]) => (
                    <View key={key} style={styles.snapshotRow}>
                      <Text style={styles.snapshotKey}>{key}:</Text>
                      <Text style={styles.snapshotValue}>{String(value)}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}
      </ScrollView>
    </StandardModal>
  )
}

// ================================================================
// STYLES
// ================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    padding: ds.spacing[6],
    alignItems: 'center',
  },
  loadingText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  content: {
    padding: ds.spacing[4],
    gap: ds.spacing[6],
  },

  // Sections
  section: {
    gap: ds.spacing[3],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.primary,
    paddingBottom: ds.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.border,
  },

  // Info Grid
  infoGrid: {
    gap: ds.spacing[3],
  },
  infoRow: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  infoLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.secondary,
    width: 140,
  },
  infoValue: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  infoValueMono: {
    flex: 1,
    fontSize: ds.typography.fontSize.xs.size,
    fontFamily: 'Courier',
    color: ds.colors.text.primary,
  },
  badgeContainer: {
    flex: 1,
    flexDirection: 'row',
    gap: ds.spacing[2],
  },
  adminBadge: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.surface,
    backgroundColor: ds.colors.warning,
    paddingHorizontal: ds.spacing[2],
    paddingVertical: 2,
    borderRadius: ds.borderRadius.sm,
  },
  testBadge: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.surface,
    backgroundColor: ds.colors.info,
    paddingHorizontal: ds.spacing[2],
    paddingVertical: 2,
    borderRadius: ds.borderRadius.sm,
  },
  completedStatus: {
    color: ds.colors.success,
    fontWeight: ds.typography.fontWeight.semibold as any,
  },
  abandonedStatus: {
    color: ds.colors.warning,
    fontWeight: ds.typography.fontWeight.semibold as any,
  },

  // Responses
  responsesContainer: {
    gap: ds.spacing[4],
  },
  questionBlock: {
    padding: ds.spacing[4],
    backgroundColor: ds.colors.background,
    borderRadius: ds.borderRadius.md,
    gap: ds.spacing[2],
  },
  questionNumber: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.primary.main,
    textTransform: 'uppercase',
  },
  questionText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.primary,
  },
  responseText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    paddingLeft: ds.spacing[3],
  },
  followUpContainer: {
    marginTop: ds.spacing[2],
    paddingLeft: ds.spacing[3],
    paddingTop: ds.spacing[2],
    borderLeftWidth: 2,
    borderLeftColor: ds.colors.border,
  },
  followUpLabel: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.tertiary,
    marginBottom: ds.spacing[1],
  },
  followUpText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
  },
  noDataText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    fontStyle: 'italic',
  },

  // Snapshot
  snapshotContainer: {
    marginTop: ds.spacing[3],
    padding: ds.spacing[3],
    backgroundColor: ds.colors.background,
    borderRadius: ds.borderRadius.md,
  },
  snapshotTitle: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
  },
  snapshotRow: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    paddingVertical: ds.spacing[1],
  },
  snapshotKey: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    width: 180,
  },
  snapshotValue: {
    flex: 1,
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
  },
})
