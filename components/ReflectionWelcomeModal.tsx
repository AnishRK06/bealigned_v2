import React, { useState } from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import StandardModal from './StandardModal'
import ds from '../styles/design-system'

interface ReflectionWelcomeModalProps {
  visible: boolean
  onClose: () => void
  onDontShowAgain: () => void
}

export default function ReflectionWelcomeModal({
  visible,
  onClose,
  onDontShowAgain,
}: ReflectionWelcomeModalProps) {
  const [dontShowAgain, setDontShowAgain] = useState(false)

  const handleBegin = () => {
    if (dontShowAgain) {
      onDontShowAgain()
    }
    onClose()
  }

  return (
    <StandardModal
      visible={visible}
      onClose={onClose}
      title="Pause."
      buttons={[
        {
          text: 'Begin',
          onPress: handleBegin,
          variant: 'primary',
        },
      ]}
      maxWidth={420}
    >
      <View style={styles.content}>
        <Text style={styles.highlight}>BeAligned™ isn't a chat.</Text>
        <Text style={styles.bodyText}>
          It's a step-by-step process designed to bring clarity.
        </Text>
        <Text style={styles.bodyText}>
          We'll move through this one step at a time.
        </Text>
        <Text style={styles.instruction}>
          Start by naming the issue you want to work through.
        </Text>
      </View>

      {/* Don't show again checkbox */}
      <Pressable
        style={styles.checkboxContainer}
        onPress={() => setDontShowAgain(!dontShowAgain)}
      >
        <View style={[styles.checkbox, dontShowAgain && styles.checkedCheckbox]}>
          {dontShowAgain && <Text style={styles.checkmark}>✓</Text>}
        </View>
        <Text style={styles.checkboxLabel}>Don't show this again</Text>
      </Pressable>
    </StandardModal>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: 8,
  },
  highlight: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.primary.main,
    textAlign: 'center',
    marginBottom: 16,
  },
  bodyText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: 24,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  instruction: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: 24,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginTop: 16,
    fontWeight: ds.typography.fontWeight.medium as any,
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: ds.colors.neutral[300],
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  checkedCheckbox: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600' as const,
  },
  checkboxLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
})
