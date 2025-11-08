import React from 'react'
import { View, Text, StyleSheet } from 'react-native'

// Phase color mapping with gentle, soft colors
const colorMap: Record<string, { bg: string; text: string; border: string }> = {
  issue: {
    bg: '#F0F5F0',        // Soft mint green background
    text: '#315E3C',      // Deep forest green text
    border: '#A7C7A5'     // Medium sage green border
  },
  feelings: {
    bg: '#EFF5F9',        // Soft blue background
    text: '#264D73',      // Deep ocean blue text
    border: '#B2C8DF'     // Medium sky blue border
  },
  why: {
    bg: '#FDF6E3',        // Soft warm background
    text: '#725F2C',      // Deep warm brown text
    border: '#F2D388'     // Medium gold border
  },
  perspective: {
    bg: '#F0F7FB',        // Soft light blue background
    text: '#2B5366',      // Deep teal text
    border: '#C7E2F0'     // Medium light blue border
  },
  coparent: {
    bg: '#F0F7FB',        // Soft light blue background
    text: '#2B5366',      // Deep teal text
    border: '#C7E2F0'     // Medium light blue border
  },
  options: {
    bg: '#F2F7F2',        // Soft pale green background
    text: '#3C553E',      // Deep olive text
    border: '#BBD6B8'     // Medium sage border
  },
  child: {
    bg: '#FFF5F0',        // Soft peachy background
    text: '#7C4A3A',      // Deep warm brown text
    border: '#F4C4B0'     // Medium peach border
  },
  choose: {
    bg: '#EFFCEC',        // Soft light green background
    text: '#2E6033',      // Deep emerald text
    border: '#AEE1A3'     // Medium mint border
  },
  message: {
    bg: '#F5F4F8',        // Soft lavender background
    text: '#4D4660',      // Deep purple text
    border: '#D8D6E3'     // Medium lavender border
  }
}

interface PhaseMarkerProps {
  label: string
  emoji?: string
  phase?: string
  style?: any
}

export function PhaseMarker({ label, emoji, phase, style }: PhaseMarkerProps) {
  // Get colors for this phase
  const colors = phase ? colorMap[phase] : undefined

  return (
    <View style={[styles.container, style]}>
      <View
        style={[
          styles.headerBox,
          colors && {
            backgroundColor: colors.bg,
            borderColor: colors.border
          }
        ]}
      >
        {emoji && <Text style={styles.emoji}>{emoji}</Text>}
        <Text
          style={[
            styles.headerText,
            colors && { color: colors.text }
          ]}
        >
          {label}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginVertical: 16
  },
  headerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    alignSelf: 'flex-start'
  },
  emoji: {
    fontSize: 24,
    marginRight: 8
  },
  headerText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '700',
    letterSpacing: 0.5
  }
})
