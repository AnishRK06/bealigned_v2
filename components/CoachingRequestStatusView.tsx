/**
 * Coaching Request Status View
 *
 * Displays the status of a user's Free First Win coaching session request
 * Shows different UI based on request status: pending, contacted, scheduled, completed
 */

import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import StandardModal from './StandardModal'
import ds from '../styles/design-system'

interface CoachingRequest {
  id: string
  status: string
  created_at: string
  contact_method: string
  contact_email?: string
  contact_phone?: string
  children_ages: string[]
  primary_focus: string
  coparenting_arrangement?: string
  coach_notes?: string
  scheduled_at?: string
  completed_at?: string
}

interface CoachingRequestStatusViewProps {
  visible: boolean
  onClose: () => void
  request: CoachingRequest
  onRequestAnother?: () => void
}

export default function CoachingRequestStatusView({
  visible,
  onClose,
  request,
  onRequestAnother,
}: CoachingRequestStatusViewProps) {
  const router = useRouter()

  // Format date for display
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    })
  }

  // Get status-specific content
  const getStatusContent = () => {
    switch (request.status) {
      case 'pending':
        return {
          icon: 'time-outline' as const,
          iconColor: ds.colors.warning.main,
          title: 'Request Pending',
          message: `Submitted ${formatDate(request.created_at)}. A BeH2O® certified coach will contact you within 24 hours.`,
        }
      case 'contacted':
        return {
          icon: 'chatbubble-outline' as const,
          iconColor: ds.colors.primary.main,
          title: 'Coach Has Responded',
          message: request.coach_notes || 'Your coach has reached out. Check your messages for next steps.',
        }
      case 'scheduled':
        return {
          icon: 'calendar-outline' as const,
          iconColor: ds.colors.success.main,
          title: 'Session Scheduled',
          message: request.scheduled_at
            ? `Your session is scheduled for ${formatDateTime(request.scheduled_at)}`
            : 'Your session has been scheduled. Check your messages for details.',
        }
      case 'completed':
        return {
          icon: 'checkmark-circle-outline' as const,
          iconColor: ds.colors.success.main,
          title: 'Session Completed',
          message: request.completed_at
            ? `Completed ${formatDate(request.completed_at)}. Thank you for participating!`
            : 'Your session has been completed. Thank you for participating!',
        }
      default:
        return {
          icon: 'information-circle-outline' as const,
          iconColor: ds.colors.text.secondary,
          title: 'Request Status',
          message: 'Your coaching request is being processed.',
        }
    }
  }

  const statusContent = getStatusContent()

  // Get buttons based on status
  const getButtons = () => {
    if (request.status === 'completed') {
      return [
        {
          text: 'Request Another Session',
          onPress: () => {
            onClose()
            if (onRequestAnother) {
              onRequestAnother()
            }
          },
          variant: 'primary' as const,
        },
      ]
    }

    // For all other statuses, no action buttons needed (they'll get contacted)
    return []
  }

  return (
    <StandardModal
      visible={visible}
      onClose={onClose}
      title={statusContent.title}
      subtitle="Free First Win Session"
      headerIcon={statusContent.icon}
      buttons={getButtons()}
    >
      {/* Status Icon and Message */}
      <View style={styles.statusSection}>
        <View style={[styles.statusIconCircle, { backgroundColor: `${statusContent.iconColor}20` }]}>
          <Ionicons name={statusContent.icon} size={40} color={statusContent.iconColor} />
        </View>
        <Text style={styles.statusMessage}>{statusContent.message}</Text>
      </View>

      {/* Coach Notes (if contacted) */}
      {request.status === 'contacted' && request.coach_notes && (
        <View style={styles.notesSection}>
          <Text style={styles.sectionLabel}>Coach's Message:</Text>
          <View style={styles.notesBox}>
            <Text style={styles.notesText}>{request.coach_notes}</Text>
          </View>
        </View>
      )}

      {/* Request Details */}
      <View style={styles.detailsSection}>
        <Text style={styles.sectionLabel}>Your Request Details:</Text>

        <View style={styles.detailRow}>
          <Ionicons name="mail-outline" size={16} color={ds.colors.text.secondary} />
          <Text style={styles.detailLabel}>Contact Method:</Text>
          <Text style={styles.detailValue}>
            {request.contact_method === 'email' ? 'Email' : request.contact_method === 'text' ? 'Text Message' : 'Phone Call'}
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
          <Ionicons name="people-outline" size={16} color={ds.colors.text.secondary} />
          <Text style={styles.detailLabel}>Children's Ages:</Text>
          <Text style={styles.detailValue}>{request.children_ages.join(', ')}</Text>
        </View>

        {request.primary_focus && (
          <View style={styles.detailRow}>
            <Ionicons name="star-outline" size={16} color={ds.colors.text.secondary} />
            <Text style={styles.detailLabel}>Primary Focus:</Text>
            <Text style={styles.detailValue}>{request.primary_focus}</Text>
          </View>
        )}
      </View>

      {/* Help Text */}
      {request.status !== 'completed' && (
        <View style={styles.helpSection}>
          <Text style={styles.helpText}>
            Questions? Email us at support@bealigned.com
          </Text>
        </View>
      )}
    </StandardModal>
  )
}

const styles = StyleSheet.create({
  statusSection: {
    alignItems: 'center',
    marginBottom: ds.spacing[6],
  },
  statusIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[4],
  },
  statusMessage: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.primary,
    textAlign: 'center',
  },
  notesSection: {
    marginBottom: ds.spacing[6],
  },
  sectionLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  notesBox: {
    backgroundColor: ds.colors.primary.lightest,
    borderLeftWidth: 3,
    borderLeftColor: ds.colors.primary.main,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.md,
  },
  notesText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    color: ds.colors.text.primary,
  },
  detailsSection: {
    marginBottom: ds.spacing[6],
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: ds.spacing[3],
    gap: ds.spacing[2],
  },
  detailLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    minWidth: 120,
  },
  detailValue: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  helpSection: {
    paddingTop: ds.spacing[4],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  helpText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    textAlign: 'center',
  },
})
