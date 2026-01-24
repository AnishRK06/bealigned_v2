import React, { useState, useEffect, useMemo } from 'react'
import { View, Text, Modal, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Platform } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { generateCertificatePDF } from '../lib/generateCertificate'
import ds from '../styles/design-system'
import debug from '../lib/debugLogger'
import { format, subDays, startOfDay, endOfDay } from 'date-fns'

interface ProofOfReflectionModalProps {
  visible: boolean
  onClose: () => void
  userId: string
}

type TimePeriod = '7days' | '30days' | '90days' | 'all' | 'custom'

interface ReflectionStats {
  totalReflections: number
  totalTimeSpent: number
  averageSessionTime: number
  completionRate: number
}

interface UserProfile {
  firstName: string
  lastName: string
  email: string
}

export default function ProofOfReflectionModal({ visible, onClose, userId }: ProofOfReflectionModalProps) {
  const [selectedPeriod, setSelectedPeriod] = useState<TimePeriod>('30days')
  const [showDropdown, setShowDropdown] = useState(false)
  const [stats, setStats] = useState<ReflectionStats>({
    totalReflections: 0,
    totalTimeSpent: 0,
    averageSessionTime: 0,
    completionRate: 0,
  })
  const [loading, setLoading] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [profile, setProfile] = useState<UserProfile | null>(null)

  // Custom date range state
  const [customStartDate, setCustomStartDate] = useState<Date>(subDays(new Date(), 30))
  const [customEndDate, setCustomEndDate] = useState<Date>(new Date())
  const [showStartDatePicker, setShowStartDatePicker] = useState(false)
  const [showEndDatePicker, setShowEndDatePicker] = useState(false)

  // Calculate the actual date range based on selection
  const dateRange = useMemo(() => {
    const now = new Date()
    let start: Date
    let end = endOfDay(now)

    switch (selectedPeriod) {
      case '7days':
        start = startOfDay(subDays(now, 7))
        break
      case '30days':
        start = startOfDay(subDays(now, 30))
        break
      case '90days':
        start = startOfDay(subDays(now, 90))
        break
      case 'all':
        start = new Date(0)
        break
      case 'custom':
        start = startOfDay(customStartDate)
        end = endOfDay(customEndDate)
        break
      default:
        start = startOfDay(subDays(now, 30))
    }

    return { start, end }
  }, [selectedPeriod, customStartDate, customEndDate])

  useEffect(() => {
    if (visible) {
      loadProfile()
      loadStats()
    }
  }, [visible])

  useEffect(() => {
    if (visible) {
      loadStats()
    }
  }, [selectedPeriod, customStartDate, customEndDate])

  const loadProfile = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('first_name, last_name, email')
        .eq('id', userId)
        .single()

      if (error) throw error

      setProfile({
        firstName: data.first_name || '',
        lastName: data.last_name || '',
        email: data.email || '',
      })
    } catch (error) {
      console.error('Error loading profile:', error)
    }
  }

  const loadStats = async () => {
    setLoading(true)
    try {
      const { data: reflections, error } = await supabase
        .from('reflection_sessions')
        .select('id, created_at, completed_at, status')
        .eq('owner_id', userId)
        .gte('created_at', dateRange.start.toISOString())
        .lte('created_at', dateRange.end.toISOString())

      if (error) throw error

      const completed = reflections?.filter(r => r.status === 'completed') || []
      const totalReflections = completed.length

      const totalTimeSpent = completed.reduce((acc, r) => {
        if (r.completed_at && r.created_at) {
          const start = new Date(r.created_at).getTime()
          const end = new Date(r.completed_at).getTime()
          return acc + (end - start) / 1000 / 60
        }
        return acc
      }, 0)

      const averageSessionTime = totalReflections > 0 ? totalTimeSpent / totalReflections : 0
      const completionRate = reflections && reflections.length > 0
        ? (completed.length / reflections.length) * 100
        : 0

      setStats({
        totalReflections,
        totalTimeSpent,
        averageSessionTime,
        completionRate,
      })
    } catch (error) {
      console.error('Error loading reflection stats:', error)
    } finally {
      setLoading(false)
    }
  }

  const generateCertificate = async () => {
    if (stats.totalReflections === 0) {
      return
    }

    setGenerating(true)
    try {
      const success = await generateCertificatePDF({
        startDate: dateRange.start.toISOString(),
        endDate: dateRange.end.toISOString(),
        periodLabel: getPeriodLabel(),
      })

      if (success) {
        debug.log('Certificate generated successfully')
      }
    } catch (error) {
      console.error('Error generating certificate:', error)
    } finally {
      setGenerating(false)
    }
  }

  const getPeriodLabel = (): string => {
    switch (selectedPeriod) {
      case '7days': return 'Last 7 Days'
      case '30days': return 'Last 30 Days'
      case '90days': return 'Last 90 Days'
      case 'all': return 'All Time'
      case 'custom':
        return `${format(customStartDate, 'MMM d, yyyy')} - ${format(customEndDate, 'MMM d, yyyy')}`
    }
  }

  const formatTime = (minutes: number): string => {
    const hours = Math.floor(minutes / 60)
    const mins = Math.round(minutes % 60)
    if (hours > 0) {
      return `${hours}h ${mins}m`
    }
    return `${mins}m`
  }

  const getUserDisplayName = (): string => {
    if (profile?.firstName || profile?.lastName) {
      return `${profile.firstName} ${profile.lastName}`.trim()
    }
    return profile?.email || 'Your Name'
  }

  // Simple date picker component
  const renderDatePicker = (
    currentDate: Date,
    onDateChange: (date: Date) => void,
    isVisible: boolean,
    onClose: () => void
  ) => {
    if (!isVisible) return null

    const months = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]

    const currentYear = new Date().getFullYear()
    const years = Array.from({ length: 5 }, (_, i) => currentYear - i)
    const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate()
    const days = Array.from({ length: daysInMonth }, (_, i) => i + 1)

    return (
      <Modal transparent visible={isVisible} onRequestClose={onClose}>
        <TouchableOpacity
          style={styles.datePickerOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View style={styles.datePickerContainer}>
            <View style={styles.datePickerHeader}>
              <Text style={styles.datePickerTitle}>Select Date</Text>
              <TouchableOpacity onPress={onClose}>
                <Ionicons name="close" size={24} color={ds.colors.text.primary} />
              </TouchableOpacity>
            </View>

            <View style={styles.datePickerContent}>
              {/* Month Selection */}
              <View style={styles.datePickerSection}>
                <Text style={styles.datePickerLabel}>Month</Text>
                <ScrollView style={styles.datePickerScroll} showsVerticalScrollIndicator={false}>
                  {months.map((month, index) => (
                    <TouchableOpacity
                      key={month}
                      style={[
                        styles.datePickerOption,
                        currentDate.getMonth() === index && styles.datePickerOptionSelected
                      ]}
                      onPress={() => {
                        const newDate = new Date(currentDate)
                        newDate.setMonth(index)
                        onDateChange(newDate)
                      }}
                    >
                      <Text style={[
                        styles.datePickerOptionText,
                        currentDate.getMonth() === index && styles.datePickerOptionTextSelected
                      ]}>
                        {month}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Day Selection */}
              <View style={styles.datePickerSection}>
                <Text style={styles.datePickerLabel}>Day</Text>
                <ScrollView style={styles.datePickerScroll} showsVerticalScrollIndicator={false}>
                  {days.map((day) => (
                    <TouchableOpacity
                      key={day}
                      style={[
                        styles.datePickerOption,
                        currentDate.getDate() === day && styles.datePickerOptionSelected
                      ]}
                      onPress={() => {
                        const newDate = new Date(currentDate)
                        newDate.setDate(day)
                        onDateChange(newDate)
                      }}
                    >
                      <Text style={[
                        styles.datePickerOptionText,
                        currentDate.getDate() === day && styles.datePickerOptionTextSelected
                      ]}>
                        {day}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {/* Year Selection */}
              <View style={styles.datePickerSection}>
                <Text style={styles.datePickerLabel}>Year</Text>
                <ScrollView style={styles.datePickerScroll} showsVerticalScrollIndicator={false}>
                  {years.map((year) => (
                    <TouchableOpacity
                      key={year}
                      style={[
                        styles.datePickerOption,
                        currentDate.getFullYear() === year && styles.datePickerOptionSelected
                      ]}
                      onPress={() => {
                        const newDate = new Date(currentDate)
                        newDate.setFullYear(year)
                        onDateChange(newDate)
                      }}
                    >
                      <Text style={[
                        styles.datePickerOptionText,
                        currentDate.getFullYear() === year && styles.datePickerOptionTextSelected
                      ]}>
                        {year}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>

            <TouchableOpacity style={styles.datePickerDone} onPress={onClose}>
              <Text style={styles.datePickerDoneText}>Done</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    )
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Proof of Reflection</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={ds.colors.text.primary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            {/* Description */}
            <Text style={styles.description}>
              Generate a certificate documenting your reflection practice. This shows proof of engagement without revealing your private reflection content.
            </Text>

            {/* Time Period Selector */}
            <View style={styles.periodSelector}>
              <Text style={styles.periodLabel}>Select Time Period:</Text>
              <View style={styles.periodDropdown}>
                <TouchableOpacity
                  style={styles.periodButton}
                  onPress={() => setShowDropdown(!showDropdown)}
                >
                  <Text style={styles.periodButtonText}>{getPeriodLabel()}</Text>
                  <Ionicons
                    name={showDropdown ? "chevron-up" : "chevron-down"}
                    size={20}
                    color={ds.colors.text.primary}
                  />
                </TouchableOpacity>

                {showDropdown && (
                  <View style={styles.periodOptions}>
                    {(['7days', '30days', '90days', 'all', 'custom'] as TimePeriod[]).map((period) => (
                      <TouchableOpacity
                        key={period}
                        style={[styles.periodOption, selectedPeriod === period && styles.periodOptionActive]}
                        onPress={() => {
                          setSelectedPeriod(period)
                          setShowDropdown(false)
                        }}
                      >
                        <Text style={styles.periodOptionText}>
                          {period === '7days' ? 'Last 7 Days' :
                           period === '30days' ? 'Last 30 Days' :
                           period === '90days' ? 'Last 90 Days' :
                           period === 'all' ? 'All Time' : 'Custom Range'}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            </View>

            {/* Custom Date Range Picker */}
            {selectedPeriod === 'custom' && (
              <View style={styles.customDateRange}>
                <View style={styles.dateRangeRow}>
                  <View style={styles.dateField}>
                    <Text style={styles.dateFieldLabel}>Start Date</Text>
                    <TouchableOpacity
                      style={styles.dateFieldButton}
                      onPress={() => setShowStartDatePicker(true)}
                    >
                      <Ionicons name="calendar-outline" size={18} color={ds.colors.primary.main} />
                      <Text style={styles.dateFieldText}>
                        {format(customStartDate, 'MMM d, yyyy')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.dateRangeSeparator}>
                    <Text style={styles.dateRangeSeparatorText}>to</Text>
                  </View>

                  <View style={styles.dateField}>
                    <Text style={styles.dateFieldLabel}>End Date</Text>
                    <TouchableOpacity
                      style={styles.dateFieldButton}
                      onPress={() => setShowEndDatePicker(true)}
                    >
                      <Ionicons name="calendar-outline" size={18} color={ds.colors.primary.main} />
                      <Text style={styles.dateFieldText}>
                        {format(customEndDate, 'MMM d, yyyy')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            )}

            {/* Stats Preview */}
            <View style={styles.statsPreview}>
              <Text style={styles.statsPreviewTitle}>Certificate Preview</Text>

              {loading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color={ds.colors.primary.main} />
                  <Text style={styles.loadingText}>Loading stats...</Text>
                </View>
              ) : (
                <View style={styles.certificateMockup}>
                  <View style={styles.certificateHeader}>
                    <Text style={styles.certificateLogo}>Be</Text>
                    <Text style={styles.certificateTagline}>Aligned</Text>
                  </View>

                  <Text style={styles.certificateTitle}>Certificate of Reflective Practice</Text>

                  <View style={styles.certificateDivider} />

                  <Text style={styles.certificateName}>{getUserDisplayName()}</Text>

                  <View style={styles.certificateStats}>
                    <View style={styles.certificateStatRow}>
                      <Text style={styles.certificateStatLabel}>Time Period:</Text>
                      <Text style={styles.certificateStatValue}>{getPeriodLabel()}</Text>
                    </View>
                    <View style={styles.certificateStatRow}>
                      <Text style={styles.certificateStatLabel}>Reflections Completed:</Text>
                      <Text style={styles.certificateStatValue}>{stats.totalReflections}</Text>
                    </View>
                    <View style={styles.certificateStatRow}>
                      <Text style={styles.certificateStatLabel}>Total Time Invested:</Text>
                      <Text style={styles.certificateStatValue}>{formatTime(stats.totalTimeSpent)}</Text>
                    </View>
                    <View style={styles.certificateStatRow}>
                      <Text style={styles.certificateStatLabel}>Average Session:</Text>
                      <Text style={styles.certificateStatValue}>{formatTime(stats.averageSessionTime)}</Text>
                    </View>
                  </View>

                  <View style={styles.certificateDivider} />

                  <Text style={styles.certificateDisclaimer}>
                    This certificate verifies participation in BeAligned reflection sessions. Content of reflections remains private.
                  </Text>
                </View>
              )}
            </View>

            {/* No Reflections Warning */}
            {!loading && stats.totalReflections === 0 && (
              <View style={styles.noReflectionsWarning}>
                <Ionicons name="information-circle-outline" size={20} color={ds.colors.warning} />
                <Text style={styles.noReflectionsText}>
                  No completed reflections found for this time period. Try selecting a different date range.
                </Text>
              </View>
            )}

            {/* Download Button */}
            <TouchableOpacity
              style={[
                styles.generateButton,
                (loading || generating || stats.totalReflections === 0) && styles.generateButtonDisabled
              ]}
              onPress={generateCertificate}
              disabled={loading || generating || stats.totalReflections === 0}
            >
              {generating ? (
                <>
                  <ActivityIndicator size="small" color="#FFFFFF" />
                  <Text style={styles.generateButtonText}>Generating...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="download-outline" size={20} color="#FFFFFF" />
                  <Text style={styles.generateButtonText}>Download Certificate</Text>
                </>
              )}
            </TouchableOpacity>

            {/* Footer Note */}
            <Text style={styles.footerNote}>
              Your certificate shows engagement metrics only — your private reflection content is never included or shared.
            </Text>
          </ScrollView>
        </View>
      </View>

      {/* Date Pickers */}
      {renderDatePicker(
        customStartDate,
        setCustomStartDate,
        showStartDatePicker,
        () => setShowStartDatePicker(false)
      )}
      {renderDatePicker(
        customEndDate,
        setCustomEndDate,
        showEndDatePicker,
        () => setShowEndDatePicker(false)
      )}
    </Modal>
  )
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[4],
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    width: '100%',
    maxWidth: 600,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  modalTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
  },
  closeButton: {
    padding: ds.spacing[2],
  },
  modalContent: {
    padding: ds.spacing[6],
  },
  description: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    lineHeight: 24,
    marginBottom: ds.spacing[6],
  },
  periodSelector: {
    marginBottom: ds.spacing[4],
    position: 'relative',
    zIndex: 1000,
  },
  periodLabel: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[3],
  },
  periodDropdown: {
    gap: ds.spacing[2],
    zIndex: 100,
  },
  periodButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[3],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  periodButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  periodOptions: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    overflow: 'hidden',
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    zIndex: 1000,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
      },
      default: {
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.15,
        shadowRadius: 4,
      },
    }),
  },
  periodOption: {
    padding: ds.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  periodOptionActive: {
    backgroundColor: ds.colors.primary.lightest,
  },
  periodOptionText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  customDateRange: {
    marginBottom: ds.spacing[6],
    padding: ds.spacing[4],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.lg,
  },
  dateRangeRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: ds.spacing[3],
  },
  dateField: {
    flex: 1,
  },
  dateFieldLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
  },
  dateFieldButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[3],
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
  },
  dateFieldText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  dateRangeSeparator: {
    paddingBottom: ds.spacing[3],
  },
  dateRangeSeparatorText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  statsPreview: {
    marginBottom: ds.spacing[6],
  },
  statsPreviewTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[4],
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[8],
  },
  loadingText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  certificateMockup: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[6],
    borderWidth: 2,
    borderColor: ds.colors.primary.main,
    alignItems: 'center',
  },
  certificateHeader: {
    alignItems: 'center',
    marginBottom: ds.spacing[2],
  },
  certificateLogo: {
    fontSize: 32,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.primary.main,
  },
  certificateTagline: {
    fontSize: 12,
    color: ds.colors.text.secondary,
    marginTop: -4,
  },
  certificateTitle: {
    fontSize: 14,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[3],
  },
  certificateDivider: {
    width: '80%',
    height: 1,
    backgroundColor: ds.colors.primary.main,
    marginVertical: ds.spacing[3],
  },
  certificateName: {
    fontSize: 18,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
  },
  certificateStats: {
    width: '100%',
    gap: ds.spacing[2],
  },
  certificateStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: ds.spacing[4],
  },
  certificateStatLabel: {
    fontSize: 11,
    color: ds.colors.text.secondary,
  },
  certificateStatValue: {
    fontSize: 11,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
  },
  certificateDisclaimer: {
    fontSize: 9,
    color: ds.colors.text.tertiary,
    textAlign: 'center',
    lineHeight: 12,
    paddingHorizontal: ds.spacing[4],
  },
  noReflectionsWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: '#FEF3C7',
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[3],
    marginBottom: ds.spacing[4],
  },
  noReflectionsText: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: '#92400E',
  },
  generateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.full,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    marginBottom: ds.spacing[4],
  },
  generateButtonDisabled: {
    backgroundColor: ds.colors.neutral[300],
  },
  generateButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#FFFFFF',
  },
  footerNote: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  // Date Picker Styles
  datePickerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[4],
  },
  datePickerContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  datePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  datePickerTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
  },
  datePickerContent: {
    flexDirection: 'row',
    padding: ds.spacing[4],
  },
  datePickerSection: {
    flex: 1,
    alignItems: 'center',
  },
  datePickerLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
  },
  datePickerScroll: {
    maxHeight: 200,
    width: '100%',
  },
  datePickerOption: {
    padding: ds.spacing[2],
    alignItems: 'center',
    borderRadius: ds.borderRadius.md,
  },
  datePickerOptionSelected: {
    backgroundColor: ds.colors.primary.lightest,
  },
  datePickerOptionText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  datePickerOptionTextSelected: {
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  datePickerDone: {
    backgroundColor: ds.colors.primary.main,
    margin: ds.spacing[4],
    padding: ds.spacing[3],
    borderRadius: ds.borderRadius.full,
    alignItems: 'center',
  },
  datePickerDoneText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#FFFFFF',
  },
})
