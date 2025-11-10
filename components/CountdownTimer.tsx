import React, { useState, useEffect } from 'react'
import { Text, StyleSheet } from 'react-native'
import ds from '../styles/design-system'

interface CountdownTimerProps {
  dueAt: string // ISO timestamp
  style?: any
}

export function CountdownTimer({ dueAt, style }: CountdownTimerProps) {
  const [timeRemaining, setTimeRemaining] = useState('')

  useEffect(() => {
    const calculateTime = () => {
      const now = new Date()
      const due = new Date(dueAt)
      const diff = due.getTime() - now.getTime()

      if (diff <= 0) {
        setTimeRemaining('Due now')
        return
      }

      const hours = Math.floor(diff / (1000 * 60 * 60))
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

      if (hours > 24) {
        const days = Math.floor(hours / 24)
        const remainingHours = hours % 24
        setTimeRemaining(`${days}d ${remainingHours}h remaining`)
      } else {
        setTimeRemaining(`${hours}h ${minutes}m remaining`)
      }
    }

    // Calculate immediately
    calculateTime()

    // Update every minute
    const interval = setInterval(calculateTime, 60000)

    return () => clearInterval(interval)
  }, [dueAt])

  return <Text style={[styles.timer, style]}>{timeRemaining}</Text>
}

const styles = StyleSheet.create({
  timer: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
  },
})
