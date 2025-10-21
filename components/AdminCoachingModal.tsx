/**
 * Admin Coaching Modal
 *
 * Allows admins to provide "what you should have said" feedback
 * for any assistant turn and promote it to v3_vector.exemplars
 */

import { View, Text, TextInput, Pressable, Modal, StyleSheet, ScrollView, ActivityIndicator, Alert } from 'react-native'
import { useState } from 'react'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import ds from '../styles/design-system'

interface AdminCoachingModalProps {
  visible: boolean
  onClose: () => void
  message: {
    id: string
    content: string
    role: string
    timestamp: Date
  }
  sessionId: string
  currentPhase: string
}

const PHASE_OPTIONS = [
  { value: 'phase_1', label: 'Phase 1: Name It' },
  { value: 'phase_2', label: 'Phase 2: What\'s Beneath' },
  { value: 'phase_3', label: 'Phase 3: Your Why' },
  { value: 'phase_4', label: 'Phase 4: Co-parent\'s Shoes' },
  { value: 'phase_5', label: 'Phase 5: Child\'s Eyes' },
  { value: 'phase_6', label: 'Phase 6: Aligned Options' },
  { value: 'phase_7', label: 'Phase 7: Express' },
]

const WHY_OPTIONS = [
  'validation',
  'tone-soften',
  'acknowledge-first-step',
  'reduce-judgment',
  'increase-warmth',
  'child-centered',
  'co-creation',
  'containment'
]

export function AdminCoachingModal({
  visible,
  onClose,
  message,
  sessionId,
  currentPhase
}: AdminCoachingModalProps) {
  const [adminReply, setAdminReply] = useState('')
  const [selectedPhase, setSelectedPhase] = useState(currentPhase || 'phase_1')
  const [selectedWhy, setSelectedWhy] = useState('')
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [steward, setSteward] = useState('admin')
  const [note, setNote] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isApproving, setIsApproving] = useState(false)

  const handleTagToggle = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag)
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    )
  }

  const handleSaveProposed = async () => {
    if (!adminReply.trim()) {
      Alert.alert('Error', 'Please provide your suggested reply')
      return
    }

    setIsSaving(true)

    try {
      const { data, error } = await supabase.functions.invoke('create-feedback', {
        body: {
          session_id: sessionId,
          turn_id: parseInt(message.id), // Note: will need proper turn ID
          phase: selectedPhase,
          why: selectedWhy,
          model_reply: typeof message.content === 'string' ? message.content : JSON.stringify(message.content),
          admin_reply: adminReply,
          tags: selectedTags,
          steward,
          note
        }
      })

      if (error) {
        throw error
      }

      Alert.alert('Success', 'Feedback saved as proposed')
      onClose()
      resetForm()

    } catch (error) {
      console.error('Failed to save feedback:', error)
      Alert.alert('Error', 'Failed to save feedback. Please try again.')
    } finally {
      setIsSaving(false)
    }
  }

  const handleApproveAndPromote = async () => {
    if (!adminReply.trim()) {
      Alert.alert('Error', 'Please provide your suggested reply')
      return
    }

    setIsApproving(true)

    try {
      // First create the feedback
      const { data: createData, error: createError } = await supabase.functions.invoke('create-feedback', {
        body: {
          session_id: sessionId,
          turn_id: parseInt(message.id),
          phase: selectedPhase,
          why: selectedWhy,
          model_reply: typeof message.content === 'string' ? message.content : JSON.stringify(message.content),
          admin_reply: adminReply,
          tags: selectedTags,
          steward,
          note
        }
      })

      if (createError) {
        throw createError
      }

      const feedbackId = createData.feedback.id

      // Then immediately approve and promote it
      const { data: approveData, error: approveError } = await supabase.functions.invoke('approve-feedback', {
        body: {
          feedback_id: feedbackId
        }
      })

      if (approveError) {
        throw approveError
      }

      Alert.alert(
        'Success',
        'Feedback approved and promoted to v3 exemplars!\n\nThis will now be used to improve future responses.'
      )
      onClose()
      resetForm()

    } catch (error) {
      console.error('Failed to approve feedback:', error)
      Alert.alert('Error', 'Failed to approve and promote feedback. Please try again.')
    } finally {
      setIsApproving(false)
    }
  }

  const resetForm = () => {
    setAdminReply('')
    setSelectedWhy('')
    setSelectedTags([])
    setSteward('admin')
    setNote('')
  }

  const getContentPreview = (content: any): string => {
    if (typeof content === 'string') {
      return content.length > 200 ? content.substring(0, 200) + '...' : content
    }
    if (content?.summary) {
      return content.summary.length > 200 ? content.summary.substring(0, 200) + '...' : content.summary
    }
    return JSON.stringify(content).substring(0, 200) + '...'
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <ScrollView
            style={styles.scrollContainer}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Ionicons name="school" size={24} color={ds.colors.primary.main} />
                <Text style={styles.headerTitle}>Coach This Reply</Text>
              </View>
              <Pressable onPress={onClose} style={styles.closeButton}>
                <Ionicons name="close" size={24} color={ds.colors.neutral[600]} />
              </Pressable>
            </View>

            {/* Original Reply (Read-only) */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Original Reply</Text>
              <View style={styles.readOnlyBox}>
                <Text style={styles.readOnlyText}>{getContentPreview(message.content)}</Text>
              </View>
            </View>

            {/* What You Would Have Said */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>What You Would Have Said *</Text>
              <TextInput
                style={styles.textArea}
                value={adminReply}
                onChangeText={setAdminReply}
                placeholder="Enter your improved version here..."
                multiline
                numberOfLines={8}
                textAlignVertical="top"
              />
            </View>

            {/* Phase Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Phase</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.phaseScroll}>
                {PHASE_OPTIONS.map((phase) => (
                  <Pressable
                    key={phase.value}
                    style={[
                      styles.phaseOption,
                      selectedPhase === phase.value && styles.phaseOptionSelected
                    ]}
                    onPress={() => setSelectedPhase(phase.value)}
                  >
                    <Text
                      style={[
                        styles.phaseOptionText,
                        selectedPhase === phase.value && styles.phaseOptionTextSelected
                      ]}
                    >
                      {phase.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Why Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Why (Intent)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.phaseScroll}>
                {WHY_OPTIONS.map((why) => (
                  <Pressable
                    key={why}
                    style={[
                      styles.tagChip,
                      selectedWhy === why && styles.tagChipSelected
                    ]}
                    onPress={() => setSelectedWhy(why)}
                  >
                    <Text
                      style={[
                        styles.tagChipText,
                        selectedWhy === why && styles.tagChipTextSelected
                      ]}
                    >
                      {why}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            {/* Tags */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Tags (Optional)</Text>
              <View style={styles.tagContainer}>
                {['tone-soften', 'validation', 'acknowledge-first-step', 'reduce-judgment', 'increase-warmth', 'child-centered', 'co-creation', 'containment'].map((tag) => (
                  <Pressable
                    key={tag}
                    style={[
                      styles.tagChip,
                      selectedTags.includes(tag) && styles.tagChipSelected
                    ]}
                    onPress={() => handleTagToggle(tag)}
                  >
                    <Text
                      style={[
                        styles.tagChipText,
                        selectedTags.includes(tag) && styles.tagChipTextSelected
                      ]}
                    >
                      {tag}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Steward */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Steward</Text>
              <TextInput
                style={styles.input}
                value={steward}
                onChangeText={setSteward}
                placeholder="admin, Trina, etc."
              />
            </View>

            {/* Note */}
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>Note (Optional)</Text>
              <TextInput
                style={styles.textArea}
                value={note}
                onChangeText={setNote}
                placeholder="Any additional context or notes..."
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonContainer}>
              <Pressable
                style={[styles.button, styles.buttonSecondary, isSaving && styles.buttonDisabled]}
                onPress={handleSaveProposed}
                disabled={isSaving || isApproving}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color={ds.colors.primary.main} />
                ) : (
                  <>
                    <Ionicons name="save-outline" size={20} color={ds.colors.primary.main} />
                    <Text style={styles.buttonSecondaryText}>Save as Proposed</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                style={[styles.button, styles.buttonPrimary, isApproving && styles.buttonDisabled]}
                onPress={handleApproveAndPromote}
                disabled={isSaving || isApproving}
              >
                {isApproving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="#fff" />
                    <Text style={styles.buttonPrimaryText}>Approve & Promote</Text>
                  </>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: ds.colors.text.primary,
  },
  closeButton: {
    padding: 4,
  },
  section: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: ds.colors.text.primary,
    marginBottom: 8,
  },
  readOnlyBox: {
    backgroundColor: ds.colors.neutral[100],
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  readOnlyText: {
    fontSize: 14,
    color: ds.colors.text.secondary,
    lineHeight: 20,
  },
  textArea: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: ds.colors.text.primary,
    minHeight: 100,
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: ds.colors.text.primary,
  },
  phaseScroll: {
    marginTop: 8,
  },
  phaseOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: ds.colors.neutral[100],
    borderRadius: 20,
    marginRight: 8,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  phaseOptionSelected: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  phaseOptionText: {
    fontSize: 12,
    color: ds.colors.text.secondary,
    fontWeight: '500',
  },
  phaseOptionTextSelected: {
    color: '#fff',
  },
  tagContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  tagChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: ds.colors.neutral[100],
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  tagChipSelected: {
    backgroundColor: ds.colors.primary.light,
    borderColor: ds.colors.primary.main,
  },
  tagChipText: {
    fontSize: 12,
    color: ds.colors.text.secondary,
  },
  tagChipTextSelected: {
    color: ds.colors.primary.main,
    fontWeight: '600',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 8,
  },
  buttonPrimary: {
    backgroundColor: ds.colors.primary.main,
  },
  buttonSecondary: {
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: ds.colors.primary.main,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPrimaryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonSecondaryText: {
    color: ds.colors.primary.main,
    fontSize: 14,
    fontWeight: '600',
  },
})
