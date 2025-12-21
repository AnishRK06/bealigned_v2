import { View, Text, Pressable, StyleSheet, ScrollView, useWindowDimensions, Modal, TextInput, Alert } from 'react-native'
import { useState } from 'react'
import { useRouter } from 'expo-router'
import { Heart, User, Check, X, Eye } from 'lucide-react-native'
import Svg, { Circle } from 'react-native-svg'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'
import { LinearGradient } from 'expo-linear-gradient'
import { supabase } from '../../lib/supabase'

export default function Contact() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024

  const [showContactForm, setShowContactForm] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    message: ''
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async () => {
    if (!formData.name || !formData.email || !formData.message) {
      Alert.alert('Required Fields', 'Please fill in all fields.')
      return
    }

    setIsSubmitting(true)

    try {
      // Save message to database
      const { data: messageData, error } = await supabase
        .from('contact_messages')
        .insert({
          sender_name: formData.name,
          sender_email: formData.email,
          message: formData.message,
          recipient_user_id: '5362c503-1791-4c9a-94eb-f800e4ae5a6c' // Trina's user ID
        })
        .select()
        .single()

      if (error) throw error

      // Send email notifications
      try {
        await supabase.functions.invoke('send-message-notification', {
          body: { record: messageData }
        })
      } catch (emailError) {
        console.error('Email notification error:', emailError)
        // Don't fail the whole operation if email fails
      }

      setIsSubmitting(false)
      setShowContactForm(false)
      Alert.alert(
        'Message Sent!',
        'Thank you for reaching out. Trina will get back to you within 24 hours.',
        [
          {
            text: 'OK',
            onPress: () => {
              setFormData({ name: '', email: '', message: '' })
            }
          }
        ]
      )
    } catch (error) {
      console.error('Error sending message:', error)
      setIsSubmitting(false)
      Alert.alert(
        'Error',
        'Failed to send message. Please try again or email trina@thelayneproject.com directly.'
      )
    }
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="contact" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="contact" />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>Connect with BeAligned™</Text>
          <Text style={styles.heroSubtitle}>
            Every conversation deserves a host. Every family deserves a Third Side.
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* An Invitation Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>An Invitation</Text>
        <Text style={styles.invitationText}>
          This page is your doorway into the BeAligned™ Community — a space built to reflect, realign, and safeguard childhoods together. Whether you're reaching out for support, joining to access resources, or simply curious to learn more, you'll find a place here.
        </Text>
      </View>

      {/* Ways to Connect Section */}
      <View style={styles.waysSection}>
        <Text style={styles.waysSectionTitle}>Ways to Connect</Text>

        <View style={[styles.contentWrapper, !isDesktop && styles.contentWrapperMobile]}>
          {/* Left Column - Built for You & The Third Side */}
          <View style={styles.leftColumn}>
            {/* Built for You Box */}
            <View style={styles.boxWhite}>
              <View style={styles.boxHeader}>
                <LinearGradient
                  colors={['rgba(94, 195, 234, 0.15)', 'rgba(255, 255, 255, 1)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.iconCircle}
                >
                  <View style={styles.iconWithBadge}>
                    <User size={24} color="#5EC3EA" strokeWidth={2} />
                    <View style={styles.checkBadge}>
                      <Check size={10} color="#FFFFFF" strokeWidth={3} />
                    </View>
                  </View>
                </LinearGradient>
                <Text style={styles.boxTitle}>Built for You</Text>
              </View>
              <Text style={styles.boxText}>
                BeAligned™ exists because parents deserve tools that work with their humanity, not against it. If you have questions or suggestions, our founder, Trina, is here to connect.
              </Text>
              <Pressable style={styles.buttonPrimary} onPress={() => setShowContactForm(true)}>
                <Text style={styles.buttonPrimaryText}>Reach Out to Trina</Text>
              </Pressable>
            </View>

            {/* The Third Side Box */}
            <LinearGradient
              colors={['rgba(245, 168, 147, 0.06)', 'rgba(94, 195, 234, 0.06)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.boxWithGradient}
            >
              <View style={styles.boxHeader}>
                <LinearGradient
                  colors={['rgba(245, 168, 147, 0.25)', 'rgba(255, 255, 255, 1)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.iconCircle}
                >
                  <Eye size={24} color="#D17A5E" strokeWidth={2} />
                </LinearGradient>
                <Text style={styles.boxTitle}>The Third Side</Text>
              </View>
              <Text style={styles.boxText}>
                BeAligned™ is more than technology. It's a community that hosts conversations differently — one that invites you to step away from the binary of "your side" versus "their side" and toward a shared purpose: one safe view.
              </Text>
              <Text style={styles.boxText}>
                When you connect here, you're not just contacting us. You're choosing to join a movement of parents, professionals, and advocates who are aligned around one mission: safeguarding childhoods.
              </Text>
            </LinearGradient>
          </View>

          {/* Right Column - Join the Community */}
          <View style={styles.rightColumn}>
            <View style={styles.boxBlue}>
              <Text style={styles.communityTitle}>Join the BeAligned™ Community</Text>
              <Text style={styles.communitySubtitle}>An Invitation to Belong</Text>

              <Text style={styles.communityIntro}>
                BeAligned™ is more than a tool — it's a community built around safeguarding childhoods. Here, we step into shared responsibility together, working toward more aligned families and healthier systems for children.
              </Text>

              <Text style={styles.communityIntro}>
                When you join, you'll have access to:
              </Text>

              {/* Benefits List */}
              <View style={styles.benefitsList}>
                <View style={styles.benefitItem}>
                  <View style={styles.benefitIconEmoji}>
                    <Text style={styles.benefitEmojiText}>🌱</Text>
                  </View>
                  <View style={styles.benefitContent}>
                    <Text style={styles.benefitTitle}>First Win Coaching Session (complimentary)</Text>
                    <Text style={styles.benefitText}>
                      A 15-minute conversation with a certified BeH2O® Coach — your chance to experience BeAligned™ in real time, reflect on your first steps forward, and start celebrating your first win toward calmer communication.
                    </Text>
                  </View>
                </View>

                <View style={styles.benefitItem}>
                  <View style={styles.benefitIconEmoji}>
                    <Text style={styles.benefitEmojiText}>🎙️</Text>
                  </View>
                  <View style={styles.benefitContent}>
                    <Text style={styles.benefitTitle}>Founder Soundbites</Text>
                    <Text style={styles.benefitText}>
                      Send in your questions, hear thoughtful responses in Trina's own words.
                    </Text>
                  </View>
                </View>

                <View style={styles.benefitItem}>
                  <View style={styles.benefitIconEmoji}>
                    <Text style={styles.benefitEmojiText}>📚</Text>
                  </View>
                  <View style={styles.benefitContent}>
                    <Text style={styles.benefitTitle}>Resources & Tools</Text>
                    <Text style={styles.benefitText}>
                      Practical guides and reflection prompts to use anytime.
                    </Text>
                  </View>
                </View>

                <View style={styles.benefitItem}>
                  <View style={styles.benefitIconEmoji}>
                    <Text style={styles.benefitEmojiText}>💬</Text>
                  </View>
                  <View style={styles.benefitContent}>
                    <Text style={styles.benefitTitle}>Community Insights</Text>
                    <Text style={styles.benefitText}>
                      Encouragement and ideas from parents and professionals who share your commitment to getting it right for kids.
                    </Text>
                  </View>
                </View>
              </View>

              <Pressable
                style={styles.buttonPrimary}
                onPress={() => router.push('/(auth)/signup')}
              >
                <Text style={styles.buttonPrimaryText}>Join the Community</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </View>

      {/* Bottom CTA Section */}
      <View style={styles.ctaSectionWrapper}>
        <View style={styles.ctaBox}>
          <View style={styles.heartIconContainer}>
            <LinearGradient
              colors={['rgba(94, 195, 234, 0.2)', 'rgba(94, 195, 234, 0.05)']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.ctaHeartCircle}
            >
              <Heart size={32} color="#D17A5E" fill="none" strokeWidth={2} />
            </LinearGradient>
          </View>
          <Text style={styles.ctaTitle}>
            Your voice matters. Your child's childhood matters. Let's align them, together.
          </Text>
        </View>
      </View>

      {/* Return to Home Button */}
      <View style={styles.returnSection}>
        <Pressable style={styles.returnButton} onPress={() => router.push('/')}>
          <Text style={styles.returnButtonText}>← Return to Home</Text>
        </Pressable>
      </View>

      {/* Contact Form Modal */}
      <Modal
        visible={showContactForm}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowContactForm(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Message Trina</Text>
              <Pressable onPress={() => setShowContactForm(false)} style={styles.closeButton}>
                <X size={24} color={ds.colors.text.secondary} />
              </Pressable>
            </View>

            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Name *</Text>
              <TextInput
                style={styles.input}
                placeholder="Your name"
                value={formData.name}
                onChangeText={(text) => setFormData({...formData, name: text})}
                editable={!isSubmitting}
              />
            </View>

            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Email *</Text>
              <TextInput
                style={styles.input}
                placeholder="your@email.com"
                value={formData.email}
                onChangeText={(text) => setFormData({...formData, email: text})}
                keyboardType="email-address"
                autoCapitalize="none"
                editable={!isSubmitting}
              />
            </View>

            <View style={styles.formField}>
              <Text style={styles.fieldLabel}>Message *</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="How can Trina help?"
                value={formData.message}
                onChangeText={(text) => setFormData({...formData, message: text})}
                multiline
                numberOfLines={6}
                textAlignVertical="top"
                editable={!isSubmitting}
              />
            </View>

            <Pressable
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              <Text style={styles.submitButtonText}>
                {isSubmitting ? 'Sending...' : 'Send Message'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Footer */}
      <MarketingFooter activeLink="contact" />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
  },
  hero: {
    paddingVertical: ds.spacing[20],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
    minHeight: 300,
  },
  heroContent: {
    maxWidth: 800,
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: ds.typography.fontSize['5xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.heading,
  },
  heroSubtitle: {
    fontSize: ds.typography.fontSize.xl.size,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    opacity: 0.95,
    fontFamily: ds.typography.fontFamily.base,
  },
  section: {
    paddingVertical: ds.spacing[16],
    paddingHorizontal: ds.spacing[10],
    maxWidth: 900,
    width: '100%',
    alignSelf: 'center',
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.heading,
  },
  invitationText: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },
  waysSection: {
    paddingVertical: ds.spacing[16],
    paddingHorizontal: ds.spacing[10],
    backgroundColor: 'rgba(94, 195, 234, 0.04)',
  },
  waysSectionTitle: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[10],
    fontFamily: ds.typography.fontFamily.heading,
    maxWidth: 1200,
    alignSelf: 'center',
    width: '100%',
  },
  contentWrapper: {
    flexDirection: 'row',
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    gap: 40,
  },
  contentWrapperMobile: {
    flexDirection: 'column',
  },
  leftColumn: {
    flex: 1,
    gap: ds.spacing[6],
  },
  rightColumn: {
    flex: 1,
  },
  boxWhite: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  boxWithGradient: {
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  boxBlue: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 1)',
    borderLeftColor: 'rgba(255, 255, 255, 1)',
  },
  boxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: ds.spacing[4],
    gap: ds.spacing[3],
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  iconWithBadge: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBadge: {
    position: 'absolute',
    right: -6,
    top: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#5EC3EA',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  iconText: {
    fontSize: 20,
    color: '#5EC3EA',
  },
  boxTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  boxText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  buttonPrimary: {
    backgroundColor: '#5EC3EA',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: ds.borderRadius.md,
    alignItems: 'center',
    marginTop: ds.spacing[2],
  },
  buttonPrimaryText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  communityTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
  },
  communitySubtitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  communityIntro: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  benefitsList: {
    gap: ds.spacing[5],
    marginVertical: ds.spacing[6],
  },
  benefitItem: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  benefitIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#5EC3EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  benefitIconText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: ds.typography.fontWeight.bold,
  },
  benefitIconEmoji: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  benefitEmojiText: {
    fontSize: 24,
  },
  benefitContent: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[1],
    fontFamily: ds.typography.fontFamily.base,
  },
  benefitText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    fontFamily: ds.typography.fontFamily.base,
  },
  ctaSectionWrapper: {
    paddingVertical: ds.spacing[16],
    paddingHorizontal: ds.spacing[10],
    backgroundColor: ds.colors.background.primary,
  },
  ctaBox: {
    backgroundColor: 'rgba(94, 195, 234, 0.04)',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[12],
    alignItems: 'center',
    maxWidth: 900,
    alignSelf: 'center',
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 1,
  },
  heartIconContainer: {
    marginBottom: ds.spacing[6],
  },
  ctaHeartCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  ctaTitle: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[8],
    maxWidth: 700,
    fontFamily: ds.typography.fontFamily.heading,
  },
  returnSection: {
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: ds.spacing[10],
    alignItems: 'flex-start',
    marginTop: ds.spacing[8],
    marginBottom: ds.spacing[8],
  },
  returnButton: {
    backgroundColor: '#F5A893',
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    ...ds.shadows.base,
  },
  returnButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: ds.spacing[4],
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    maxWidth: 500,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[6],
  },
  modalTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  closeButton: {
    padding: ds.spacing[1],
  },
  formField: {
    marginBottom: ds.spacing[4],
  },
  fieldLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  input: {
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[3],
    fontSize: ds.typography.fontSize.base.size,
    fontFamily: ds.typography.fontFamily.base,
    backgroundColor: '#FFFFFF',
  },
  textArea: {
    height: 120,
    textAlignVertical: 'top',
  },
  submitButton: {
    backgroundColor: '#5EC3EA',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: ds.borderRadius.md,
    alignItems: 'center',
    marginTop: ds.spacing[4],
    ...ds.shadows.base,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
})
