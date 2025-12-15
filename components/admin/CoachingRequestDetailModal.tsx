/**
 * Coaching Request Detail Modal
 *
 * Admin view for managing Free First Win coaching session requests
 * Allows coach assignment, status updates, and note-taking
 */

import React, { useState, useEffect } from 'react'
import { View, Text, StyleSheet, TextInput, ActivityIndicator, ScrollView, Alert } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import StandardModal from '../StandardModal'
import CoachSelector from './CoachSelector'
import ds from '../../styles/design-system'

interface CoachingRequest {
  id: string
  user_id: string
  first_name: string
  contact_method: string
  contact_email?: string
  contact_phone?: string
  time_zone: string
  coparenting_situation?: string
  coparenting_arrangement?: string
  children_ages: string[]
  primary_focus: string
  status: string
  coach_notes?: string
  admin_notes?: string
  assigned_coach_id?: string
  assigned_at?: string
  assigned_by?: string
  scheduled_at?: string
  completed_at?: string
  created_at: string
  updated_at: string
}

interface CoachProfile {
  first_name: string
  last_name: string
  email: string
}

interface CoachingRequestDetailModalProps {
  visible: boolean
  onClose: () => void
  requestId: string
  onUpdate?: () => void
}

export default function CoachingRequestDetailModal({
  visible,
  onClose,
  requestId,
  onUpdate,
}: CoachingRequestDetailModalProps) {
  const [request, setRequest] = useState<CoachingRequest | null>(null)
  const [coachProfile, setCoachProfile] = useState<CoachProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Form state
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null)
  const [selectedStatus, setSelectedStatus] = useState('')
  const [adminNotes, setAdminNotes] = useState('')
  const [showStatusDropdown, setShowStatusDropdown] = useState(false)

  useEffect(() => {
    if (visible && requestId) {
      fetchRequestDetails()
    }
  }, [visible, requestId])

  const fetchRequestDetails = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('coaching_session_requests')
        .select('*')
        .eq('id', requestId)
        .single()

      if (error) throw error

      setRequest(data)
      setSelectedCoachId(data.assigned_coach_id || null)
      setSelectedStatus(data.status)
      setAdminNotes(data.admin_notes || '')

      // Fetch coach profile if assigned
      if (data.assigned_coach_id) {
        const { data: coachData } = await supabase
          .from('profiles')
          .select('first_name, last_name, email')
          .eq('id', data.assigned_coach_id)
          .single()

        if (coachData) {
          setCoachProfile(coachData)
        }
      }
    } catch (error) {
      console.error('Error fetching request details:', error)
      Alert.alert('Error', 'Failed to load request details')
    } finally {
      setLoading(false)
    }
  }

  const handleAssignCoach = async () => {
    if (!selectedCoachId || !request) return

    try {
      setSaving(true)
      const { data: { user } } = await supabase.auth.getUser()

      // 1. Update the coaching request
      const { error: updateError } = await supabase
        .from('coaching_session_requests')
        .update({
          assigned_coach_id: selectedCoachId,
          assigned_at: new Date().toISOString(),
          assigned_by: user?.id,
          status: selectedStatus === 'pending' ? 'contacted' : selectedStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)

      if (updateError) throw updateError

      // 2. Create message thread between coach and requester
      const { data: threadData, error: threadError } = await supabase
        .from('message_threads')
        .insert({
          thread_type: 'direct',
          subject: `Free First Win Coaching Session`,
          reference_type: 'coaching_session_request',
          reference_id: requestId,
        })
        .select()
        .single()

      if (threadError) throw threadError

      // 3. Add participants to thread
      if (threadData) {
        const { error: participantError } = await supabase
          .from('message_thread_participants')
          .insert([
            {
              thread_id: threadData.id,
              user_id: request.user_id,
              role: 'member',
            },
            {
              thread_id: threadData.id,
              user_id: selectedCoachId,
              role: 'member',
            },
          ])

        if (participantError) throw participantError

        // 4. Send initial system message in thread
        const { error: messageError } = await supabase
          .from('messages')
          .insert({
            thread_id: threadData.id,
            sender_id: user?.id,
            message_type: 'system',
            content: `You've been connected with your BeH2O® certified coach for your Free First Win session. Your coach will reach out to schedule your personalized 15-minute session.`,
          })

        if (messageError) console.error('Error creating system message:', messageError)
      }

      // 5. Create notification for coach
      const { error: notificationError } = await supabase
        .from('notifications')
        .insert({
          user_id: selectedCoachId,
          notification_type: 'system',
          title: 'New Coaching Request Assigned',
          message: `You've been assigned a Free First Win coaching session with ${request.first_name}. Please review the request details and reach out to schedule the session.`,
          action_url: '/messages',
          reference_type: 'coaching_session_request',
          reference_id: requestId,
        })

      if (notificationError) console.error('Error creating notification:', notificationError)

      // 6. Send email notification via edge function
      try {
        const { data: { session } } = await supabase.auth.getSession()
        const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_PROD_URL || process.env.EXPO_PUBLIC_SUPABASE_LOCAL_URL

        await fetch(`${supabaseUrl}/functions/v1/send-coach-assignment-email`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({
            coachId: selectedCoachId,
            requestId: requestId,
            requesterName: request.first_name,
            primaryFocus: request.primary_focus,
          }),
        })
      } catch (emailError) {
        console.error('Error sending coach assignment email:', emailError)
        // Don't fail the assignment if email fails
      }

      Alert.alert('Success', 'Coach assigned successfully! A message thread has been created and the coach has been notified.')
      if (onUpdate) onUpdate()
      fetchRequestDetails()
    } catch (error) {
      console.error('Error assigning coach:', error)
      Alert.alert('Error', 'Failed to assign coach. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveNotes = async () => {
    try {
      setSaving(true)
      const { error } = await supabase
        .from('coaching_session_requests')
        .update({
          admin_notes: adminNotes,
          updated_at: new Date().toISOString(),
        })
        .eq('id', requestId)

      if (error) throw error

      Alert.alert('Success', 'Notes saved successfully')
      if (onUpdate) onUpdate()
    } catch (error) {
      console.error('Error saving notes:', error)
      Alert.alert('Error', 'Failed to save notes')
    } finally {
      setSaving(false)
    }
  }

  const handleUpdateStatus = async () => {
    if (!request || selectedStatus === request.status) return

    try {
      setSaving(true)
      const updates: any = {
        status: selectedStatus,
        updated_at: new Date().toISOString(),
      }

      if (selectedStatus === 'completed') {
        updates.completed_at = new Date().toISOString()
      }

      const { error } = await supabase
        .from('coaching_session_requests')
        .update(updates)
        .eq('id', requestId)

      if (error) throw error

      Alert.alert('Success', 'Status updated successfully')
      if (onUpdate) onUpdate()
      fetchRequestDetails()
    } catch (error) {
      console.error('Error updating status:', error)
      Alert.alert('Error', 'Failed to update status')
    } finally {
      setSaving(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return ds.colors.warning.main
      case 'contacted': return ds.colors.primary.main
      case 'scheduled': return ds.colors.success.light
      case 'completed': return ds.colors.success.main
      case 'cancelled': return ds.colors.error.main
      default: return ds.colors.text.secondary
    }
  }

  const statusOptions = [
    { value: 'pending', label: 'Pending' },
    { value: 'contacted', label: 'Contacted' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ]

  const buttons = [
    {
      text: 'Save Notes',
      onPress: handleSaveNotes,
      variant: 'secondary' as const,
      disabled: saving || !adminNotes || adminNotes === (request?.admin_notes || ''),
      loading: saving,
    },
    {
      text: 'Close',
      onPress: onClose,
      variant: 'secondary' as const,
    },
  ]

  if (loading) {
    return (
      <StandardModal
        visible={visible}
        onClose={onClose}
        title="Loading..."
        headerIcon="hourglass-outline"
      >
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={ds.colors.primary.main} />
        </View>
      </StandardModal>
    )
  }

  if (!request) {
    return (
      <StandardModal
        visible={visible}
        onClose={onClose}
        title="Error"
        headerIcon="alert-circle-outline"
      >
        <Text style={styles.errorText}>Request not found</Text>
      </StandardModal>
    )
  }

  return (
    <StandardModal
      visible={visible}
      onClose={onClose}
      title={`Request from ${request.first_name}`}
      subtitle={`Submitted ${formatDate(request.created_at)}`}
      headerIcon="document-text-outline"
      buttons={buttons}
      maxWidth={700}
    >
      <View style={styles.content}>
        {/* Status Badge */}
        <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(request.status)}20` }]}>
          <View style={[styles.statusDot, { backgroundColor: getStatusColor(request.status) }]} />
          <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>
            {request.status.toUpperCase()}
          </Text>
        </View>

        {/* Contact Details Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Information</Text>
          <View style={styles.detailRow}>
            <Ionicons name="person-outline" size={16} color={ds.colors.text.secondary} />
            <Text style={styles.detailLabel}>Name:</Text>
            <Text style={styles.detailValue}>{request.first_name}</Text>
          </View>
          <View style={styles.detailRow}>
            <Ionicons name="mail-outline" size={16} color={ds.colors.text.secondary} />
            <Text style={styles.detailLabel}>Method:</Text>
            <Text style={styles.detailValue}>
              {request.contact_method === 'email' ? 'Email' : request.contact_method === 'text' ? 'Text' : 'Phone'}
            </Text>
          </View>
          {request.contact_email && (
            <View style={styles.detailRow}>
              <Ionicons name="at-outline" size={16} color={ds.colors.text.secondary} />
              <Text style={styles.detailLabel}>Email:</Text>
              <Text style={styles.detailValue}>{request.contact_email}</Text>
            </View>
          )}
          {request.contact_phone && (
            <View style={styles.detailRow}>
              <Ionicons name="call-outline" size={16} color={ds.colors.text.secondary} />
              <Text style={styles.detailLabel}>Phone:</Text>
              <Text style={styles.detailValue}>{request.contact_phone}</Text>
            </View>
          )}
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={16} color={ds.colors.text.secondary} />
            <Text style={styles.detailLabel}>Timezone:</Text>
            <Text style={styles.detailValue}>{request.time_zone}</Text>
          </View>
        </View>

        {/* Situation Details */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Coparenting Situation</Text>
          {request.coparenting_arrangement && (
            <View style={styles.detailRow}>
              <Ionicons name="home-outline" size={16} color={ds.colors.text.secondary} />
              <Text style={styles.detailLabel}>Arrangement:</Text>
              <Text style={styles.detailValue}>{request.coparenting_arrangement.replace('_', ' ')}</Text>
            </View>
          )}
          <View style={styles.detailRow}>
            <Ionicons name="people-outline" size={16} color={ds.colors.text.secondary} />
            <Text style={styles.detailLabel}>Children:</Text>
            <Text style={styles.detailValue}>{request.children_ages.join(', ')}</Text>
          </View>
        </View>

        {/* Primary Focus */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Primary Focus</Text>
          <View style={styles.focusBox}>
            <Text style={styles.focusText}>{request.primary_focus}</Text>
          </View>
        </View>

        {/* Coach Assignment */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Coach Assignment</Text>
          {request.assigned_coach_id && coachProfile ? (
            <View style={styles.assignmentInfo}>
              <Ionicons name="checkmark-circle" size={20} color={ds.colors.success.main} />
              <View style={styles.assignmentText}>
                <Text style={styles.assignedCoachName}>
                  {coachProfile.first_name} {coachProfile.last_name}
                </Text>
                <Text style={styles.assignedCoachEmail}>{coachProfile.email}</Text>
                <Text style={styles.assignedDate}>Assigned {formatDate(request.assigned_at!)}</Text>
              </View>
            </View>
          ) : (
            <Text style={styles.unassignedText}>Not yet assigned</Text>
          )}

          <CoachSelector
            selectedCoachId={selectedCoachId}
            onSelectCoach={setSelectedCoachId}
            disabled={saving}
          />

          {selectedCoachId && selectedCoachId !== request.assigned_coach_id && (
            <View style={styles.assignButtonContainer}>
              <Text style={styles.assignButtonText} onPress={handleAssignCoach}>
                {request.assigned_coach_id ? 'Reassign Coach' : 'Assign Coach'}
              </Text>
              {saving && <ActivityIndicator size="small" color={ds.colors.primary.main} />}
            </View>
          )}
        </View>

        {/* Status Management */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Status Management</Text>
          <View style={styles.statusSelector}>
            {statusOptions.map(option => (
              <View
                key={option.value}
                style={[
                  styles.statusOption,
                  selectedStatus === option.value && styles.statusOptionSelected,
                ]}
                onTouchEnd={() => setSelectedStatus(option.value)}
              >
                <Text style={[
                  styles.statusOptionText,
                  selectedStatus === option.value && styles.statusOptionTextSelected,
                ]}>
                  {option.label}
                </Text>
              </View>
            ))}
          </View>

          {selectedStatus !== request.status && (
            <View style={styles.updateButtonContainer}>
              <Text style={styles.updateButtonText} onPress={handleUpdateStatus}>
                Update Status to {selectedStatus}
              </Text>
              {saving && <ActivityIndicator size="small" color={ds.colors.primary.main} />}
            </View>
          )}
        </View>

        {/* Admin Notes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Admin Notes</Text>
          <TextInput
            style={styles.notesInput}
            value={adminNotes}
            onChangeText={setAdminNotes}
            placeholder="Add internal notes about this request..."
            placeholderTextColor={ds.colors.text.tertiary}
            multiline
            numberOfLines={4}
            editable={!saving}
          />
        </View>

        {/* Timeline */}
        {(request.assigned_at || request.scheduled_at || request.completed_at) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Timeline</Text>
            <View style={styles.timeline}>
              <View style={styles.timelineItem}>
                <View style={styles.timelineDot} />
                <View style={styles.timelineContent}>
                  <Text style={styles.timelineLabel}>Created</Text>
                  <Text style={styles.timelineDate}>{formatDate(request.created_at)}</Text>
                </View>
              </View>
              {request.assigned_at && (
                <View style={styles.timelineItem}>
                  <View style={[styles.timelineDot, styles.timelineDotActive]} />
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineLabel}>Coach Assigned</Text>
                    <Text style={styles.timelineDate}>{formatDate(request.assigned_at)}</Text>
                  </View>
                </View>
              )}
              {request.scheduled_at && (
                <View style={styles.timelineItem}>
                  <View style={[styles.timelineDot, styles.timelineDotActive]} />
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineLabel}>Session Scheduled</Text>
                    <Text style={styles.timelineDate}>{formatDate(request.scheduled_at)}</Text>
                  </View>
                </View>
              )}
              {request.completed_at && (
                <View style={styles.timelineItem}>
                  <View style={[styles.timelineDot, styles.timelineDotComplete]} />
                  <View style={styles.timelineContent}>
                    <Text style={styles.timelineLabel}>Completed</Text>
                    <Text style={styles.timelineDate}>{formatDate(request.completed_at)}</Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        )}
      </View>
    </StandardModal>
  )
}

const styles = StyleSheet.create({
  content: {
    gap: ds.spacing[5],
  },
  loadingContainer: {
    padding: ds.spacing[8],
    alignItems: 'center',
  },
  errorText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.error.main,
    textAlign: 'center',
    padding: ds.spacing[4],
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.full,
    gap: ds.spacing[2],
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  section: {
    gap: ds.spacing[3],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[1],
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  detailLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    minWidth: 80,
  },
  detailValue: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  focusBox: {
    backgroundColor: ds.colors.background.secondary,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    borderLeftWidth: 3,
    borderLeftColor: ds.colors.primary.main,
  },
  focusText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.primary,
  },
  assignmentInfo: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    padding: ds.spacing[3],
    backgroundColor: ds.colors.success.lightest,
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[3],
  },
  assignmentText: {
    flex: 1,
  },
  assignedCoachName: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
  },
  assignedCoachEmail: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  assignedDate: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    marginTop: 4,
  },
  unassignedText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    fontStyle: 'italic',
    marginBottom: ds.spacing[2],
  },
  assignButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginTop: ds.spacing[3],
  },
  assignButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    textDecorationLine: 'underline',
  },
  statusSelector: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  statusOption: {
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.full,
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    backgroundColor: ds.colors.background.primary,
  },
  statusOptionSelected: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  statusOptionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  statusOptionTextSelected: {
    color: '#FFFFFF',
    fontWeight: ds.typography.fontWeight.semibold,
  },
  updateButtonContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginTop: ds.spacing[2],
  },
  updateButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    textDecorationLine: 'underline',
  },
  notesInput: {
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    padding: ds.spacing[3],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  timeline: {
    gap: ds.spacing[4],
  },
  timelineItem: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  timelineDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: ds.colors.neutral[300],
    marginTop: 4,
  },
  timelineDotActive: {
    backgroundColor: ds.colors.primary.main,
  },
  timelineDotComplete: {
    backgroundColor: ds.colors.success.main,
  },
  timelineContent: {
    flex: 1,
  },
  timelineLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    marginBottom: 2,
  },
  timelineDate: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
  },
})
