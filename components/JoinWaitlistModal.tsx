import React, { useState } from 'react'
import {
  View,
  Text,
  Modal,
  Pressable,
  TextInput,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { Picker } from '@react-native-picker/picker'
import { supabase } from '../lib/supabase'
import ds from '../styles/design-system'

interface JoinWaitlistModalProps {
  visible: boolean
  onClose: () => void
  waitlistType?: 'families' | 'partners'
}

// Families form data
interface FamiliesFormData {
  name: string
  email: string
  cityState: string
  hearAbout: string
  earlyAccess: boolean
}

// Partners form data
interface PartnersFormData {
  organizationName: string
  primaryContactName: string
  email: string
  titleRole: string
  organizationType: string[]
  cityState: string
  familiesServed: string
  primaryChallenge: string
  engagementLevel: string[]
  hearAbout: string
}

export default function JoinWaitlistModal({ visible, onClose, waitlistType }: JoinWaitlistModalProps) {
  // Families form state
  const [familiesFormData, setFamiliesFormData] = useState<FamiliesFormData>({
    name: '',
    email: '',
    cityState: '',
    hearAbout: '',
    earlyAccess: false,
  })

  // Partners form state
  const [partnersFormData, setPartnersFormData] = useState<PartnersFormData>({
    organizationName: '',
    primaryContactName: '',
    email: '',
    titleRole: '',
    organizationType: [],
    cityState: '',
    familiesServed: '',
    primaryChallenge: '',
    engagementLevel: [],
    hearAbout: '',
  })

  const [loading, setLoading] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const hearAboutOptions = [
    'Social Media',
    'Friend or Family',
    'Professional Referral',
    'Internet Search',
    'Legal Professional',
    'Mental Health Professional',
    'Educational Institution',
    'Other',
  ]

  const organizationTypeOptions = [
    'School / District',
    'Childcare / Early Learning Center',
    'Court / Mediation Program',
    'Family Service Agency',
    'Other',
  ]

  const engagementLevelOptions = [
    'Pilot partner',
    'Demo / Presentation',
    'License discussion',
    'Research collaboration',
  ]

  const toggleOrganizationType = (option: string) => {
    setPartnersFormData(prev => ({
      ...prev,
      organizationType: prev.organizationType.includes(option)
        ? prev.organizationType.filter(item => item !== option)
        : [...prev.organizationType, option]
    }))
  }

  const toggleEngagementLevel = (option: string) => {
    setPartnersFormData(prev => ({
      ...prev,
      engagementLevel: prev.engagementLevel.includes(option)
        ? prev.engagementLevel.filter(item => item !== option)
        : [...prev.engagementLevel, option]
    }))
  }

  const handleSubmit = async () => {
    // Validation based on waitlist type
    if (waitlistType === 'partners') {
      if (!partnersFormData.organizationName.trim()) {
        Alert.alert('Missing Information', 'Please enter your organization name')
        return
      }
      if (!partnersFormData.primaryContactName.trim()) {
        Alert.alert('Missing Information', 'Please enter the primary contact name')
        return
      }
      if (!partnersFormData.email.trim()) {
        Alert.alert('Missing Information', 'Please enter your email')
        return
      }
      if (!partnersFormData.email.includes('@')) {
        Alert.alert('Invalid Email', 'Please enter a valid email address')
        return
      }
    } else {
      if (!familiesFormData.name.trim()) {
        Alert.alert('Missing Information', 'Please enter your name')
        return
      }
      if (!familiesFormData.email.trim()) {
        Alert.alert('Missing Information', 'Please enter your email')
        return
      }
      if (!familiesFormData.email.includes('@')) {
        Alert.alert('Invalid Email', 'Please enter a valid email address')
        return
      }
    }

    setLoading(true)

    try {
      // Get Supabase configuration from environment
      const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!
      const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!

      const submitData = waitlistType === 'partners'
        ? {
            organizationName: partnersFormData.organizationName,
            primaryContactName: partnersFormData.primaryContactName,
            email: partnersFormData.email,
            titleRole: partnersFormData.titleRole,
            organizationType: partnersFormData.organizationType,
            cityState: partnersFormData.cityState,
            familiesServed: partnersFormData.familiesServed,
            primaryChallenge: partnersFormData.primaryChallenge,
            engagementLevel: partnersFormData.engagementLevel,
            hearAbout: partnersFormData.hearAbout,
            waitlistType: waitlistType,
          }
        : {
            name: familiesFormData.name,
            email: familiesFormData.email,
            cityState: familiesFormData.cityState,
            hearAbout: familiesFormData.hearAbout,
            earlyAccess: familiesFormData.earlyAccess,
            waitlistType: waitlistType,
          }

      console.log('Submitting waitlist data:', submitData)

      // Submit to edge function using direct fetch
      const response = await fetch(`${supabaseUrl}/functions/v1/submit-waitlist`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': supabaseAnonKey,
          'Authorization': `Bearer ${supabaseAnonKey}`,
        },
        body: JSON.stringify(submitData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to submit')
      }

      const data = await response.json()
      console.log('Waitlist submission successful:', data)

      // Show success state
      setSubmitted(true)

      // Auto-close after 3 seconds
      setTimeout(() => {
        handleClose()
      }, 3000)

    } catch (error) {
      console.error('Error submitting waitlist:', error)
      Alert.alert(
        'Submission Error',
        'There was a problem submitting your information. Please try again or contact us at hello@bealigned.app',
        [{ text: 'OK' }]
      )
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setFamiliesFormData({
      name: '',
      email: '',
      cityState: '',
      hearAbout: '',
      earlyAccess: false,
    })
    setPartnersFormData({
      organizationName: '',
      primaryContactName: '',
      email: '',
      titleRole: '',
      organizationType: [],
      cityState: '',
      familiesServed: '',
      primaryChallenge: '',
      engagementLevel: [],
      hearAbout: '',
    })
    setSubmitted(false)
    setLoading(false)
    onClose()
  }

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={handleClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>
                {waitlistType === 'partners' ? 'BeAligned™ Partners Waitlist' : 'Join the Waitlist'}
              </Text>
              <Text style={styles.subtitle}>
                {waitlistType === 'partners'
                  ? 'Join us in bringing alignment to your community'
                  : 'Be the first to know when BeAligned™ launches'}
              </Text>
            </View>
            <Pressable onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={ds.colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
            {submitted ? (
              /* Success View */
              <View style={styles.successContainer}>
                <View style={styles.successIconContainer}>
                  <Ionicons name="checkmark-circle" size={64} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.successTitle}>Welcome to the Waitlist!</Text>
                <Text style={styles.successMessage}>
                  Thank you for your interest in {waitlistType === 'families' ? 'BeAligned™ Families' : 'BeAligned™ Partners'}.
                  We'll keep you updated on our progress!
                </Text>
                <Text style={styles.successNote}>This window will close automatically...</Text>
              </View>
            ) : waitlistType === 'partners' ? (
              /* Partners Form */
              <>
                {/* Organization Name */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Organization Name</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Your organization's name"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.organizationName}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, organizationName: text })}
                    editable={!loading}
                  />
                </View>

                {/* Primary Contact Name */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Primary Contact Name</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Your name"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.primaryContactName}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, primaryContactName: text })}
                    editable={!loading}
                  />
                </View>

                {/* Email */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="your.email@organization.com"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.email}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, email: text })}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={!loading}
                  />
                </View>

                {/* Title / Role */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Title / Role</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Director, Coordinator, Administrator"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.titleRole}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, titleRole: text })}
                    editable={!loading}
                  />
                </View>

                {/* Organization Type */}
                <View style={styles.checkboxGroupContainer}>
                  <Text style={styles.label}>Organization Type</Text>
                  {organizationTypeOptions.map((option) => (
                    <Pressable
                      key={option}
                      style={styles.checkboxRow}
                      onPress={() => toggleOrganizationType(option)}
                      disabled={loading}
                    >
                      <View style={[styles.checkbox, partnersFormData.organizationType.includes(option) && styles.checkboxChecked]}>
                        {partnersFormData.organizationType.includes(option) && (
                          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                        )}
                      </View>
                      <Text style={styles.checkboxLabel}>{option}</Text>
                    </Pressable>
                  ))}
                </View>

                {/* City / State */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>City / State</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Austin, TX"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.cityState}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, cityState: text })}
                    editable={!loading}
                  />
                </View>

                {/* Estimated number of families served annually */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Estimated number of families served annually</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., 500"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.familiesServed}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, familiesServed: text })}
                    keyboardType="numeric"
                    editable={!loading}
                  />
                </View>

                {/* Primary challenge */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Primary challenge you'd like BeAligned™ to address</Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Please describe the primary challenge or goal you have in mind..."
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={partnersFormData.primaryChallenge}
                    onChangeText={(text) => setPartnersFormData({ ...partnersFormData, primaryChallenge: text })}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    editable={!loading}
                  />
                  <Text style={styles.helperText}>
                    Share what you hope BeAligned™ can help your organization achieve
                  </Text>
                </View>

                {/* Preferred level of engagement */}
                <View style={styles.checkboxGroupContainer}>
                  <Text style={styles.label}>Preferred level of engagement</Text>
                  {engagementLevelOptions.map((option) => (
                    <Pressable
                      key={option}
                      style={styles.checkboxRow}
                      onPress={() => toggleEngagementLevel(option)}
                      disabled={loading}
                    >
                      <View style={[styles.checkbox, partnersFormData.engagementLevel.includes(option) && styles.checkboxChecked]}>
                        {partnersFormData.engagementLevel.includes(option) && (
                          <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                        )}
                      </View>
                      <Text style={styles.checkboxLabel}>{option}</Text>
                    </Pressable>
                  ))}
                </View>

                {/* How did you hear about us */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>How did you hear about BeAligned™?</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={partnersFormData.hearAbout}
                      onValueChange={(value) => setPartnersFormData({ ...partnersFormData, hearAbout: value })}
                      style={styles.picker}
                      enabled={!loading}
                    >
                      <Picker.Item label="Select an option" value="" />
                      {hearAboutOptions.map((option) => (
                        <Picker.Item key={option} label={option} value={option} />
                      ))}
                    </Picker>
                  </View>
                </View>

                {/* Buttons */}
                <View style={styles.buttonContainer}>
                  <Pressable
                    style={[styles.button, styles.cancelButton]}
                    onPress={handleClose}
                    disabled={loading}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.button, styles.submitButton, loading && styles.submitButtonDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitButtonText}>Join the Waitlist</Text>
                    )}
                  </Pressable>
                </View>

                {/* Privacy Note */}
                <Text style={styles.privacyNote}>
                  We respect your privacy and will never share your information.
                </Text>
              </>
            ) : (
              /* Families Form */
              <>
                {/* Name Field */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Name</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="Your name"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={familiesFormData.name}
                    onChangeText={(text) => setFamiliesFormData({ ...familiesFormData, name: text })}
                    editable={!loading}
                  />
                </View>

                {/* Email Field */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="your.email@example.com"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={familiesFormData.email}
                    onChangeText={(text) => setFamiliesFormData({ ...familiesFormData, email: text })}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    editable={!loading}
                  />
                </View>

                {/* City / State Field */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>City / State</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="e.g., Austin, TX"
                    placeholderTextColor={ds.colors.text.tertiary}
                    value={familiesFormData.cityState}
                    onChangeText={(text) => setFamiliesFormData({ ...familiesFormData, cityState: text })}
                    editable={!loading}
                  />
                </View>

                {/* How did you hear about us */}
                <View style={styles.fieldContainer}>
                  <Text style={styles.label}>How did you hear about BeAligned™?</Text>
                  <View style={styles.pickerContainer}>
                    <Picker
                      selectedValue={familiesFormData.hearAbout}
                      onValueChange={(value) => setFamiliesFormData({ ...familiesFormData, hearAbout: value })}
                      style={styles.picker}
                      enabled={!loading}
                    >
                      <Picker.Item label="Select an option" value="" />
                      {hearAboutOptions.map((option) => (
                        <Picker.Item key={option} label={option} value={option} />
                      ))}
                    </Picker>
                  </View>
                </View>

                {/* Early Access Checkbox */}
                <View style={styles.earlyAccessContainer}>
                  <Pressable
                    style={styles.checkboxRow}
                    onPress={() => setFamiliesFormData({ ...familiesFormData, earlyAccess: !familiesFormData.earlyAccess })}
                    disabled={loading}
                  >
                    <View style={[styles.checkbox, familiesFormData.earlyAccess && styles.checkboxChecked]}>
                      {familiesFormData.earlyAccess && (
                        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                      )}
                    </View>
                    <Text style={styles.checkboxLabel}>
                      Yes, please! I'd like to be considered for early-access testing and provide feedback to help shape BeAligned™.
                    </Text>
                  </Pressable>
                  <Text style={styles.earlyAccessNote}>
                    If not selected, we'll just keep you updated on our progress.
                  </Text>
                </View>

                {/* Buttons */}
                <View style={styles.buttonContainer}>
                  <Pressable
                    style={[styles.button, styles.cancelButton]}
                    onPress={handleClose}
                    disabled={loading}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.button, styles.submitButton, loading && styles.submitButtonDisabled]}
                    onPress={handleSubmit}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitButtonText}>Join the Waitlist</Text>
                    )}
                  </Pressable>
                </View>

                {/* Privacy Note */}
                <Text style={styles.privacyNote}>
                  We respect your privacy and will never share your information.
                </Text>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[6],
  },
  modalContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    width: '100%',
    maxWidth: 600,
    maxHeight: '90%',
    ...ds.shadows.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: ds.spacing[8],
    paddingBottom: ds.spacing[6],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[200],
  },
  title: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    marginBottom: ds.spacing[1],
  },
  subtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
  },
  closeButton: {
    padding: ds.spacing[1],
  },
  scrollView: {
    padding: ds.spacing[8],
  },
  fieldContainer: {
    marginBottom: ds.spacing[5],
  },
  label: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.base,
  },
  input: {
    backgroundColor: ds.colors.neutral[50],
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.md,
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  pickerContainer: {
    backgroundColor: ds.colors.neutral[50],
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.md,
    overflow: 'hidden',
  },
  picker: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    backgroundColor: ds.colors.neutral[50],
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.base,
  },
  earlyAccessContainer: {
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[5],
    marginBottom: ds.spacing[6],
  },
  checkboxGroupContainer: {
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[5],
    marginBottom: ds.spacing[5],
  },
  textArea: {
    minHeight: 100,
    paddingTop: ds.spacing[3],
  },
  helperText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[2],
    fontStyle: 'italic',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[3],
  },
  checkbox: {
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: ds.colors.neutral[400],
    borderRadius: 4,
    marginRight: ds.spacing[3],
    marginTop: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: ds.colors.primary.main,
    borderColor: ds.colors.primary.main,
  },
  checkboxLabel: {
    flex: 1,
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.sm.lineHeight + 4,
    fontFamily: ds.typography.fontFamily.base,
  },
  earlyAccessNote: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    fontStyle: 'italic',
    fontFamily: ds.typography.fontFamily.base,
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[6],
  },
  button: {
    flex: 1,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    borderRadius: ds.borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: ds.colors.neutral[300],
  },
  cancelButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  submitButton: {
    backgroundColor: ds.colors.primary.main,
    ...ds.shadows.base,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: '#FFFFFF',
    fontFamily: ds.typography.fontFamily.base,
  },
  privacyNote: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
    paddingBottom: ds.spacing[4],
  },
  successContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ds.spacing[12],
    paddingHorizontal: ds.spacing[6],
  },
  successIconContainer: {
    marginBottom: ds.spacing[6],
  },
  successTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    marginBottom: ds.spacing[4],
    textAlign: 'center',
  },
  successMessage: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.base.lineHeight + 4,
    marginBottom: ds.spacing[6],
  },
  successNote: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
    fontStyle: 'italic',
  },
})
