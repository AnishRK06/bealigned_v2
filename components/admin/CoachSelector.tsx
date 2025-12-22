/**
 * Coach Selector Component
 *
 * Dropdown selector for BeH2O certified coaches (users with user_type = 'expert')
 * Used in coaching request assignment flow
 */

import React, { useState, useEffect } from 'react'
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'

interface Coach {
  id: string
  first_name: string
  last_name: string
  email: string
}

interface CoachSelectorProps {
  selectedCoachId: string | null
  onSelectCoach: (coachId: string | null) => void
  disabled?: boolean
}

export default function CoachSelector({
  selectedCoachId,
  onSelectCoach,
  disabled = false,
}: CoachSelectorProps) {
  const [coaches, setCoaches] = useState<Coach[]>([])
  const [loading, setLoading] = useState(true)
  const [showDropdown, setShowDropdown] = useState(false)

  useEffect(() => {
    fetchCoaches()
  }, [])

  const fetchCoaches = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email')
        .eq('user_type', 'expert')
        .order('first_name', { ascending: true })

      if (error) throw error
      setCoaches(data || [])
    } catch (error) {
      console.error('Error fetching coaches:', error)
    } finally {
      setLoading(false)
    }
  }

  const selectedCoach = coaches.find(c => c.id === selectedCoachId)

  const getCoachDisplayName = (coach: Coach) => {
    const name = `${coach.first_name || ''} ${coach.last_name || ''}`.trim() || 'Unknown'
    return `${name} (${coach.email})`
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="small" color={ds.colors.primary.main} />
        <Text style={styles.loadingText}>Loading coaches...</Text>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.dropdownTrigger,
          disabled && styles.dropdownTriggerDisabled,
          showDropdown && styles.dropdownTriggerActive,
        ]}
        onPress={() => !disabled && setShowDropdown(!showDropdown)}
        disabled={disabled}
      >
        <Text style={[
          styles.dropdownTriggerText,
          !selectedCoach && styles.placeholderText,
        ]}>
          {selectedCoach ? getCoachDisplayName(selectedCoach) : 'Select a coach'}
        </Text>
        <Ionicons
          name={showDropdown ? "chevron-up" : "chevron-down"}
          size={20}
          color={disabled ? ds.colors.text.tertiary : ds.colors.text.secondary}
        />
      </TouchableOpacity>

      {showDropdown && (
        <View style={styles.dropdownOptions}>
          <ScrollView style={styles.dropdownScroll}>
            {/* Option to clear selection */}
            <TouchableOpacity
              style={[styles.dropdownOption, styles.clearOption]}
              onPress={() => {
                onSelectCoach(null)
                setShowDropdown(false)
              }}
            >
              <Text style={styles.clearOptionText}>-- Unassign --</Text>
            </TouchableOpacity>

            {/* Coach options */}
            {coaches.map((coach, index) => (
              <TouchableOpacity
                key={coach.id}
                style={[
                  styles.dropdownOption,
                  index === coaches.length - 1 && styles.dropdownOptionLast,
                ]}
                onPress={() => {
                  onSelectCoach(coach.id)
                  setShowDropdown(false)
                }}
              >
                <View style={styles.coachInfo}>
                  <Text style={styles.coachName}>
                    {coach.first_name} {coach.last_name}
                  </Text>
                  <Text style={styles.coachEmail}>{coach.email}</Text>
                </View>
                {selectedCoachId === coach.id && (
                  <Ionicons name="checkmark" size={20} color={ds.colors.primary.main} />
                )}
              </TouchableOpacity>
            ))}

            {coaches.length === 0 && (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No coaches available</Text>
              </View>
            )}
          </ScrollView>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    zIndex: 1000,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[3],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
  },
  loadingText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[3],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  dropdownTriggerActive: {
    borderColor: ds.colors.primary.main,
  },
  dropdownTriggerDisabled: {
    opacity: 0.5,
  },
  dropdownTriggerText: {
    flex: 1,
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  placeholderText: {
    color: ds.colors.text.tertiary,
  },
  dropdownOptions: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    marginTop: 4,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 9999,
  },
  dropdownScroll: {
    maxHeight: 300,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ds.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
    backgroundColor: '#FFFFFF',
  },
  dropdownOptionLast: {
    borderBottomWidth: 0,
  },
  clearOption: {
    backgroundColor: ds.colors.neutral[50],
  },
  clearOptionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    fontStyle: 'italic',
  },
  coachInfo: {
    flex: 1,
  },
  coachName: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    marginBottom: 2,
  },
  coachEmail: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  emptyState: {
    padding: ds.spacing[4],
    alignItems: 'center',
  },
  emptyText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
  },
})
