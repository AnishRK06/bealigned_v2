import { useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { useRouter } from 'expo-router'
import { Platform } from 'react-native'

// Configuration
const INACTIVITY_TIMEOUT = 30 * 60 * 1000 // 30 minutes in milliseconds
const WARNING_TIME = 60 // 60 seconds warning countdown

export function useSessionTimeout() {
  const router = useRouter()
  const [showWarning, setShowWarning] = useState(false)
  const [remainingSeconds, setRemainingSeconds] = useState(WARNING_TIME)
  const [isActive, setIsActive] = useState(false)

  const inactivityTimerRef = useRef<NodeJS.Timeout | null>(null)
  const warningTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Reset the inactivity timer
  const resetInactivityTimer = useCallback(() => {
    // Clear existing timers
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current)
    }
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current)
    }

    // Hide warning if it was showing
    setShowWarning(false)
    setRemainingSeconds(WARNING_TIME)

    // Start new inactivity timer
    inactivityTimerRef.current = setTimeout(() => {
      // Show warning modal
      setShowWarning(true)
      setRemainingSeconds(WARNING_TIME)

      // Start warning countdown
      warningTimerRef.current = setTimeout(() => {
        handleLogout()
      }, WARNING_TIME * 1000)
    }, INACTIVITY_TIMEOUT)
  }, [])

  // Handle logout
  const handleLogout = useCallback(async () => {
    try {
      // Clear all timers
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current)
      }
      if (warningTimerRef.current) {
        clearTimeout(warningTimerRef.current)
      }

      // Sign out from Supabase
      await supabase.auth.signOut()

      // Deactivate session tracking
      setIsActive(false)
      setShowWarning(false)

      // Navigate to login
      router.replace('/login')
    } catch (error) {
      console.error('Error during logout:', error)
    }
  }, [router])

  // Extend session (user clicked "Stay Logged In")
  const extendSession = useCallback(() => {
    resetInactivityTimer()
  }, [resetInactivityTimer])

  // Track user activity on web
  useEffect(() => {
    if (!isActive || Platform.OS !== 'web') return

    const handleActivity = () => {
      resetInactivityTimer()
    }

    // Listen to user activity events
    window.addEventListener('mousedown', handleActivity)
    window.addEventListener('mousemove', handleActivity)
    window.addEventListener('keydown', handleActivity)
    window.addEventListener('touchstart', handleActivity)
    window.addEventListener('scroll', handleActivity)

    return () => {
      window.removeEventListener('mousedown', handleActivity)
      window.removeEventListener('mousemove', handleActivity)
      window.removeEventListener('keydown', handleActivity)
      window.removeEventListener('touchstart', handleActivity)
      window.removeEventListener('scroll', handleActivity)
    }
  }, [isActive, resetInactivityTimer])

  // Track user activity on mobile (via navigation and touch)
  useEffect(() => {
    if (!isActive || Platform.OS === 'web') return

    // On mobile, we rely on app interactions which trigger re-renders
    // Reset timer on any component lifecycle
    resetInactivityTimer()
  }, [isActive, resetInactivityTimer])

  // Start session tracking
  const startTracking = useCallback(() => {
    setIsActive(true)
    resetInactivityTimer()
  }, [resetInactivityTimer])

  // Stop session tracking
  const stopTracking = useCallback(() => {
    setIsActive(false)
    if (inactivityTimerRef.current) {
      clearTimeout(inactivityTimerRef.current)
    }
    if (warningTimerRef.current) {
      clearTimeout(warningTimerRef.current)
    }
    setShowWarning(false)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (inactivityTimerRef.current) {
        clearTimeout(inactivityTimerRef.current)
      }
      if (warningTimerRef.current) {
        clearTimeout(warningTimerRef.current)
      }
    }
  }, [])

  return {
    showWarning,
    remainingSeconds,
    extendSession,
    handleLogout,
    startTracking,
    stopTracking,
    isActive,
  }
}
