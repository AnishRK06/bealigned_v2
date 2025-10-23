import React, { useState } from 'react'
import { View, Text, StyleSheet, ActivityIndicator, Alert, Platform } from 'react-native'
import { supabase } from '../lib/supabase'
import ds from '../styles/design-system'

interface PhaseResetDropdownProps {
  sessionId: string | null
  currentPhase: number
  onResetComplete?: () => void
}

const PHASES = [
  { number: 1, label: 'Phase 1: Name What\'s Happening' },
  { number: 2, label: 'Phase 2: Name Your Feelings' },
  { number: 3, label: 'Phase 3: Name Your Why' },
  { number: 4, label: 'Phase 4: Co-Parent Perspective' },
  { number: 5, label: 'Phase 5: Child\'s Perspective' },
  { number: 6, label: 'Phase 6: Explore Options' },
  { number: 7, label: 'Phase 7: Choose + Communicate' },
]

export function PhaseResetDropdown({ sessionId, currentPhase, onResetComplete }: PhaseResetDropdownProps) {
  const [isResetting, setIsResetting] = useState(false)

  const handleReset = async (targetPhase: number) => {

    if (!sessionId) {
      if (Platform.OS === 'web') {
        window.alert('No Session - Please start or select a session first.')
      } else {
        Alert.alert('No Session', 'Please start or select a session first.')
      }
      return
    }

    if (targetPhase > currentPhase) {
      if (Platform.OS === 'web') {
        window.alert('Invalid Reset - Cannot reset to a future phase.')
      } else {
        Alert.alert('Invalid Reset', 'Cannot reset to a future phase.')
      }
      return
    }


    // Use native browser confirm for web
    if (Platform.OS === 'web') {
      const message = targetPhase === currentPhase
        ? `Reset Phase ${targetPhase}?\n\nThis will clear all work done in Phase ${targetPhase} and restart it from the beginning. This cannot be undone.`
        : `Reset to Phase ${targetPhase}?\n\nThis will delete all conversation data from Phase ${targetPhase + 1} onwards. This cannot be undone.`

      const confirmed = window.confirm(message)

      if (!confirmed) {
        return
      }

      setIsResetting(true)

      try {
        const response = await supabase.functions.invoke('reset-phase', {
          body: {
            sessionId,
            targetPhase
          }
        })


        if (response.error) {
          window.alert('Reset Failed: ' + JSON.stringify(response.error))
          setIsResetting(false)
          return
        }

        // Check if the response data contains an error
        if (response.data?.error) {
          window.alert('Reset Failed: ' + response.data.error)
          setIsResetting(false)
          return
        }

        const data = response.data

        window.alert(
          `Reset Complete\n\nSession reset to Phase ${targetPhase}. ${data?.messagesDeleted || 0} messages deleted.`
        )

        // Refresh the session data without reloading the page
        if (onResetComplete) {
          onResetComplete()
        }

        setIsResetting(false)
      } catch (error) {
        window.alert('Reset Failed: Could not reset phase. Please try again.')
        setIsResetting(false)
      }
    } else {
      // Mobile - use Alert.alert
      const title = targetPhase === currentPhase
        ? `Reset Phase ${targetPhase}?`
        : `Reset to Phase ${targetPhase}?`

      const message = targetPhase === currentPhase
        ? `This will clear all work done in Phase ${targetPhase} and restart it from the beginning. This cannot be undone.`
        : `This will delete all conversation data from Phase ${targetPhase + 1} onwards. This cannot be undone.`

      Alert.alert(
        title,
        message,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Reset',
            style: 'destructive',
            onPress: async () => {
              setIsResetting(true)

              try {
                const { data, error } = await supabase.functions.invoke('reset-phase', {
                  body: {
                    sessionId,
                    targetPhase
                  }
                })

                if (error) {
                  Alert.alert('Reset Failed', error.message || 'Could not reset phase')
                  return
                }

                Alert.alert(
                  'Reset Complete',
                  `Session reset to Phase ${targetPhase}. ${data?.messagesDeleted || 0} messages deleted.`,
                  [
                    {
                      text: 'OK',
                      onPress: () => {
                        if (onResetComplete) {
                          onResetComplete()
                        }
                      }
                    }
                  ]
                )
              } catch (error) {
                Alert.alert('Reset Failed', 'Could not reset phase. Please try again.')
              } finally {
                setIsResetting(false)
              }
            }
          }
        ]
      )
    }
  }

  if (!sessionId) {
    return null
  }

  const availablePhases = PHASES.filter(phase => phase.number <= currentPhase)

  if (availablePhases.length === 0) {
    return null
  }

  if (Platform.OS === 'web') {
    // Use native HTML select for web
    return (
      <View style={styles.container}>
        {isResetting ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color={ds.colors.primary.main} />
            <Text style={styles.loadingText}>Resetting...</Text>
          </View>
        ) : (
          <select
            onChange={(e) => {
              const value = e.target.value
              if (value) {
                const phaseNumber = parseInt(value)
                handleReset(phaseNumber)
                // Reset select to placeholder
                e.target.value = ''
              }
            }}
            style={{
              paddingLeft: ds.spacing[3],
              paddingRight: ds.spacing[3],
              paddingTop: ds.spacing[2],
              paddingBottom: ds.spacing[2],
              borderRadius: ds.borderRadius.md,
              backgroundColor: ds.colors.background.primary,
              borderWidth: 1,
              borderColor: ds.colors.neutral[300],
              borderStyle: 'solid',
              fontSize: ds.typography.fontSize.sm.size,
              color: ds.colors.text.primary,
              fontWeight: ds.typography.fontWeight.medium,
              fontFamily: ds.typography.fontFamily.base,
              cursor: 'pointer',
              minWidth: 120,
            }}
          >
            <option value="">Reset To:</option>
            {availablePhases.map((phase) => (
              <option key={phase.number} value={phase.number}>
                {phase.label}
              </option>
            ))}
          </select>
        )}
      </View>
    )
  }

  // For mobile, we'd need a different approach, but for now return null
  return null
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.background.primary,
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    minWidth: 120,
  },
  loadingText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
})
