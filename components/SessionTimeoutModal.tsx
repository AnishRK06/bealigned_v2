import React, { useEffect, useState } from 'react'
import { View, Text, Modal, TouchableOpacity, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import ds from '../styles/design-system'

interface SessionTimeoutModalProps {
  visible: boolean
  remainingSeconds: number
  onExtendSession: () => void
  onLogout: () => void
}

export default function SessionTimeoutModal({
  visible,
  remainingSeconds,
  onExtendSession,
  onLogout
}: SessionTimeoutModalProps) {
  const [countdown, setCountdown] = useState(remainingSeconds)

  useEffect(() => {
    setCountdown(remainingSeconds)
  }, [remainingSeconds])

  useEffect(() => {
    if (!visible || countdown <= 0) return

    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [visible, countdown])

  useEffect(() => {
    if (countdown === 0 && visible) {
      onLogout()
    }
  }, [countdown, visible, onLogout])

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Warning Icon */}
          <View style={styles.iconContainer}>
            <Ionicons name="time-outline" size={64} color={ds.colors.warning.main} />
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={styles.title}>Session Timeout Warning</Text>

            <Text style={styles.message}>
              Your session is about to expire due to inactivity.
            </Text>

            <View style={styles.countdownContainer}>
              <Text style={styles.countdownLabel}>Logging out in:</Text>
              <Text style={styles.countdownTime}>{countdown}s</Text>
            </View>

            <Text style={styles.subMessage}>
              Click "Stay Logged In" to continue your session.
            </Text>
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.extendButton}
              onPress={onExtendSession}
            >
              <Text style={styles.extendButtonText}>Stay Logged In</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.logoutButton}
              onPress={onLogout}
            >
              <Text style={styles.logoutButtonText}>Logout Now</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[4],
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius['2xl'],
    width: '100%',
    maxWidth: 500,
    padding: ds.spacing[8],
    alignItems: 'center',
    ...ds.shadows.xl,
  },
  iconContainer: {
    marginBottom: ds.spacing[6],
  },
  content: {
    alignItems: 'center',
    marginBottom: ds.spacing[8],
  },
  title: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    marginBottom: ds.spacing[4],
    textAlign: 'center',
  },
  message: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: 28,
    marginBottom: ds.spacing[6],
    textAlign: 'center',
  },
  countdownContainer: {
    backgroundColor: ds.colors.warning.light,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[6],
    marginBottom: ds.spacing[4],
    minWidth: 200,
    alignItems: 'center',
  },
  countdownLabel: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[2],
  },
  countdownTime: {
    fontSize: 48,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.warning.main,
    fontFamily: ds.typography.fontFamily.heading,
  },
  subMessage: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: ds.spacing[3],
  },
  extendButton: {
    backgroundColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.full,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    alignItems: 'center',
    justifyContent: 'center',
  },
  extendButtonText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: '#FFFFFF',
    fontFamily: ds.typography.fontFamily.base,
  },
  logoutButton: {
    backgroundColor: 'transparent',
    borderRadius: ds.borderRadius.full,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
  },
  logoutButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
})
