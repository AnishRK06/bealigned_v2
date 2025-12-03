import React, { useState, useEffect } from 'react'
import { View, Text, ScrollView, Pressable, StyleSheet, TextInput, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'
import ReflectionDetailModal from './ReflectionDetailModal'
import { anonymizeReflections } from '../../lib/anonymization'

interface ReflectionListItem {
  id: string
  user_name: string
  user_email: string
  status: string
  start_phase: string
  end_phase: string
  duration_minutes: number
  created_at: string
  flags: string[]
  hasUserMessages: boolean
  is_admin: boolean
  is_testing_user: boolean
}

interface Stats {
  today: number
  thisWeek: number
  avgDuration: number
  completionRate: number
  deepThinkCount: number
  loopCount: number
  stuckCount: number
  abandonedCount: number
}

export default function ReflectionReviewPanel() {
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<Stats>({
    today: 0,
    thisWeek: 0,
    avgDuration: 0,
    completionRate: 0,
    deepThinkCount: 0,
    loopCount: 0,
    stuckCount: 0,
    abandonedCount: 0,
  })
  const [reflections, setReflections] = useState<ReflectionListItem[]>([])
  const [filteredReflections, setFilteredReflections] = useState<ReflectionListItem[]>([])
  const [selectedReflectionId, setSelectedReflectionId] = useState<string | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)

  // Filters
  const [dateFilter, setDateFilter] = useState('30days')
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [excludeAdmins, setExcludeAdmins] = useState(true) // Exclude admins by default
  const [excludeTestUsers, setExcludeTestUsers] = useState(true) // Exclude test users by default
  const [anonymizeUsers, setAnonymizeUsers] = useState(true) // Anonymize by default (loaded from system setting)

  // Pagination
  const [perPage, setPerPage] = useState(25)
  const [currentPage, setCurrentPage] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  useEffect(() => {
    loadReflectionData()
  }, [dateFilter, statusFilter, excludeAdmins, excludeTestUsers, perPage, currentPage])

  useEffect(() => {
    applyFilters()
  }, [reflections, searchQuery, statusFilter])

  // Load anonymization setting from system settings
  useEffect(() => {
    const loadAnonymizationSetting = async () => {
      try {
        const { data, error } = await supabase
          .from('system_settings')
          .select('setting_value')
          .eq('setting_key', 'anonymize_reflection_history')
          .single()

        if (!error && data?.setting_value) {
          setAnonymizeUsers(data.setting_value.enabled ?? true)
        }
      } catch (error) {
        console.error('Error loading anonymization setting:', error)
        // Default to true (anonymized) on error for privacy
        setAnonymizeUsers(true)
      }
    }

    loadAnonymizationSetting()
  }, [])

  const getPhaseNumber = (metadata: any): number | null => {
    // First, check if next_phase is available (most reliable - already numeric)
    if (metadata?.next_phase) {
      return parseInt(metadata.next_phase)
    }

    // Second, check if phase is already numeric
    if (metadata?.phase && !isNaN(parseInt(metadata.phase))) {
      return parseInt(metadata.phase)
    }

    // Finally, map text phase names to numbers as fallback
    const phaseText = metadata?.phase?.toUpperCase()
    const phaseMap: Record<string, number> = {
      "LET'S NAME IT": 1,
      "ISSUE": 1,
      "WHAT'S BENEATH THAT": 2,
      "WHAT'S BENEATH THAT?": 2,
      "FEELINGS": 2,
      "YOUR WHY": 3,
      "WHY": 3,
      "STEP INTO YOUR CO-PARENT'S SHOES": 4,
      "SEE THROUGH YOUR CHILD'S EYES": 5,
      "EXPLORE ALIGNED OPTIONS": 6,
      "OPTIONS": 6,
      "CHOOSE + COMMUNICATE": 7,
      "MESSAGE": 7,
    }

    return phaseText && phaseMap[phaseText] ? phaseMap[phaseText] : null
  }

  const loadReflectionData = async () => {
    setLoading(true)
    try {
      // Get date ranges
      const now = new Date()
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000)
      const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      const monthStart = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

      // First, get list of valid owner_ids based on admin/test user filters
      let validOwnerIds: string[] | null = null
      if (excludeAdmins || excludeTestUsers) {
        let profilesQuery = supabase
          .from('profiles')
          .select('id')

        // Build filters for profiles
        const profileFilters: string[] = []
        if (excludeAdmins) {
          profileFilters.push('user_type.is.null,user_type.neq.admin')
        }
        if (excludeTestUsers) {
          profileFilters.push('is_testing_user.eq.false')
        }

        // Apply profile filters
        if (profileFilters.length > 0) {
          // Combine filters with AND logic
          for (const filter of profileFilters) {
            if (filter.includes('user_type')) {
              profilesQuery = profilesQuery.or(filter)
            } else {
              profilesQuery = profilesQuery.eq('is_testing_user', false)
            }
          }
        }

        const { data: validProfiles } = await profilesQuery
        validOwnerIds = validProfiles?.map(p => p.id) || []

        // If no valid owners after filtering, return empty results
        if (validOwnerIds.length === 0) {
          setTotalCount(0)
          setReflections([])
          setLoading(false)
          return
        }
      }

      // Build sessions query with filters
      let query = supabase
        .from('reflection_sessions')
        .select('id, status, created_at, completed_at, owner_id', { count: 'exact' })

      // Apply owner_id filter if admin/test exclusion is active
      if (validOwnerIds) {
        query = query.in('owner_id', validOwnerIds)
      }

      // Apply date filter
      if (dateFilter === 'today') {
        query = query.gte('created_at', todayStart.toISOString())
      } else if (dateFilter === 'yesterday') {
        query = query.gte('created_at', yesterdayStart.toISOString()).lt('created_at', todayStart.toISOString())
      } else if (dateFilter === '7days') {
        query = query.gte('created_at', weekStart.toISOString())
      } else if (dateFilter === '30days') {
        query = query.gte('created_at', monthStart.toISOString())
      }
      // 'all' = no date filter

      // Apply status filter
      if (statusFilter === 'completed') {
        query = query.eq('status', 'completed')
      } else if (statusFilter === 'in_progress') {
        query = query.eq('status', 'in_progress')
      }
      // 'flagged' handled client-side, 'all' = no status filter

      // Apply pagination
      const offset = (currentPage - 1) * perPage
      query = query
        .order('created_at', { ascending: false })
        .range(offset, offset + perPage - 1)

      // Execute query
      const { data: sessionsData, error: sessionsError, count: totalCount } = await query

      if (sessionsError) {
        console.error('Error loading sessions:', sessionsError)
        console.error('Error details:', JSON.stringify(sessionsError, null, 2))
        throw sessionsError
      }

      // Set total count for pagination
      setTotalCount(totalCount || 0)

      // Load profiles separately (couldn't use JOIN due to foreign key relationship not found in schema cache)
      const ownerIds = [...new Set(sessionsData?.map(s => s.owner_id).filter(Boolean) || [])]
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, user_type, is_testing_user')
        .in('id', ownerIds)

      // Map profiles to sessions
      const profilesMap = new Map(profilesData?.map(p => [p.id, p]) || [])
      const sessionsWithProfiles = sessionsData?.map(session => ({
        ...session,
        profiles: profilesMap.get(session.owner_id)
      }))

      // Handle empty data
      if (!sessionsWithProfiles || sessionsWithProfiles.length === 0) {
        console.log('No sessions found in database')
        setStats({
          today: 0,
          thisWeek: 0,
          avgDuration: 0,
          completionRate: 0,
          deepThinkCount: 0,
          loopCount: 0,
          stuckCount: 0,
          abandonedCount: 0,
        })
        setReflections([])
        setLoading(false)
        return
      }

      // Load conversation traces for phase info
      const sessionIds = sessionsWithProfiles.map(s => s.id)
      const { data: tracesData } = await supabase
        .from('conversation_traces')
        .select('session_id, phase, reprompt_count, created_at')
        .in('session_id', sessionIds)
        .order('created_at', { ascending: true })

      // Load messages for sessions without traces (newer chat system)
      // Note: Supabase has a 1000 row limit, fetch in batches
      let messagesData = []
      const batchSize = 1000
      let messagesOffset = 0
      let hasMore = true

      while (hasMore) {
        const { data: batch, error: messagesError } = await supabase
          .from('reflection_messages')
          .select('session_id, role, metadata, created_at')
          .in('session_id', sessionIds)
          .order('created_at', { ascending: true })
          .range(messagesOffset, messagesOffset + batchSize - 1)

        if (messagesError) {
          console.error('❌ Error loading messages batch:', messagesError)
          break
        }

        if (batch && batch.length > 0) {
          messagesData = [...messagesData, ...batch]
          messagesOffset += batchSize
          hasMore = batch.length === batchSize
        } else {
          hasMore = false
        }
      }


      // Load Deep Think queue
      const { data: deepThinkData } = await supabase
        .from('aligned_insights_queue')
        .select('session_id')
        .in('session_id', sessionIds)

      const deepThinkSessions = new Set(deepThinkData?.map(d => d.session_id) || [])

      // Process reflections
      const processedReflections: ReflectionListItem[] = sessionsWithProfiles.map(session => {
        const sessionTraces = tracesData?.filter(t => t.session_id === session.id) || []

        // Determine phase progression from traces or messages
        let startPhase = 'Unknown'
        let endPhase = 'Unknown'

        // Get session messages for both phase detection and duration calculation
        const sessionMessages = messagesData?.filter(m => m.session_id === session.id) || []

        // Check if session has any user messages (exclude auto-generated sessions with no interaction)
        const hasUserMessages = sessionMessages.some(m => m.role === 'user')

        if (sessionTraces.length > 0) {
          // Use conversation traces (older system)
          startPhase = sessionTraces[0].phase
          endPhase = sessionTraces[sessionTraces.length - 1].phase
        } else {
          // Use messages metadata (newer system)
          // Filter for messages with either phase or next_phase
          const messagesWithPhase = sessionMessages.filter(m =>
            m.metadata?.phase || m.metadata?.next_phase
          )

          if (messagesWithPhase.length > 0) {
            // Get starting phase - convert to number
            const firstMessage = messagesWithPhase[0]
            const firstPhaseNum = getPhaseNumber(firstMessage.metadata)

            // Get ending phase from last message - convert to number
            const lastMessage = messagesWithPhase[messagesWithPhase.length - 1]
            const lastPhaseNum = getPhaseNumber(lastMessage.metadata)

            startPhase = firstPhaseNum ? `Phase ${firstPhaseNum}` : 'Unknown'
            endPhase = lastPhaseNum ? `Phase ${lastPhaseNum}` : 'Unknown'
          }
        }

        // Calculate duration using last message timestamp for in-progress sessions
        const lastMessageTime = sessionMessages.length > 0
          ? new Date(sessionMessages[sessionMessages.length - 1].created_at).getTime()
          : new Date().getTime()

        const duration = session.completed_at
          ? (new Date(session.completed_at).getTime() - new Date(session.created_at).getTime()) / 1000 / 60
          : (lastMessageTime - new Date(session.created_at).getTime()) / 1000 / 60

        // Detect flags
        const flags: string[] = []

        // Deep Think
        if (deepThinkSessions.has(session.id)) {
          flags.push('deep_think')
        }

        // Loop and Stuck detection
        if (sessionTraces.length > 0) {
          // Use traces (older system)
          const hasLoop = sessionTraces.some(t => t.reprompt_count >= 3)
          if (hasLoop) {
            flags.push('loop')
          }

          const phaseCounts: Record<string, number> = {}
          sessionTraces.forEach(t => {
            phaseCounts[t.phase] = (phaseCounts[t.phase] || 0) + 1
          })
          const isStuck = Object.values(phaseCounts).some(count => count >= 5)
          if (isStuck) {
            flags.push('stuck')
          }
        } else {
          // Use messages (newer system)
          const sessionMessages = messagesData?.filter(m => m.session_id === session.id) || []
          const messagesWithPhase = sessionMessages.filter(m => m.metadata?.phase)

          // Check for stuck - count messages in same phase
          const phaseCounts: Record<number, number> = {}
          messagesWithPhase.forEach(m => {
            const phase = m.metadata.phase
            phaseCounts[phase] = (phaseCounts[phase] || 0) + 1
          })
          const isStuck = Object.values(phaseCounts).some(count => count >= 10)
          if (isStuck) {
            flags.push('stuck')
          }

          // Check for loop - phase not advancing for many turns
          if (messagesWithPhase.length >= 6) {
            const recentMessages = messagesWithPhase.slice(-6)
            const noAdvancement = recentMessages.every(m => m.metadata.phase_advanced === false)
            if (noAdvancement) {
              flags.push('loop')
            }
          }
        }

        // Abandoned
        if (session.status !== 'completed' && duration < 5) {
          flags.push('abandoned')
        }

        return {
          id: session.id,
          user_name: `${session.profiles?.first_name || ''} ${session.profiles?.last_name || ''}`.trim() || 'Unknown',
          user_email: session.profiles?.email || 'unknown@example.com',
          status: session.status,
          start_phase: startPhase,
          end_phase: endPhase,
          duration_minutes: Math.round(duration),
          created_at: session.created_at,
          flags,
          hasUserMessages, // Track if session has user interaction
          is_admin: session.profiles?.user_type === 'admin',
          is_testing_user: session.profiles?.is_testing_user || false,
        }
      })

      const processedReflectionsFiltered = processedReflections.filter(reflection => reflection.hasUserMessages)

      // Calculate stats
      const todaySessions = processedReflectionsFiltered.filter(r =>
        new Date(r.created_at) >= todayStart
      )
      const weekSessions = processedReflectionsFiltered.filter(r =>
        new Date(r.created_at) >= weekStart
      )

      const completedSessions = processedReflectionsFiltered.filter(r => r.status === 'completed')
      const avgDuration = completedSessions.length > 0
        ? completedSessions.reduce((sum, r) => sum + r.duration_minutes, 0) / completedSessions.length
        : 0

      const newStats: Stats = {
        today: todaySessions.length,
        thisWeek: weekSessions.length,
        avgDuration: Math.round(avgDuration),
        completionRate: processedReflectionsFiltered.length > 0
          ? Math.round((completedSessions.length / processedReflectionsFiltered.length) * 100)
          : 0,
        deepThinkCount: processedReflectionsFiltered.filter(r => r.flags.includes('deep_think')).length,
        loopCount: processedReflectionsFiltered.filter(r => r.flags.includes('loop')).length,
        stuckCount: processedReflectionsFiltered.filter(r => r.flags.includes('stuck')).length,
        abandonedCount: processedReflectionsFiltered.filter(r => r.flags.includes('abandoned')).length,
      }

      setStats(newStats)
      setReflections(processedReflectionsFiltered)
    } catch (error) {
      console.error('Error loading reflection data:', error)
    } finally {
      setLoading(false)
    }
  }

  const applyFilters = () => {
    let filtered = [...reflections]

    // Flagged status filter (handled client-side since it requires flag array check)
    if (statusFilter === 'flagged') {
      filtered = filtered.filter(r => r.flags.length > 0)
    }

    // Search filter (client-side for now - could move to DB in future)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(r =>
        r.user_name.toLowerCase().includes(query) ||
        r.user_email.toLowerCase().includes(query)
      )
    }

    setFilteredReflections(filtered)
  }

  // Pagination helper functions
  const getTotalPages = () => {
    return Math.ceil(totalCount / perPage)
  }

  const getDisplayRange = () => {
    const start = (currentPage - 1) * perPage + 1
    const end = Math.min(currentPage * perPage, totalCount)
    return { start, end }
  }

  const handleNextPage = () => {
    if (currentPage < getTotalPages()) {
      setCurrentPage(currentPage + 1)
    }
  }

  const handlePrevPage = () => {
    if (currentPage > 1) {
      setCurrentPage(currentPage - 1)
    }
  }

  const handlePerPageChange = (newPerPage: number) => {
    setPerPage(newPerPage)
    setCurrentPage(1) // Reset to first page when changing per-page value
  }

  const getFlagIcon = (flags: string[], status: string) => {
    if (flags.includes('deep_think')) return '🔴'
    if (flags.includes('loop')) return '🟡'
    if (flags.includes('stuck')) return '🟠'
    if (flags.includes('abandoned')) return '⚪'
    return status === 'completed' ? '✅' : '🔵'
  }

  const getFlagLabel = (flags: string[], status: string) => {
    if (flags.includes('deep_think')) return 'Deep Think'
    if (flags.includes('loop')) return 'Loop'
    if (flags.includes('stuck')) return 'Stuck'
    if (flags.includes('abandoned')) return 'Abandoned'
    return status === 'completed' ? 'Complete' : 'In Progress'
  }

  const formatTimeAgo = (dateString: string) => {
    const now = new Date()
    const date = new Date(dateString)
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMins / 60)
    const diffDays = Math.floor(diffHours / 24)

    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    return `${diffDays}d ago`
  }

  const formatDateTime = (dateString: string) => {
    const date = new Date(dateString)
    const month = (date.getMonth() + 1).toString().padStart(2, '0')
    const day = date.getDate().toString().padStart(2, '0')
    const year = date.getFullYear()

    let hours = date.getHours()
    const minutes = date.getMinutes().toString().padStart(2, '0')
    const ampm = hours >= 12 ? 'PM' : 'AM'
    hours = hours % 12
    hours = hours ? hours : 12 // Convert 0 to 12
    const hoursStr = hours.toString().padStart(2, '0')

    return `${month}/${day}/${year} ${hoursStr}:${minutes} ${ampm}`
  }

  const handleReflectionClick = (reflectionId: string) => {
    setSelectedReflectionId(reflectionId)
    setShowDetailModal(true)
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTextContainer}>
          <Text style={styles.title}>Reflection Review</Text>
          <Text style={styles.subtitle}>Monitor reflection quality, detect issues, and track user engagement patterns</Text>
        </View>
        <Pressable style={styles.refreshButton} onPress={loadReflectionData}>
          <Ionicons name="refresh" size={20} color={ds.colors.primary.main} />
          <Text style={styles.refreshText}>Refresh</Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={ds.colors.primary.main} />
          <Text style={styles.loadingText}>Loading reflections...</Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          {/* Quick Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.today}</Text>
              <Text style={styles.statLabel}>Today</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.thisWeek}</Text>
              <Text style={styles.statLabel}>This Week</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.avgDuration}m</Text>
              <Text style={styles.statLabel}>Avg Length</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statValue}>{stats.completionRate}%</Text>
              <Text style={styles.statLabel}>Complete</Text>
            </View>
          </View>

          {/* Alerts & Flags */}
          <View style={styles.alertsContainer}>
            <Text style={styles.sectionTitle}>Alerts & Flags</Text>
            <View style={styles.alertsGrid}>
              <View style={styles.alertCard}>
                <View style={styles.alertIconContainer}>
                  <Ionicons name="alert-circle" size={24} color="#EF4444" />
                </View>
                <Text style={styles.alertCount}>{stats.deepThinkCount}</Text>
                <Text style={styles.alertLabel}>Deep Think Triggers</Text>
              </View>
              <View style={styles.alertCard}>
                <View style={styles.alertIconContainer}>
                  <Ionicons name="repeat" size={24} color="#F59E0B" />
                </View>
                <Text style={styles.alertCount}>{stats.loopCount}</Text>
                <Text style={styles.alertLabel}>Loop Detections</Text>
              </View>
              <View style={styles.alertCard}>
                <View style={styles.alertIconContainer}>
                  <Ionicons name="pause-circle" size={24} color="#F97316" />
                </View>
                <Text style={styles.alertCount}>{stats.stuckCount}</Text>
                <Text style={styles.alertLabel}>Phase Stuck</Text>
              </View>
              <View style={styles.alertCard}>
                <View style={styles.alertIconContainer}>
                  <Ionicons name="close-circle" size={24} color="#9CA3AF" />
                </View>
                <Text style={styles.alertCount}>{stats.abandonedCount}</Text>
                <Text style={styles.alertLabel}>Abandoned Early</Text>
              </View>
            </View>
          </View>

          {/* Filters */}
          <View style={styles.filtersContainer}>
            <View style={styles.filterRow}>
              {/* Date Filter */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Period:</Text>
                <View style={styles.filterButtons}>
                  {['today', 'yesterday', '7days', '30days', 'all'].map(filter => (
                    <Pressable
                      key={filter}
                      style={[
                        styles.filterButton,
                        dateFilter === filter && styles.filterButtonActive
                      ]}
                      onPress={() => setDateFilter(filter)}
                    >
                      <Text style={[
                        styles.filterButtonText,
                        dateFilter === filter && styles.filterButtonTextActive
                      ]}>
                        {filter === '7days' ? '7 Days' : filter === '30days' ? '30 Days' : filter.charAt(0).toUpperCase() + filter.slice(1)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Status Filter */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Status:</Text>
                <View style={styles.filterButtons}>
                  {['all', 'completed', 'in_progress', 'flagged'].map(filter => (
                    <Pressable
                      key={filter}
                      style={[
                        styles.filterButton,
                        statusFilter === filter && styles.filterButtonActive
                      ]}
                      onPress={() => setStatusFilter(filter)}
                    >
                      <Text style={[
                        styles.filterButtonText,
                        statusFilter === filter && styles.filterButtonTextActive
                      ]}>
                        {filter.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* Per Page Selector */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Show:</Text>
                <View style={styles.filterButtons}>
                  {[10, 25, 50, 100].map(count => (
                    <Pressable
                      key={count}
                      style={[
                        styles.filterButton,
                        perPage === count && styles.filterButtonActive
                      ]}
                      onPress={() => handlePerPageChange(count)}
                    >
                      <Text style={[
                        styles.filterButtonText,
                        perPage === count && styles.filterButtonTextActive
                      ]}>
                        {count}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>

            {/* Search */}
            <View style={styles.searchContainer}>
              <Ionicons name="search" size={20} color={ds.colors.text.tertiary} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search by user name or email..."
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            {/* Exclude Admins Toggle */}
            <Pressable
              style={styles.excludeAdminToggle}
              onPress={() => setExcludeAdmins(!excludeAdmins)}
            >
              <View style={styles.checkboxContainer}>
                <Ionicons
                  name={excludeAdmins ? "checkbox" : "square-outline"}
                  size={24}
                  color={excludeAdmins ? ds.colors.primary.main : ds.colors.text.tertiary}
                />
                <Text style={styles.checkboxLabel}>Exclude admin reflections</Text>
              </View>
            </Pressable>

            {/* Exclude Test Users Toggle */}
            <Pressable
              style={styles.excludeAdminToggle}
              onPress={() => setExcludeTestUsers(!excludeTestUsers)}
            >
              <View style={styles.checkboxContainer}>
                <Ionicons
                  name={excludeTestUsers ? "checkbox" : "square-outline"}
                  size={24}
                  color={excludeTestUsers ? ds.colors.primary.main : ds.colors.text.tertiary}
                />
                <Text style={styles.checkboxLabel}>Exclude test reflections</Text>
              </View>
            </Pressable>

            {/* Anonymize Users Toggle */}
            <Pressable
              style={styles.excludeAdminToggle}
              onPress={() => setAnonymizeUsers(!anonymizeUsers)}
            >
              <View style={styles.checkboxContainer}>
                <Ionicons
                  name={anonymizeUsers ? "eye-off" : "eye"}
                  size={24}
                  color={anonymizeUsers ? ds.colors.primary.main : ds.colors.text.tertiary}
                />
                <Text style={styles.checkboxLabel}>
                  {anonymizeUsers ? 'User info anonymized' : 'Show user names'}
                </Text>
              </View>
            </Pressable>
          </View>

          {/* Reflections List */}
          <View style={styles.listContainer}>
            <View style={styles.listHeader}>
              <Text style={styles.sectionTitle}>
                Recent Reflections
              </Text>

              {/* Pagination Controls */}
              {totalCount > 0 && (
                <View style={styles.paginationContainer}>
                  <Text style={styles.paginationInfo}>
                    Showing {getDisplayRange().start}-{getDisplayRange().end} of {totalCount}
                  </Text>
                  <View style={styles.paginationButtons}>
                    <Pressable
                      style={[
                        styles.paginationButton,
                        currentPage === 1 && styles.paginationButtonDisabled
                      ]}
                      onPress={handlePrevPage}
                      disabled={currentPage === 1}
                    >
                      <Ionicons
                        name="chevron-back"
                        size={20}
                        color={currentPage === 1 ? ds.colors.text.tertiary : ds.colors.primary.main}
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
                        currentPage === getTotalPages() && styles.paginationButtonDisabled
                      ]}
                      onPress={handleNextPage}
                      disabled={currentPage === getTotalPages()}
                    >
                      <Text style={[
                        styles.paginationButtonText,
                        currentPage === getTotalPages() && styles.paginationButtonTextDisabled
                      ]}>
                        Next
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={20}
                        color={currentPage === getTotalPages() ? ds.colors.text.tertiary : ds.colors.primary.main}
                      />
                    </Pressable>
                  </View>
                </View>
              )}
            </View>

            {filteredReflections.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="document-text-outline" size={48} color={ds.colors.text.tertiary} />
                <Text style={styles.emptyText}>No reflections found</Text>
              </View>
            ) : (
              anonymizeReflections(filteredReflections, anonymizeUsers).map(reflection => (
                <Pressable
                  key={reflection.id}
                  style={styles.reflectionItem}
                  onPress={() => handleReflectionClick(reflection.id)}
                >
                  <View style={styles.reflectionHeader}>
                    <Text style={styles.flagEmoji}>{getFlagIcon(reflection.flags, reflection.status)}</Text>
                    <View style={styles.reflectionInfo}>
                      <Text style={styles.reflectionFlag}>{getFlagLabel(reflection.flags, reflection.status)}</Text>
                      <Text style={styles.reflectionUser}>{reflection.user_name}</Text>
                    </View>
                  </View>

                  <View style={styles.reflectionDetails}>
                    <Text style={styles.reflectionPhase}>
                      {reflection.start_phase} → {reflection.end_phase}
                    </Text>
                    <Text style={styles.reflectionDuration}>{reflection.duration_minutes}m</Text>
                    <Text style={styles.reflectionTime}>{formatTimeAgo(reflection.created_at)}</Text>
                    <Text style={styles.reflectionDateTime}>{formatDateTime(reflection.created_at)}</Text>
                  </View>

                  <Ionicons name="chevron-forward" size={20} color={ds.colors.text.tertiary} />
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {/* Detail Modal */}
      <ReflectionDetailModal
        visible={showDetailModal}
        reflectionId={selectedReflectionId}
        anonymized={anonymizeUsers}
        onClose={() => {
          setShowDetailModal(false)
          setSelectedReflectionId(null)
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: ds.spacing[6],
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[6],
  },
  headerTextContainer: {
    flex: 1,
    marginRight: ds.spacing[4],
  },
  title: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  subtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
  },
  refreshText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: ds.spacing[4],
  },
  loadingText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: ds.spacing[4],
    marginBottom: ds.spacing[6],
  },
  statCard: {
    flex: 1,
    backgroundColor: ds.colors.neutral[50],
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    alignItems: 'center',
  },
  statValue: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.primary.main,
    marginBottom: ds.spacing[1],
  },
  statLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  alertsContainer: {
    marginBottom: ds.spacing[6],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[4],
  },
  alertsGrid: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  alertCard: {
    flex: 1,
    minWidth: 180,
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[5],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    alignItems: 'center',
    ...ds.shadows.sm,
  },
  alertIconContainer: {
    marginBottom: ds.spacing[3],
  },
  alertCount: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    marginBottom: ds.spacing[1],
  },
  alertLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
  },
  filtersContainer: {
    marginBottom: ds.spacing[6],
  },
  filterRow: {
    gap: ds.spacing[4],
    marginBottom: ds.spacing[4],
  },
  filterGroup: {
    marginBottom: ds.spacing[3],
  },
  filterLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
    fontWeight: ds.typography.fontWeight.medium,
  },
  filterButtons: {
    flexDirection: 'row',
    gap: ds.spacing[2],
    flexWrap: 'wrap',
  },
  filterButton: {
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.neutral[100],
    borderWidth: 1,
    borderColor: 'transparent',
  },
  filterButtonActive: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  filterButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  filterButtonTextActive: {
    color: '#FFFFFF',
    fontWeight: ds.typography.fontWeight.medium,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.neutral[50],
    padding: ds.spacing[3],
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  searchInput: {
    flex: 1,
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
  },
  excludeAdminToggle: {
    marginTop: ds.spacing[3],
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  checkboxLabel: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontWeight: '500',
  },
  listContainer: {
    marginBottom: ds.spacing[6],
  },
  reflectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ds.spacing[4],
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[3],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  reflectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
    flex: 1,
  },
  flagEmoji: {
    fontSize: 20,
  },
  reflectionInfo: {
    flex: 1,
  },
  reflectionFlag: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    marginBottom: ds.spacing[1],
  },
  reflectionUser: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
  },
  reflectionDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[4],
    marginRight: ds.spacing[3],
  },
  reflectionPhase: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  reflectionDuration: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  reflectionTime: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
  },
  reflectionDateTime: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
  },
  emptyState: {
    alignItems: 'center',
    padding: ds.spacing[8],
  },
  emptyText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    marginTop: ds.spacing[3],
  },
  listHeader: {
    marginBottom: ds.spacing[4],
  },
  paginationContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: ds.spacing[3],
    paddingTop: ds.spacing[3],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  paginationInfo: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  paginationButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[4],
  },
  paginationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: 6,
    backgroundColor: ds.colors.primary.lighter,
  },
  paginationButtonDisabled: {
    backgroundColor: ds.colors.neutral[100],
  },
  paginationButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.primary.main,
  },
  paginationButtonTextDisabled: {
    color: ds.colors.text.tertiary,
  },
  pageIndicator: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
  },
})
