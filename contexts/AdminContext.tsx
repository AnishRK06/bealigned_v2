import React, { createContext, useContext, useState, useEffect } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { setDebugEnabled } from '../lib/debugLogger'
import { supabase } from '../lib/supabase'

interface AdminContextType {
  adminViewEnabled: boolean
  setAdminViewEnabled: (enabled: boolean) => void
  isActualAdmin: boolean
  setIsActualAdmin: (isAdmin: boolean) => void
  debugLogging: boolean
  setDebugLogging: (enabled: boolean) => void
}

const AdminContext = createContext<AdminContextType>({
  adminViewEnabled: false,
  setAdminViewEnabled: () => {},
  isActualAdmin: false,
  setIsActualAdmin: () => {},
  debugLogging: false,
  setDebugLogging: () => {},
})

export function AdminProvider({ children }: { children: React.ReactNode }) {
  const [adminViewEnabled, setAdminViewEnabledState] = useState(false)
  const [isActualAdmin, setIsActualAdmin] = useState(false)
  const [debugLogging, setDebugLoggingState] = useState(false)

  useEffect(() => {
    loadAdminViewPreference()
    loadDebugLoggingPreference()
  }, [])

  // Reload preferences when admin status changes
  useEffect(() => {
    loadAdminViewPreference()
    // If user is no longer an admin, disable admin view
    if (!isActualAdmin) {
      setAdminViewEnabledState(false)
    }
  }, [isActualAdmin])

  async function loadAdminViewPreference() {
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // Load admin_view_enabled from database profile
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('admin_view_enabled, user_type')
        .eq('id', user.id)
        .single()

      if (error) {
        console.error('Error loading admin view preference from database:', error)
        return
      }

      // Only enable admin view if user is actually an admin
      if (profile && (profile.user_type === 'admin' || profile.user_type === 'super_admin')) {
        setAdminViewEnabledState(profile.admin_view_enabled || false)
      }
    } catch (error) {
      console.error('Error loading admin view preference:', error)
    }
  }

  async function loadDebugLoggingPreference() {
    try {
      const saved = await AsyncStorage.getItem('debugLogging')
      if (saved !== null) {
        const enabled = saved === 'true'
        setDebugLoggingState(enabled)
        setDebugEnabled(enabled) // Sync with debug logger
      }
    } catch (error) {
      console.error('Error loading debug logging preference:', error)
    }
  }

  async function setAdminViewEnabled(enabled: boolean) {
    // Only allow admins to enable admin view
    if (enabled && !isActualAdmin) {
      console.warn('Non-admin user attempted to enable admin view')
      return
    }

    setAdminViewEnabledState(enabled)
    try {
      // Get current user
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        console.error('No user found when saving admin view preference')
        return
      }

      // Save to database
      const { error } = await supabase
        .from('profiles')
        .update({ admin_view_enabled: enabled })
        .eq('id', user.id)

      if (error) {
        console.error('Error saving admin view preference to database:', error)
      } else {
        console.log('✅ Admin view preference saved to database:', enabled)
      }
    } catch (error) {
      console.error('Error saving admin view preference:', error)
    }
  }

  async function setDebugLogging(enabled: boolean) {
    // Only allow admins to enable debug logging
    if (enabled && !isActualAdmin) {
      console.warn('Non-admin user attempted to enable debug logging')
      return
    }

    setDebugLoggingState(enabled)
    setDebugEnabled(enabled) // Sync with debug logger immediately
    try {
      await AsyncStorage.setItem('debugLogging', enabled.toString())
    } catch (error) {
      console.error('Error saving debug logging preference:', error)
    }
  }

  return (
    <AdminContext.Provider
      value={{
        adminViewEnabled,
        setAdminViewEnabled,
        isActualAdmin,
        setIsActualAdmin,
        debugLogging,
        setDebugLogging,
      }}
    >
      {children}
    </AdminContext.Provider>
  )
}

export const useAdmin = () => useContext(AdminContext)