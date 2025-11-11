/**
 * Survey Responses Panel
 *
 * Admin interface for viewing and managing survey responses with filtering,
 * pagination, stats dashboard, and detailed response viewing.
 *
 * Pattern follows ReflectionReviewPanel architecture.
 */

import React, { useState, useEffect, useCallback } from 'react'
import { View, Text, ScrollView, Pressable, TextInput, ActivityIndicator, StyleSheet } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import { SurveyResponseDetailModal } from './SurveyResponseDetailModal'
import ds from '../../styles/design-system'

// ================================================================
// TYPES
// ================================================================

interface SurveyResponseItem {
  id: string
  user_id: string | null
  user_name: string
  user_email: string
  user_alignment_code: string | null
  template_id: string
  template_name: string
  campaign_id: string | null
  campaign_name: string | null
  trigger_location: string
  context_type: string | null
  context_id: string | null
  responses: any
  user_snapshot: any
  started_at: string
  completed_at: string | null
  created_at: string
  device_type: string | null
  user_agent: string | null
  is_admin: boolean
  is_testing_user: boolean
  duration_minutes: number | null
}

interface SurveyTemplate {
  id: string
  name: string
  title: string
}

interface SurveyCampaign {
  id: string
  name: string
}

type DateFilter = 'today' | '7days' | '30days' | 'all'
type StatusFilter = 'all' | 'completed' | 'abandoned'

// ================================================================
// MAIN COMPONENT
// ================================================================

export default function SurveyResponsesPanel() {
  // Filter State (with defaults as specified)
  const [dateFilter, setDateFilter] = useState<DateFilter>('30days')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [templateFilter, setTemplateFilter] = useState<string>('all')
  const [campaignFilter, setCampaignFilter] = useState<string>('all')
  const [triggerLocationFilter, setTriggerLocationFilter] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [excludeAdmins, setExcludeAdmins] = useState(true) // Default: checked
  const [excludeTestUsers, setExcludeTestUsers] = useState(true) // Default: checked

  // Pagination State (default: 10 per page)
  const [perPage, setPerPage] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Data State
  const [responses, setResponses] = useState<SurveyResponseItem[]>([])
  const [templates, setTemplates] = useState<SurveyTemplate[]>([])
  const [campaigns, setCampaigns] = useState<SurveyCampaign[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Detail Modal State
  const [selectedResponse, setSelectedResponse] = useState<SurveyResponseItem | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)

  // ================================================================
  // DATA LOADING
  // ================================================================

  const loadData = useCallback(async () => {
    setLoading(true)
    setError(null)

    try {
      // Stage 1: Get all profiles and filter in JavaScript
      const { data: allProfiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, user_type, alignment_code_used, is_testing_user')

      if (profileError) throw profileError

      // Filter profiles based on exclusion settings
      let validProfiles = allProfiles || []

      if (excludeAdmins) {
        validProfiles = validProfiles.filter(p =>
          p.user_type !== 'admin' && p.user_type !== 'expert'
        )
      }

      if (excludeTestUsers) {
        validProfiles = validProfiles.filter(p => !p.is_testing_user)
      }

      const validUserIds = validProfiles.map(p => p.id)

      // Stage 2: Build survey_responses query with filters
      let responsesQuery = supabase
        .from('survey_responses')
        .select('*', { count: 'exact' })

      // Apply user filter
      if (validUserIds.length > 0) {
        responsesQuery = responsesQuery.in('user_id', validUserIds)
      } else if (excludeAdmins || excludeTestUsers) {
        // No valid users - return empty
        setResponses([])
        setTotalCount(0)
        setLoading(false)
        return
      }

      // Apply date filter
      if (dateFilter !== 'all') {
        const now = new Date()
        let startDate: Date

        if (dateFilter === 'today') {
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate())
        } else if (dateFilter === '7days') {
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
        } else if (dateFilter === '30days') {
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
        }

        responsesQuery = responsesQuery.gte('created_at', startDate!.toISOString())
      }

      // Apply status filter
      if (statusFilter === 'completed') {
        responsesQuery = responsesQuery.not('completed_at', 'is', null)
      } else if (statusFilter === 'abandoned') {
        responsesQuery = responsesQuery.is('completed_at', null)
      }

      // Apply template filter
      if (templateFilter !== 'all') {
        responsesQuery = responsesQuery.eq('survey_template_id', templateFilter)
      }

      // Apply campaign filter
      if (campaignFilter !== 'all') {
        responsesQuery = responsesQuery.eq('survey_campaign_id', campaignFilter)
      }

      // Apply trigger location filter
      if (triggerLocationFilter !== 'all') {
        responsesQuery = responsesQuery.eq('trigger_location', triggerLocationFilter)
      }

      // Apply pagination
      const offset = (currentPage - 1) * perPage
      responsesQuery = responsesQuery
        .order('created_at', { ascending: false })
        .range(offset, offset + perPage - 1)

      const { data: responsesData, count, error: responsesError } = await responsesQuery

      if (responsesError) throw responsesError

      setTotalCount(count || 0)

      // Stage 3: Fetch related data
      if (!responsesData || responsesData.length === 0) {
        setResponses([])
        setLoading(false)
        return
      }

      // Get unique IDs for related data
      const userIds = [...new Set(responsesData.map(r => r.user_id).filter(Boolean) as string[])]
      const templateIds = [...new Set(responsesData.map(r => r.survey_template_id))]
      const campaignIds = [...new Set(responsesData.map(r => r.survey_campaign_id).filter(Boolean) as string[])]

      // Fetch profiles
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, user_type, alignment_code_used, is_testing_user')
        .in('id', userIds)

      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || [])

      // Fetch templates
      const { data: templatesData } = await supabase
        .from('survey_templates')
        .select('id, name, title')
        .in('id', templateIds)

      const templatesMap = new Map(templatesData?.map(t => [t.id, t]) || [])

      // Fetch campaigns
      let campaignsMap = new Map()
      if (campaignIds.length > 0) {
        const { data: campaignsData } = await supabase
          .from('survey_campaigns')
          .select('id, name')
          .in('id', campaignIds)

        campaignsMap = new Map(campaignsData?.map(c => [c.id, c]) || [])
      }

      // Stage 4: Merge data
      const mergedResponses: SurveyResponseItem[] = responsesData.map(response => {
        const profile = response.user_id ? profilesMap.get(response.user_id) : null
        const template = templatesMap.get(response.survey_template_id)
        const campaign = response.survey_campaign_id ? campaignsMap.get(response.survey_campaign_id) : null

        // Calculate duration
        let duration_minutes = null
        if (response.started_at && response.completed_at) {
          const start = new Date(response.started_at)
          const end = new Date(response.completed_at)
          duration_minutes = Math.round((end.getTime() - start.getTime()) / 60000)
        }

        return {
          id: response.id,
          user_id: response.user_id,
          user_name: profile ? `${profile.first_name || ''} ${profile.last_name || ''}`.trim() : 'Anonymous',
          user_email: profile?.email || 'N/A',
          user_alignment_code: profile?.alignment_code_used || null,
          template_id: response.survey_template_id,
          template_name: template?.name || 'Unknown Template',
          campaign_id: response.survey_campaign_id,
          campaign_name: campaign?.name || null,
          trigger_location: response.trigger_location,
          context_type: response.context_type,
          context_id: response.context_id,
          responses: response.responses,
          user_snapshot: response.user_snapshot,
          started_at: response.started_at,
          completed_at: response.completed_at,
          created_at: response.created_at,
          device_type: response.device_type,
          user_agent: response.user_agent,
          is_admin: profile?.user_type === 'admin' || profile?.user_type === 'expert',
          is_testing_user: profile?.is_testing_user || false,
          duration_minutes
        }
      })

      // Apply client-side search filter
      let filteredResponses = mergedResponses
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase()
        filteredResponses = mergedResponses.filter(r =>
          r.user_name.toLowerCase().includes(query) ||
          r.user_email.toLowerCase().includes(query) ||
          r.template_name.toLowerCase().includes(query)
        )
      }

      setResponses(filteredResponses)

    } catch (err) {
      console.error('Error loading survey responses:', err)
      setError(err instanceof Error ? err.message : 'Failed to load survey responses')
    } finally {
      setLoading(false)
    }
  }, [dateFilter, statusFilter, templateFilter, campaignFilter, triggerLocationFilter, excludeAdmins, excludeTestUsers, perPage, currentPage, searchQuery])

  // Load templates and campaigns for filters
  const loadFiltersData = useCallback(async () => {
    try {
      const { data: templatesData } = await supabase
        .from('survey_templates')
        .select('id, name, title')
        .eq('is_active', true)
        .order('name')

      setTemplates(templatesData || [])

      const { data: campaignsData } = await supabase
        .from('survey_campaigns')
        .select('id, name')
        .eq('is_active', true)
        .order('name')

      setCampaigns(campaignsData || [])
    } catch (err) {
      console.error('Error loading filters data:', err)
    }
  }, [])

  useEffect(() => {
    loadFiltersData()
  }, [loadFiltersData])

  useEffect(() => {
    loadData()
  }, [loadData])

  // Reset to page 1 when filters change
  useEffect(() => {
    setCurrentPage(1)
  }, [dateFilter, statusFilter, templateFilter, campaignFilter, triggerLocationFilter, excludeAdmins, excludeTestUsers, perPage, searchQuery])

  // ================================================================
  // STATS CALCULATIONS
  // ================================================================

  const getStats = useCallback(() => {
    if (responses.length === 0) {
      return {
        todayCount: 0,
        weekCount: 0,
        completionRate: 0,
        avgDuration: 0
      }
    }

    const now = new Date()
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    const todayCount = responses.filter(r => new Date(r.created_at) >= todayStart).length
    const weekCount = responses.filter(r => new Date(r.created_at) >= weekStart).length

    const completedResponses = responses.filter(r => r.completed_at !== null)
    const completionRate = responses.length > 0 ? (completedResponses.length / responses.length) * 100 : 0

    const durationsWithValues = completedResponses.map(r => r.duration_minutes).filter(d => d !== null) as number[]
    const avgDuration = durationsWithValues.length > 0
      ? durationsWithValues.reduce((sum, d) => sum + d, 0) / durationsWithValues.length
      : 0

    return {
      todayCount,
      weekCount,
      completionRate: Math.round(completionRate),
      avgDuration: Math.round(avgDuration)
    }
  }, [responses])

  const stats = getStats()

  // ================================================================
  // PAGINATION HELPERS
  // ================================================================

  const getTotalPages = () => Math.ceil(totalCount / perPage)
  const getDisplayRange = () => {
    if (totalCount === 0) return { start: 0, end: 0 }
    const start = (currentPage - 1) * perPage + 1
    const end = Math.min(currentPage * perPage, totalCount)
    return { start, end }
  }

  // ================================================================
  // FORMATTING HELPERS
  // ================================================================

  const formatTimeAgo = (dateString: string) => {
    const now = new Date()
    const date = new Date(dateString)
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)

    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`
    return `${Math.floor(diffMins / 1440)}d ago`
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    })
  }

  const formatTriggerLocation = (location: string) => {
    return location.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
  }

  // ================================================================
  // RENDER
  // ================================================================

  return (
    <View style={styles.container}>
      {/* Stats Dashboard */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.todayCount}</Text>
          <Text style={styles.statLabel}>Today</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.weekCount}</Text>
          <Text style={styles.statLabel}>This Week</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.completionRate}%</Text>
          <Text style={styles.statLabel}>Completion Rate</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.avgDuration}m</Text>
          <Text style={styles.statLabel}>Avg Duration</Text>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        {/* Date Filter */}
        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>Date Range:</Text>
          <View style={styles.filterPills}>
            {[
              { value: 'today', label: 'Today' },
              { value: '7days', label: '7 Days' },
              { value: '30days', label: '30 Days' },
              { value: 'all', label: 'All Time' }
            ].map(option => (
              <Pressable
                key={option.value}
                style={[
                  styles.filterButton,
                  dateFilter === option.value && styles.filterButtonActive
                ]}
                onPress={() => setDateFilter(option.value as DateFilter)}
              >
                <Text style={[
                  styles.filterButtonText,
                  dateFilter === option.value && styles.filterButtonTextActive
                ]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Status Filter */}
        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>Status:</Text>
          <View style={styles.filterPills}>
            {[
              { value: 'all', label: 'All' },
              { value: 'completed', label: 'Completed' },
              { value: 'abandoned', label: 'Abandoned' }
            ].map(option => (
              <Pressable
                key={option.value}
                style={[
                  styles.filterButton,
                  statusFilter === option.value && styles.filterButtonActive
                ]}
                onPress={() => setStatusFilter(option.value as StatusFilter)}
              >
                <Text style={[
                  styles.filterButtonText,
                  statusFilter === option.value && styles.filterButtonTextActive
                ]}>
                  {option.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Template Filter */}
        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>Template:</Text>
          <View style={styles.filterPills}>
            <Pressable
              style={[
                styles.filterButton,
                templateFilter === 'all' && styles.filterButtonActive
              ]}
              onPress={() => setTemplateFilter('all')}
            >
              <Text style={[
                styles.filterButtonText,
                templateFilter === 'all' && styles.filterButtonTextActive
              ]}>
                All Templates
              </Text>
            </Pressable>
            {templates.map(template => (
              <Pressable
                key={template.id}
                style={[
                  styles.filterButton,
                  templateFilter === template.id && styles.filterButtonActive
                ]}
                onPress={() => setTemplateFilter(template.id)}
              >
                <Text style={[
                  styles.filterButtonText,
                  templateFilter === template.id && styles.filterButtonTextActive
                ]}>
                  {template.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* Exclusion Checkboxes */}
        <View style={styles.filterRow}>
          <Text style={styles.filterLabel}>Exclusions:</Text>
          <View style={styles.checkboxRow}>
            <Pressable
              style={styles.checkbox}
              onPress={() => setExcludeAdmins(!excludeAdmins)}
            >
              <Ionicons
                name={excludeAdmins ? 'checkbox' : 'square-outline'}
                size={24}
                color={excludeAdmins ? ds.colors.primary.main : ds.colors.text.tertiary}
              />
              <Text style={styles.checkboxLabel}>Exclude Admins</Text>
            </Pressable>
            <Pressable
              style={styles.checkbox}
              onPress={() => setExcludeTestUsers(!excludeTestUsers)}
            >
              <Ionicons
                name={excludeTestUsers ? 'checkbox' : 'square-outline'}
                size={24}
                color={excludeTestUsers ? ds.colors.primary.main : ds.colors.text.tertiary}
              />
              <Text style={styles.checkboxLabel}>Exclude Test Users</Text>
            </Pressable>
          </View>
        </View>

        {/* Search */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={ds.colors.text.tertiary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name, email, or template..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor={ds.colors.text.tertiary}
          />
        </View>
      </View>

      {/* List Header with Pagination Controls */}
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          Survey Responses ({totalCount} total)
        </Text>
        <View style={styles.paginationControls}>
          <Text style={styles.paginationLabel}>Per page:</Text>
          {[10, 25, 50, 100].map(size => (
            <Pressable
              key={size}
              style={[
                styles.perPageButton,
                perPage === size && styles.perPageButtonActive
              ]}
              onPress={() => setPerPage(size)}
            >
              <Text style={[
                styles.perPageButtonText,
                perPage === size && styles.perPageButtonTextActive
              ]}>
                {size}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Loading / Error / Empty States */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={ds.colors.primary.main} />
          <Text style={styles.loadingText}>Loading responses...</Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle" size={48} color={ds.colors.error} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryButton} onPress={loadData}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </Pressable>
        </View>
      ) : responses.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="document-text-outline" size={48} color={ds.colors.text.tertiary} />
          <Text style={styles.emptyText}>No survey responses found</Text>
          <Text style={styles.emptySubtext}>Try adjusting your filters</Text>
        </View>
      ) : (
        <>
          {/* Response List */}
          <ScrollView style={styles.listContainer}>
            {responses.map(response => (
              <Pressable
                key={response.id}
                style={styles.listItem}
                onPress={() => {
                  setSelectedResponse(response)
                  setShowDetailModal(true)
                }}
              >
                <View style={styles.listItemLeft}>
                  <View style={styles.listItemHeader}>
                    <Text style={styles.listItemStatus}>
                      {response.completed_at ? '✓' : '⏱️'}
                    </Text>
                    <Text style={styles.listItemName}>{response.user_name}</Text>
                    {response.is_admin && <Text style={styles.adminBadge}>Admin</Text>}
                    {response.is_testing_user && <Text style={styles.testBadge}>Test</Text>}
                  </View>
                  <Text style={styles.listItemEmail}>{response.user_email}</Text>
                  <Text style={styles.listItemTemplate}>{response.template_name}</Text>
                  <View style={styles.listItemMeta}>
                    <Text style={styles.listItemMetaText}>
                      {formatTriggerLocation(response.trigger_location)}
                    </Text>
                    {response.duration_minutes !== null && (
                      <>
                        <Text style={styles.listItemMetaDivider}>•</Text>
                        <Text style={styles.listItemMetaText}>
                          {response.duration_minutes}m
                        </Text>
                      </>
                    )}
                    <Text style={styles.listItemMetaDivider}>•</Text>
                    <Text style={styles.listItemMetaText}>
                      {formatTimeAgo(response.created_at)}
                    </Text>
                  </View>
                  <Text style={styles.listItemDate}>
                    {formatDateTime(response.created_at)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={24} color={ds.colors.text.tertiary} />
              </Pressable>
            ))}
          </ScrollView>

          {/* Pagination Footer */}
          <View style={styles.paginationFooter}>
            <Text style={styles.paginationInfo}>
              Showing {getDisplayRange().start}-{getDisplayRange().end} of {totalCount}
            </Text>
            <View style={styles.paginationButtons}>
              <Pressable
                style={[
                  styles.paginationButton,
                  currentPage === 1 && styles.paginationButtonDisabled
                ]}
                onPress={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={currentPage === 1 ? ds.colors.text.disabled : ds.colors.text.primary}
                />
                <Text style={[
                  styles.paginationButtonText,
                  currentPage === 1 && styles.paginationButtonTextDisabled
                ]}>
                  Previous
                </Text>
              </Pressable>
              <Text style={styles.pageIndicator}>
                Page {currentPage} of {getTotalPages()}
              </Text>
              <Pressable
                style={[
                  styles.paginationButton,
                  currentPage >= getTotalPages() && styles.paginationButtonDisabled
                ]}
                onPress={() => setCurrentPage(currentPage + 1)}
                disabled={currentPage >= getTotalPages()}
              >
                <Text style={[
                  styles.paginationButtonText,
                  currentPage >= getTotalPages() && styles.paginationButtonTextDisabled
                ]}>
                  Next
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={currentPage >= getTotalPages() ? ds.colors.text.disabled : ds.colors.text.primary}
                />
              </Pressable>
            </View>
          </View>
        </>
      )}

      {/* Detail Modal */}
      {selectedResponse && (
        <SurveyResponseDetailModal
          visible={showDetailModal}
          response={selectedResponse}
          onClose={() => {
            setShowDetailModal(false)
            setSelectedResponse(null)
          }}
        />
      )}
    </View>
  )
}

// ================================================================
// STYLES
// ================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background,
  },

  // Stats Dashboard
  statsContainer: {
    flexDirection: 'row',
    gap: ds.spacing[4],
    padding: ds.spacing[4],
    backgroundColor: ds.colors.background,
  },
  statCard: {
    flex: 1,
    padding: ds.spacing[4],
    backgroundColor: ds.colors.surface,
    borderRadius: ds.borderRadius.lg,
    ...ds.shadows.sm,
    alignItems: 'center',
  },
  statValue: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold as any,
    color: ds.colors.primary.main,
    marginBottom: ds.spacing[1],
  },
  statLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },

  // Filters
  filtersContainer: {
    padding: ds.spacing[4],
    backgroundColor: ds.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.border,
    gap: ds.spacing[3],
  },
  filterRow: {
    gap: ds.spacing[2],
  },
  filterLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.secondary,
  },
  filterPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  filterButton: {
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    backgroundColor: ds.colors.background,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.border,
  },
  filterButtonActive: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  filterButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  filterButtonTextActive: {
    color: ds.colors.surface,
    fontWeight: ds.typography.fontWeight.semibold as any,
  },
  checkboxRow: {
    flexDirection: 'row',
    gap: ds.spacing[4],
  },
  checkbox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  checkboxLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[3],
    backgroundColor: ds.colors.background,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },

  // List Header
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[4],
    backgroundColor: ds.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.border,
  },
  listTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.primary,
  },
  paginationControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  paginationLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  perPageButton: {
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    backgroundColor: ds.colors.background,
    borderRadius: ds.borderRadius.sm,
    borderWidth: 1,
    borderColor: ds.colors.border,
  },
  perPageButtonActive: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  perPageButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  perPageButtonTextActive: {
    color: ds.colors.surface,
    fontWeight: ds.typography.fontWeight.semibold as any,
  },

  // Loading / Error / Empty States
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[6],
    gap: ds.spacing[3],
  },
  loadingText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  errorText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.error,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: ds.spacing[2],
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.md,
  },
  retryButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.surface,
    fontWeight: ds.typography.fontWeight.semibold as any,
  },
  emptyText: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.semibold as any,
  },
  emptySubtext: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.tertiary,
  },

  // List
  listContainer: {
    flex: 1,
  },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[4],
    backgroundColor: ds.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.border,
  },
  listItemLeft: {
    flex: 1,
    gap: ds.spacing[1],
  },
  listItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  listItemStatus: {
    fontSize: ds.typography.fontSize.lg.size,
  },
  listItemName: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.text.primary,
  },
  adminBadge: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.surface,
    backgroundColor: ds.colors.warning,
    paddingHorizontal: ds.spacing[2],
    paddingVertical: 2,
    borderRadius: ds.borderRadius.sm,
    overflow: 'hidden',
  },
  testBadge: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.surface,
    backgroundColor: ds.colors.info,
    paddingHorizontal: ds.spacing[2],
    paddingVertical: 2,
    borderRadius: ds.borderRadius.sm,
    overflow: 'hidden',
  },
  listItemEmail: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  listItemTemplate: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  listItemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    marginTop: ds.spacing[1],
  },
  listItemMetaText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
  },
  listItemMetaDivider: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
  },
  listItemDate: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
  },

  // Pagination Footer
  paginationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[4],
    backgroundColor: ds.colors.surface,
    borderTopWidth: 1,
    borderTopColor: ds.colors.border,
  },
  paginationInfo: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  paginationButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
  },
  paginationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    backgroundColor: ds.colors.background,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.border,
  },
  paginationButtonDisabled: {
    opacity: 0.5,
  },
  paginationButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  paginationButtonTextDisabled: {
    color: ds.colors.text.disabled,
  },
  pageIndicator: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
})
