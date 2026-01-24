import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import StandardModal from './StandardModal'
import ds from '../styles/design-system'

interface StuckReflectionModalProps {
  visible: boolean
  onClose: () => void
  onStartNew: () => void
}

export default function StuckReflectionModal({
  visible,
  onClose,
  onStartNew,
}: StuckReflectionModalProps) {
  return (
    <StandardModal
      visible={visible}
      onClose={onClose}
      title="Let's Refocus"
      headerIcon="leaf-outline"
      buttons={[
        {
          text: 'Continue Anyway',
          onPress: onClose,
          variant: 'secondary',
        },
        {
          text: 'Start New Reflection',
          onPress: onStartNew,
          variant: 'primary',
        },
      ]}
      maxWidth={420}
    >
      <View style={styles.content}>
        <Text style={styles.bodyText}>
          There's a lot here, and that makes sense.
        </Text>
        <Text style={styles.bodyText}>
          BeAligned works best when we take one issue at a time.
        </Text>
        <Text style={styles.highlight}>
          Starting a new reflection will help us do that.
        </Text>
      </View>
    </StandardModal>
  )
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: 8,
  },
  bodyText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: 24,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: 12,
  },
  highlight: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: 24,
    color: ds.colors.primary.main,
    textAlign: 'center',
    marginTop: 8,
    fontWeight: ds.typography.fontWeight.medium as any,
  },
})
