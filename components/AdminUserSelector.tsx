import React, { useState, useEffect } from 'react'
import { View, Text, Pressable, StyleSheet, ScrollView, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { useAdmin } from '../contexts/AdminContext'
import ds from '../styles/design-system'

interface User {
  id: string
  first_name: string
  last_name: string
  email: string
}

export function AdminUserSelector() {
  const { viewAsUserId, viewAsUserName, setViewAsUser } = useAdmin()
  const [showDropdown, setShowDropdown] = useState(false)
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(false)

  const loadUsers = async () => {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .order('email', { ascending: true })

      if (error) {
        console.error('Error loading users:', error)
        console.error('Error details:', error.message, error.details)
      } else if (data) {
        console.log(`Loaded ${data.length} users for impersonation`)
        setUsers(data)
      }
    } catch (error) {
      console.error('Exception loading users:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (showDropdown) {
      loadUsers()
    }
  }, [showDropdown])

  const handleSelectUser = (user: User) => {
    const displayName = user.first_name && user.last_name
      ? `${user.first_name} ${user.last_name}`
      : user.email
    console.log('👤 Admin selecting user for impersonation:', {
      userId: user.id,
      displayName,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name
    })
    setViewAsUser(user.id, displayName)
    setShowDropdown(false)
  }

  const handleClearSelection = () => {
    setViewAsUser(null, null)
    setShowDropdown(false)
  }

  const displayText = viewAsUserName ? `${viewAsUserName}` : 'Select a user...'

  return (
    <View style={styles.container}>
      <View style={styles.selectorContainer}>
        <Text style={styles.selectorLabel}>Impersonate User:</Text>
        <Pressable
          style={styles.selectorButton}
          onPress={() => setShowDropdown(!showDropdown)}
        >
          <Text style={styles.selectorButtonText}>{displayText}</Text>
          <Ionicons
            name={showDropdown ? "chevron-up" : "chevron-down"}
            size={16}
            color={ds.colors.primary.main}
          />
        </Pressable>
        {viewAsUserId && (
          <Pressable
            style={styles.clearButton}
            onPress={handleClearSelection}
          >
            <Ionicons name="close-circle" size={20} color={ds.colors.neutral[600]} />
          </Pressable>
        )}
      </View>

      {showDropdown && (
        <View style={styles.dropdown}>
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color={ds.colors.primary.main} />
            </View>
          ) : (
            <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
              {users.map((user) => {
                const displayName = user.first_name && user.last_name
                  ? `${user.first_name} ${user.last_name}`
                  : user.email
                const isSelected = viewAsUserId === user.id

                return (
                  <Pressable
                    key={user.id}
                    style={[
                      styles.dropdownItem,
                      isSelected && styles.dropdownItemSelected
                    ]}
                    onPress={() => handleSelectUser(user)}
                  >
                    <View style={styles.userInfo}>
                      <Text style={[
                        styles.userName,
                        isSelected && styles.userNameSelected
                      ]}>
                        {displayName}
                      </Text>
                      {/* Always show email to distinguish duplicate names */}
                      <Text style={styles.userEmail}>{user.email}</Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={20} color={ds.colors.primary.main} />
                    )}
                  </Pressable>
                )
              })}
            </ScrollView>
          )}
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 9999,
  },
  selectorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  selectorLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  selectorButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.primary.lightest,
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
    minWidth: 180,
  },
  selectorButtonText: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  clearButton: {
    padding: ds.spacing[1],
  },
  dropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: ds.spacing[1],
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    maxHeight: 300,
    ...ds.shadows.lg,
    zIndex: 10000,
  },
  dropdownScroll: {
    maxHeight: 300,
  },
  loadingContainer: {
    padding: ds.spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ds.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  dropdownItemSelected: {
    backgroundColor: ds.colors.primary.lightest,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1] / 2,
  },
  userNameSelected: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  userEmail: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
})
