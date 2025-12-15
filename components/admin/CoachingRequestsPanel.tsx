/**
 * Coaching Requests Panel
 *
 * Admin panel for managing Free First Win coaching session requests
 * Displays list of requests with filtering, search, and assignment capabilities
 */

import React, { useState, useEffect } from 'react'
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../../lib/supabase'
import CoachingRequestDetailModal from './CoachingRequestDetailModal'
import ds from '../../styles/design-system'

interface CoachingRequest {
  id: string
  first_name: string
  contact_method: string
  status: string
  assigned_coach_id?: string
  primary_focus: string
  created_at: string
  coach_name?: string
}

interface Stats {
  total: number
  pending: number
  assignedToday: number
  completedThisWeek: number
}

export default function CoachingRequestsPanel() {
  const [requests, setRequests] = useState<CoachingRequest[]>([])
  const [filteredRequests, setFilteredRequests] = useState<CoachingRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<Stats>({ total: 0, pending: 0, assignedToday: 0, completedThisWeek: 0 })

  // Filters
  const [statusFilter, setStatusFilter] = useState('all')
  const [searchText, setSearchText] = useState('')
  const [showStatusDropdown, setShowStatusDropdown] = useState(false)

  // Detail modal
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null)
  const [showDetailModal, setShowDetailModal] = useState(false)

  // Pagination
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [currentPage, setCurrentPage] = useState(1)

  useEffect(() => {
    fetchRequests()
  }, [])

  useEffect(() => {
    applyFilters()
  }, [requests, statusFilter, searchText])

  const fetchRequests = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .from('coaching_session_requests')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error

      // Fetch coach names for assigned coaches
      const requestsWithCoaches = await Promise.all(
        (data || []).map(async (req: any) => {
          if (req.assigned_coach_id) {
            const { data: coachData } = await supabase
              .from('profiles')
              .select('first_name, last_name')
              .eq('id', req.assigned_coach_id)
              .single()

            return {
              ...req,
              coach_name: coachData ? `${coachData.first_name} ${coachData.last_name}` : null,
            }
          }
          return { ...req, coach_name: null }
        })
      )

      setRequests(requestsWithCoaches)
      calculateStats(requestsWithCoaches)
    } catch (error) {
      console.error('Error fetching coaching requests:', error)
    } finally {
      setLoading(false)
    }
  }

  const calculateStats = (requests: CoachingRequest[]) => {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)

    const stats = {
      total: requests.length,
      pending: requests.filter(r => r.status === 'pending').length,
      assignedToday: requests.filter(r => {
        if (!r.assigned_coach_id) return false
        const assignedDate = new Date(r.created_at)
        return assignedDate >= today
      }).length,
      completedThisWeek: requests.filter(r => {
        if (r.status !== 'completed') return false
        const completedDate = new Date(r.created_at)
        return completedDate >= weekAgo
      }).length,
    }

    setStats(stats)
  }

  const applyFilters = () => {
    let filtered = [...requests]

    // Status filter
    if (statusFilter !== 'all') {
      filtered = filtered.filter(r => r.status === statusFilter)
    }

    // Search filter
    if (searchText.trim()) {
      const search = searchText.toLowerCase()
      filtered = filtered.filter(r =>
        r.first_name.toLowerCase().includes(search) ||
        r.primary_focus.toLowerCase().includes(search) ||
        (r.coach_name && r.coach_name.toLowerCase().includes(search))
      )
    }

    setFilteredRequests(filtered)
    setCurrentPage(1) // Reset to first page when filters change
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return ds.colors.warning.main
      case 'contacted': return ds.colors.primary.main
      case 'scheduled': return ds.colors.success.light
      case 'completed': return ds.colors.success.main
      case 'cancelled': return ds.colors.error.main
      default: return ds.colors.text.secondary
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const handleRowPress = (requestId: string) => {
    setSelectedRequestId(requestId)
    setShowDetailModal(true)
  }

  // Pagination calculations
  const totalPages = Math.ceil(filteredRequests.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const paginatedRequests = filteredRequests.slice(startIndex, endIndex)

  const statusOptions = [
    { value: 'all', label: 'All Status' },
    { value: 'pending', label: 'Pending' },
    { value: 'contacted', label: 'Contacted' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ]

  return (
    <View style={styles.container}>
      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{stats.total}</Text>
          <Text style={styles.statLabel}>Total Requests</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: ds.colors.warning.main }]}>{stats.pending}</Text>
          <Text style={styles.statLabel}>Pending</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: ds.colors.primary.main }]}>{stats.assignedToday}</Text>
          <Text style={styles.statLabel}>Assigned Today</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={[styles.statValue, { color: ds.colors.success.main }]}>{stats.completedThisWeek}</Text>
          <Text style={styles.statLabel}>Completed (7d)</Text>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filtersContainer}>
        {/* Status Filter */}
        <View style={styles.filterItem}>
          <Text style={styles.filterLabel}>Status</Text>
          <View style={styles.dropdownContainer}>
            <TouchableOpacity
              style={styles.dropdownTrigger}
              onPress={() => setShowStatusDropdown(!showStatusDropdown)}
            >
              <Text style={styles.dropdownText}>
                {statusOptions.find(o => o.value === statusFilter)?.label}
              </Text>
              <Ionicons name="chevron-down" size={16} color={ds.colors.text.secondary} />
            </TouchableOpacity>

            {showStatusDropdown && (
              <View style={styles.dropdownOptions}>
                {statusOptions.map((option, index) => (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.dropdownOption,
                      index === statusOptions.length - 1 && styles.dropdownOptionLast,
                    ]}
                    onPress={() => {
                      setStatusFilter(option.value)
                      setShowStatusDropdown(false)
                    }}
                  >
                    <Text style={styles.dropdownOptionText}>{option.label}</Text>
                    {statusFilter === option.value && (
                      <Ionicons name="checkmark" size={16} color={ds.colors.primary.main} />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Search */}
        <View style={[styles.filterItem, styles.searchContainer]}>
          <Ionicons name="search-outline" size={16} color={ds.colors.text.secondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or focus..."
            placeholderTextColor={ds.colors.text.tertiary}
            value={searchText}
            onChangeText={setSearchText}
          />
        </View>

        {/* Refresh Button */}
        <TouchableOpacity style={styles.refreshButton} onPress={fetchRequests} disabled={loading}>
          <Ionicons name="refresh-outline" size={20} color={ds.colors.primary.main} />
        </TouchableOpacity>
      </View>

      {/* Requests Table */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={ds.colors.primary.main} />
          <Text style={styles.loadingText}>Loading requests...</Text>
        </View>
      ) : filteredRequests.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="folder-open-outline" size={48} color={ds.colors.text.tertiary} />
          <Text style={styles.emptyText}>
            {searchText || statusFilter !== 'all' ? 'No requests match your filters' : 'No coaching requests yet'}
          </Text>
        </View>
      ) : (
        <>
          <ScrollView style={styles.tableContainer}>
            <View style={styles.table}>
              {/* Table Header */}
              <View style={styles.tableHeader}>
                <Text style={[styles.tableHeaderText, styles.colName]}>Requester</Text>
                <Text style={[styles.tableHeaderText, styles.colContact]}>Contact</Text>
                <Text style={[styles.tableHeaderText, styles.colDate]}>Submitted</Text>
                <Text style={[styles.tableHeaderText, styles.colStatus]}>Status</Text>
                <Text style={[styles.tableHeaderText, styles.colCoach]}>Coach</Text>
                <Text style={[styles.tableHeaderText, styles.colFocus]}>Focus</Text>
              </View>

              {/* Table Rows */}
              {paginatedRequests.map((request, index) => (
                <TouchableOpacity
                  key={request.id}
                  style={[styles.tableRow, index % 2 === 0 && styles.tableRowEven]}
                  onPress={() => handleRowPress(request.id)}
                >
                  <Text style={[styles.tableCell, styles.colName]} numberOfLines={1}>
                    {request.first_name}
                  </Text>
                  <View style={[styles.tableCell, styles.colContact]}>
                    <Ionicons
                      name={
                        request.contact_method === 'email' ? 'mail-outline' :
                        request.contact_method === 'text' ? 'chatbubble-outline' :
                        'call-outline'
                      }
                      size={16}
                      color={ds.colors.text.secondary}
                    />
                  </View>
                  <Text style={[styles.tableCell, styles.colDate]} numberOfLines={1}>
                    {formatDate(request.created_at)}
                  </Text>
                  <View style={[styles.tableCell, styles.colStatus]}>
                    <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(request.status)}20` }]}>
                      <View style={[styles.statusDot, { backgroundColor: getStatusColor(request.status) }]} />
                      <Text style={[styles.statusText, { color: getStatusColor(request.status) }]}>
                        {request.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.tableCell, styles.colCoach]} numberOfLines={1}>
                    {request.coach_name || '--'}
                  </Text>
                  <Text style={[styles.tableCell, styles.colFocus]} numberOfLines={2}>
                    {request.primary_focus}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Pagination */}
          {totalPages > 1 && (
            <View style={styles.paginationContainer}>
              <TouchableOpacity
                style={[styles.paginationButton, currentPage === 1 && styles.paginationButtonDisabled]}
                onPress={() => setCurrentPage(currentPage - 1)}
                disabled={currentPage === 1}
              >
                <Ionicons name="chevron-back" size={16} color={ds.colors.text.secondary} />
              </TouchableOpacity>

              <Text style={styles.paginationText}>
                Page {currentPage} of {totalPages} ({filteredRequests.length} total)
              </Text>

              <TouchableOpacity
                style={[styles.paginationButton, currentPage === totalPages && styles.paginationButtonDisabled]}
                onPress={() => setCurrentPage(currentPage + 1)}
                disabled={currentPage === totalPages}
              >
                <Ionicons name="chevron-forward" size={16} color={ds.colors.text.secondary} />
              </TouchableOpacity>
            </View>
          )}
        </>
      )}

      {/* Detail Modal */}
      {selectedRequestId && (
        <CoachingRequestDetailModal
          visible={showDetailModal}
          onClose={() => {
            setShowDetailModal(false)
            setSelectedRequestId(null)
          }}
          requestId={selectedRequestId}
          onUpdate={fetchRequests}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: ds.spacing[6],
  },
  statsContainer: {
    flexDirection: 'row',
    gap: ds.spacing[4],
    marginBottom: ds.spacing[6],
    flexWrap: 'wrap',
  },
  statCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: ds.colors.background.secondary,
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    borderLeftWidth: 3,
    borderLeftColor: ds.colors.primary.main,
  },
  statValue: {
    fontSize: 32,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[1],
  },
  statLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  filtersContainer: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[4],
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  filterItem: {
    gap: ds.spacing[2],
  },
  filterLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.secondary,
  },
  dropdownContainer: {
    position: 'relative',
    zIndex: 100,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[2],
    paddingHorizontal: ds.spacing[3],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    minWidth: 150,
  },
  dropdownText: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  dropdownOptions: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    marginTop: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 5,
    zIndex: 101,
  },
  dropdownOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: ds.spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  dropdownOptionLast: {
    borderBottomWidth: 0,
  },
  dropdownOptionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
  },
  searchInput: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  refreshButton: {
    padding: ds.spacing[2],
    backgroundColor: ds.colors.background.secondary,
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ds.spacing[8],
  },
  loadingText: {
    marginTop: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ds.spacing[8],
  },
  emptyText: {
    marginTop: ds.spacing[4],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
  },
  tableContainer: {
    flex: 1,
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    backgroundColor: '#FFFFFF',
  },
  table: {
    minWidth: '100%',
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: ds.colors.neutral[100],
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    borderBottomWidth: 2,
    borderBottomColor: ds.colors.neutral[200],
  },
  tableHeaderText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  tableRowEven: {
    backgroundColor: ds.colors.neutral[50],
  },
  tableCell: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
  },
  colName: {
    flex: 1.5,
    fontWeight: ds.typography.fontWeight.medium,
  },
  colContact: {
    width: 60,
    alignItems: 'center',
  },
  colDate: {
    flex: 1.2,
  },
  colStatus: {
    flex: 1.2,
  },
  colCoach: {
    flex: 1.5,
  },
  colFocus: {
    flex: 2,
    color: ds.colors.text.secondary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: ds.spacing[2],
    paddingVertical: 4,
    borderRadius: ds.borderRadius.full,
    gap: 4,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.medium,
    textTransform: 'capitalize',
  },
  paginationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[4],
    paddingVertical: ds.spacing[4],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  paginationButton: {
    padding: ds.spacing[2],
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.background.secondary,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  paginationButtonDisabled: {
    opacity: 0.3,
  },
  paginationText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
})
