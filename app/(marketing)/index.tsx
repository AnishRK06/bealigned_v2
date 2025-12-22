import React, { useState, useEffect } from 'react'
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Image } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import { Target, Heart, Lightbulb, Eye, Star, Check, MessageCircle } from 'lucide-react-native'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import { createShadow, createTextShadow } from '../../utils/platformStyles'
import MarketingFooter from '../../components/MarketingFooter'
import JoinWaitlistModal from '../../components/JoinWaitlistModal'
import WaterRipple from '../../components/WaterRipple'
import Svg, { Polygon, Text as SvgText, TSpan, Circle, Path, Rect, Defs, LinearGradient, Stop } from 'react-native-svg'

export default function LandingPage() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768
  const [reflectionCount, setReflectionCount] = useState(0)
  const [showWaitlistModal, setShowWaitlistModal] = useState(false)
  const [waitlistType, setWaitlistType] = useState<'families' | 'partners'>('families')

  useEffect(() => {
    const fetchReflectionCount = async () => {
      const { data, error } = await supabase
        .rpc('get_public_reflection_count')

      if (!error && data !== null) {
        setReflectionCount(data)
      }
    }

    fetchReflectionCount()
  }, [])

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="home" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="home" />

      {/* 1. Hero Section with Animated Wave Background */}
      <View style={styles.heroWrapper}>
        {/* Community Reflections Counter - Top Right of Header */}
        <View style={[styles.communityCounterTopRight, isMobile && styles.communityCounterTopRightMobile]}>
          <View style={styles.communityLabelContainer}>
            <View style={styles.communityDot} />
            <Text style={styles.communityLabel}>COMMUNITY REFLECTIONS</Text>
          </View>
          <Text style={styles.communityCount}>{reflectionCount.toLocaleString()}</Text>
          <Text style={styles.communitySubtext}>and growing...</Text>
        </View>

        <AnimatedWaveHero style={styles.hero}>
          <View style={styles.heroContent}>
          <View style={styles.logoHeroContainer}>
            <Image
              source={require('../../assets/be_logo.png')}
              style={styles.logoHero}
              resizeMode="contain"
            />
          </View>

          <Text style={styles.heroHeadline}>
            Clarity comes from choosing.
          </Text>

          <Text style={styles.heroDescription}>
            A private, guided process to help parents pause, reflect, and realign — when it matters most.
          </Text>

          <Pressable
            style={({ hovered }) => [
              styles.heroButton,
              hovered && styles.heroButtonHovered,
              isMobile && styles.buttonMobile
            ]}
            onPress={() => router.push('/(marketing)/why-it-works')}
          >
            <Text style={styles.heroButtonText}>Why It Works →</Text>
          </Pressable>
        </View>
        </AnimatedWaveHero>
      </View>

      {/* 2. Quote Section */}
      <View style={styles.quoteSection}>
        <Text style={styles.quoteText}>
          "Some days it just feels like too much."
        </Text>
        <Text style={styles.quoteDescription}>
          <Text style={styles.quoteBold}>BeAligned™</Text> helps you sort through the noise and choose words that give your child room to{' '}
          <Text style={styles.quoteBold}>be a kid again</Text>.
        </Text>
      </View>

      {/* 3. Breakthrough Section */}
      <View style={styles.breakthroughSection}>
        <View style={[styles.breakthroughHeader, isMobile && styles.breakthroughHeaderMobile]}>
          <Text style={[styles.breakthroughTitle, isMobile && styles.breakthroughTitleMobile]}>BeAligned™ Breakthrough:</Text>
          <Text style={styles.breakthroughSubtitle}>It Only Takes One</Text>
        </View>

        <View style={styles.breakthroughCard}>
          {/* First line with orange underline */}
          <View style={styles.breakthroughTextRow}>
            <Text style={styles.breakthroughTextInline}>
              Most platforms track conflict.{' '}
            </Text>
            <View style={styles.highlightWrapper}>
              <Text style={styles.breakthroughHighlightText}>BeAligned™ helps you move beyond it.</Text>
              <Svg height="4" width="100%" style={styles.highlightUnderline}>
                <Defs>
                  <LinearGradient id="fadeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <Stop offset="0%" stopColor="#F5A893" stopOpacity="0.9" />
                    <Stop offset="100%" stopColor="#F5A893" stopOpacity="0.2" />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="4" fill="url(#fadeGradient)" />
              </Svg>
            </View>
          </View>

          <Text style={styles.breakthroughText}>
            You don't need both parents to agree, sign up, or cooperate.
          </Text>

          <Text style={[styles.breakthroughText, styles.breakthroughBold]}>
            One aligned parent can start.
          </Text>

          {/* Horizontal divider */}
          <View style={styles.breakthroughDivider} />

          {/* Final sentence */}
          <Text style={styles.breakthroughFinal}>
            <Text style={{ color: '#5EC3EA' }}>The power of </Text>
            <Text style={{ color: '#F5A893', fontWeight: '600' }}>one aligned parent</Text>
            <Text style={{ color: '#5EC3EA' }}> can quiet even the loudest dynamics.</Text>
          </Text>
        </View>
      </View>

      {/* 4. How BeAligned™ Works Section */}
      <View style={styles.howItWorksSection}>
        <Text style={styles.howItWorksTitle}>How BeAligned™ Works</Text>
        <Text style={styles.howItWorksSubtitle}>
          A simple, guided process to pause, reflect, and realign —{'\n'}before you respond.
        </Text>

        {/* 7 Steps Row */}
        <View style={[styles.stepsRow, isMobile && styles.stepsRowMobile]}>
          {[
            { icon: Target, label: 'Issue', description: "Name what's happening." },
            { icon: Heart, label: 'Feelings', description: "Notice what's beneath the surface." },
            { icon: Lightbulb, label: 'Why', description: 'Reconnect to what matters.' },
            { icon: Eye, label: 'Perspective', description: 'Consider your co-parent and child.' },
            { icon: Star, label: 'Options', description: 'Explore ways forward.' },
            { icon: Check, label: 'Choose', description: "Pick what best supports your child." },
            { icon: MessageCircle, label: 'Message', description: 'Share with calm, clear words.' }
          ].map((step, index) => {
            const IconComponent = step.icon;
            return (
              <React.Fragment key={index}>
                <View style={styles.stepItem}>
                  <View style={styles.stepCircle}>
                    <IconComponent size={20} color="#FFFFFF" />
                  </View>
                  <Text style={styles.stepLabel}>{step.label}</Text>
                  <Text style={styles.stepDescription}>{step.description}</Text>
                </View>
                {index < 6 && !isMobile && <Text style={styles.stepArrow}>→</Text>}
              </React.Fragment>
            );
          })}
        </View>

        <Text style={styles.howItWorksSummary}>
          Each step guides you deeper into understanding your situation and your options, so you can respond from a place of clarity rather than reactivity.
        </Text>
      </View>

      {/* 5. Start with Clarity CTA Section */}
      <View style={styles.clarityCtaSection}>
        <View style={styles.clarityCtaCard}>
          <Text style={styles.clarityCtaTitle}>Start with clarity.</Text>
          <Text style={styles.clarityCtaSubtitle}>
            Join the BeAligned™ Community — free for 7 days.
          </Text>
          <Text style={styles.clarityCtaPromo}>
            Promo code: <Text style={styles.clarityCtaPromoCode}>BeBetaUser</Text>
          </Text>
          <Text style={styles.clarityCtaDescription}>
            No credit card. No strings. Just choice.{'\n'}
            Together we're learning, growing, and{'\n'}
            safeguarding childhoods.
          </Text>

          <Pressable
            style={[styles.clarityCtaButton, isMobile && styles.clarityCtaButtonMobile]}
            onPress={() => router.push('/(auth)/signup')}
          >
            <Text style={styles.clarityCtaButtonText}>Start Free Trial</Text>
          </Pressable>
        </View>
      </View>

      {/* 6. Built with Intention / BeH2O Section */}
      <View style={styles.beh2oSection}>
        {/* Water ripple animations */}
        <View style={styles.rippleContainer1}>
          <WaterRipple
            size={200}
            color="rgba(94, 195, 234, 0.35)"
            duration={4000}
            ringCount={4}
            delay={0}
          />
        </View>
        <View style={styles.rippleContainer2}>
          <WaterRipple
            size={150}
            color="rgba(94, 195, 234, 0.3)"
            duration={3500}
            ringCount={4}
            delay={500}
          />
        </View>
        <View style={styles.rippleContainer3}>
          <WaterRipple
            size={120}
            color="rgba(94, 195, 234, 0.25)"
            duration={3000}
            ringCount={3}
            delay={1000}
          />
        </View>

        {/* BeH2O Logo */}
        <View style={styles.beh2oLogo}>
          <Image
            source={require('../../assets/BeH2O_logo.png')}
            style={styles.beh2oLogoImage}
            resizeMode="contain"
          />
        </View>

        <Text style={styles.beh2oTitle}>Built with Intention</Text>
        <Text style={styles.beh2oDescription}>
          Powered by BeH2O® — an evidence-based co-parenting system trusted by courts,{'\n'}
          professionals, and families.
        </Text>

        <Pressable
          style={styles.beh2oButton}
          onPress={() => router.push('/why-it-works')}
        >
          <Text style={styles.beh2oButtonText}>Behind BeAligned™</Text>
        </Pressable>
      </View>

      {/* 7. Scaffolding Section */}
      <View style={styles.scaffoldingSection}>
        <View style={styles.scaffoldingCard}>
          {/* Top fading orange border */}
          <Svg height="4" width="100%" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}>
            <Defs>
              <LinearGradient id="scaffoldingBorder" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#F5A893" stopOpacity="0" />
                <Stop offset="35%" stopColor="#F5A893" stopOpacity="1" />
                <Stop offset="65%" stopColor="#F5A893" stopOpacity="1" />
                <Stop offset="100%" stopColor="#F5A893" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="4" fill="url(#scaffoldingBorder)" />
          </Svg>
          {/* Compass icon */}
          <View style={styles.scaffoldingIconContainer}>
            <Svg width="45" height="45" viewBox="0 0 24 24" fill="none">
              <Circle cx="12" cy="12" r="10" stroke="#5EC3EA" strokeWidth="1.5" fill="none" />
              <Path d="M12 6 L15 12 L12 11 L9 12 Z" fill="#F5A893" transform="rotate(45 12 12)" />
              <Path d="M12 18 L9 12 L12 13 L15 12 Z" fill="#5EC3EA" transform="rotate(45 12 12)" />
            </Svg>
          </View>

          <Text style={styles.scaffoldingTitle}>Scaffolding, Not a Crutch</Text>
          <Text style={styles.scaffoldingSubtitle}>
            BeAligned™ doesn't speak for you.{'\n'}It steadies you.
          </Text>
          <Text style={styles.scaffoldingDescription}>
            Like scaffolding, it provides structure while you build your own strength and voice{'\n'}
            — then adapts as your situation evolves.
          </Text>
        </View>
      </View>

      {/* 8. Safe & Confidential Section */}
      <View style={styles.safeSection}>
        <View style={styles.safeCard}>
          {/* Left fading blue border */}
          <Svg width="4" height="100%" style={{ position: 'absolute', top: 0, left: 0, bottom: 0 }}>
            <Defs>
              <LinearGradient id="safeBorder" x1="0%" y1="0%" x2="0%" y2="100%">
                <Stop offset="0%" stopColor="#5EC3EA" stopOpacity="0" />
                <Stop offset="35%" stopColor="#5EC3EA" stopOpacity="1" />
                <Stop offset="65%" stopColor="#5EC3EA" stopOpacity="1" />
                <Stop offset="100%" stopColor="#5EC3EA" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="4" height="100%" fill="url(#safeBorder)" />
          </Svg>
          {/* Shield icon */}
          <View style={styles.safeIconContainer}>
            <Svg width="48" height="48" viewBox="0 0 24 24" fill="none">
              <Path
                d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
                stroke="#5EC3EA"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <Path
                d="M9 12l2 2 4-4"
                stroke="#F5A893"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>

          <Text style={styles.safeTitle}>Safe & Confidential</Text>
          <Text style={styles.safeSubtitle}>Your reflections stay yours.</Text>
          <Text style={styles.safeDescription}>
            Show proof you've reflected — without sharing your private words.
          </Text>
          <Text style={styles.safeDescription}>
            Everything in BeAligned™ is designed to stay private and secure.
          </Text>
          <Text style={styles.safeDescription}>
            BeAligned is designed with your privacy in mind. All data is encrypted in transit{'\n'}
            and at rest, with strict access controls and no sharing of personal information.
          </Text>
          <Text style={styles.safeDescription}>
            You always have the option to generate a Proof of Reflection certificate that shows{'\n'}
            your progress — not your personal content.
          </Text>
          <Pressable onPress={() => router.push('/(marketing)/privacy')}>
            <Text style={styles.safeLink}>Read our Full Privacy Policy & Terms</Text>
          </Pressable>
        </View>
      </View>

      {/* 9. Coming Soon Header */}
      <View style={[styles.comingSoonHeader, isMobile && styles.comingSoonHeaderMobile]}>
        <Text style={[styles.comingSoonTitle, isMobile && styles.comingSoonTitleMobile]}>Coming Soon to BeAligned™</Text>
        <Text style={[styles.comingSoonSubtitle, isMobile && styles.comingSoonSubtitleMobile]}>
          Expanding alignment from the home to the community.
        </Text>
      </View>

      {/* 10. Two Feature Cards */}
      <View style={[styles.featureCardsSection, isMobile && styles.featureCardsSectionMobile]}>
        {/* BeAligned Families Card */}
        <View style={[styles.featureCard, isMobile && styles.featureCardMobile]}>
          <View style={styles.featureCardHeader}>
            <View style={styles.featureIcon}>
              <Ionicons name="business-outline" size={32} color="#5BA4CF" />
            </View>
            <View style={styles.featureCardTitleContainer}>
              <Text style={styles.featureCardTitle}>BeAligned™ Families</Text>
              <View style={styles.launchDateContainer}>
                <Ionicons name="calendar-outline" size={14} color="#5EC3EA" />
                <Text style={styles.launchDate}>Launching Late Spring 2026</Text>
              </View>
            </View>
          </View>
          <Text style={[styles.featureCardDescription, isMobile && styles.featureCardDescriptionMobile]}>
            With BeAligned™, one parent can begin the process and invite the other to collaborate — no joint sign-up required. Each parent reflects privately, while BeAligned™ serves as the collaborator that brings both perspectives forward. The system then generates child-centered options that parents can anonymously rank, reducing the need for direct back-and-forth and making agreements easier to reach. The result is a calmer, safer path to resolution that supports even the most difficult dynamics while keeping the focus on children.
          </Text>
          <Pressable
            style={styles.waitlistButton}
            onPress={() => {
              setWaitlistType('families')
              setShowWaitlistModal(true)
            }}
          >
            <Text style={styles.waitlistButtonText}>Join the Waitlist</Text>
          </Pressable>
        </View>

        {/* BeAligned Partners Card */}
        <View style={[styles.featureCard, isMobile && styles.featureCardMobile]}>
          <View style={styles.featureCardHeader}>
            <View style={styles.featureIcon}>
              <Ionicons name="people-outline" size={32} color="#5BA4CF" />
            </View>
            <View style={styles.featureCardTitleContainer}>
              <Text style={styles.featureCardTitle}>BeAligned™ Partners</Text>
              <View style={styles.launchDateContainer}>
                <Ionicons name="calendar-outline" size={14} color="#5EC3EA" />
                <Text style={styles.launchDate}>Launching Fall 2026</Text>
              </View>
            </View>
          </View>
          <Text style={[styles.featureCardDescription, isMobile && styles.featureCardDescriptionMobile]}>
            Schools, childcare providers, courts, and healthcare teams can use BeAligned™ to invite parents into structured collaboration. Each parent keeps their private reflection space, while BeAligned™ gathers both perspectives, highlights shared purpose, and generates child-centered options. Parents can then anonymously rank solutions, making agreements easier to reach and reducing pressure on professionals. The result is a clearer process, stronger alignment, and healthier systems of support for children.
          </Text>
          <Pressable
            style={styles.waitlistButton}
            onPress={() => {
              setWaitlistType('partners')
              setShowWaitlistModal(true)
            }}
          >
            <Text style={styles.waitlistButtonText}>Join the Waitlist</Text>
          </Pressable>
        </View>
      </View>

      {/* Join Waitlist Modal */}
      <JoinWaitlistModal
        visible={showWaitlistModal}
        onClose={() => setShowWaitlistModal(false)}
        waitlistType={waitlistType}
      />

      {/* 11. Building the Future Section */}
      <View style={styles.buildingFutureSection}>
        <Text style={styles.buildingFutureTitle}>Building the Future of Family Communication</Text>
        <Text style={styles.buildingFutureSubtitle}>
          Each expansion of BeAligned™ maintains the core principle: private reflection leads to aligned action, keeping children at the center of every decision.
        </Text>
      </View>

      {/* 12. Final CTA Section */}
      <AnimatedWaveHero style={styles.finalCtaSection}>
        <Text style={styles.finalCtaTitle}>Ready to Find Your Alignment?</Text>
        <Text style={styles.finalCtaDescription}>
          Safeguarding childhoods means supporting parents with private, judgment-free tools that move families forward— one message at a time.
        </Text>

        <View style={styles.finalCtaButtons}>
          <Pressable
            style={styles.finalCtaPrimaryButton}
            onPress={() => router.push('/(auth)/signup')}
          >
            <Text style={styles.finalCtaPrimaryButtonText}>Get Started Today →</Text>
          </Pressable>

          <Pressable
            style={styles.finalCtaSecondaryButton}
            onPress={() => router.push('/(marketing)/our-story')}
          >
            <Text style={styles.finalCtaSecondaryButtonText}>Read Our Story</Text>
          </Pressable>
        </View>

        <Text style={styles.finalCtaSubtext}>
          Join families already creating healthier conversations
        </Text>
      </AnimatedWaveHero>

      {/* 13. Footer */}
      <MarketingFooter />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
  },

  // Hero Section Styles
  heroWrapper: {
    position: 'relative',
    width: '100%',
  },
  hero: {
    paddingVertical: ds.spacing[12],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
    minHeight: 450,
  },
  communityCounterTopRight: {
    position: 'absolute',
    top: 20,
    right: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    minWidth: 180,
    zIndex: 20,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 4 },
      opacity: 0.1,
      radius: 12,
      elevation: 4,
    }),
  },
  communityCounterTopRightMobile: {
    position: 'relative',
    top: 'auto',
    right: 'auto',
    alignSelf: 'center',
    marginTop: 16,
    marginBottom: 16,
  },
  communityLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  communityDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF8A65',
  },
  communityLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#7DD3FC',
    letterSpacing: 1,
  },
  communityCount: {
    fontSize: 36,
    fontWeight: '700',
    color: '#38BDF8',
    marginBottom: 2,
    letterSpacing: -1,
    lineHeight: 40,
  },
  communitySubtext: {
    fontSize: 12,
    color: '#7DD3FC',
    fontWeight: '400',
  },
  heroContent: {
    maxWidth: 800,
    alignItems: 'center',
    zIndex: 2,
  },
  logoHeroContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.1,
      radius: 8,
      elevation: 4,
    }),
  },
  logoHero: {
    width: 54,
    height: 54,
  },
  heroHeadline: {
    fontSize: 48,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
    ...createTextShadow({
      color: 'rgba(0, 0, 0, 0.1)',
      offset: { width: 0, height: 1 },
      radius: 2,
    }),
  },
  heroDescription: {
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 28,
    marginBottom: 32,
    opacity: 0.95,
    maxWidth: 600,
    fontFamily: ds.typography.fontFamily.base,
  },
  heroButton: {
    backgroundColor: '#F5A893',
    paddingHorizontal: 28,
    paddingVertical: 10,
    borderRadius: 8,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 3 },
      opacity: 0.2,
      radius: 6,
      elevation: 3,
    }),
  },
  heroButtonHovered: {
    backgroundColor: '#E8886F',
    transform: [{ scale: 1.02 }],
  },
  heroButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  buttonMobile: {
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Quote Section Styles
  quoteSection: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#F8FBFF',
  },
  quoteText: {
    fontSize: 32,
    fontStyle: 'italic',
    color: '#5EC3EA',
    textAlign: 'center',
    marginBottom: 24,
    fontFamily: ds.typography.fontFamily.base,
  },
  quoteDescription: {
    fontSize: 18,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 28,
    maxWidth: 700,
  },
  quoteBold: {
    fontWeight: '600',
    color: '#5EC3EA',
  },

  // Breakthrough Section Styles
  breakthroughSection: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  breakthroughHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 32,
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  breakthroughTitle: {
    fontSize: 28,
    fontWeight: '600',
    color: '#374151',
  },
  breakthroughSubtitle: {
    fontSize: 28,
    fontWeight: '600',
    color: '#5EC3EA',
  },
  breakthroughCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 40,
    maxWidth: 800,
    width: '100%',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.08,
      radius: 8,
      elevation: 2,
    }),
  },
  breakthroughTextRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'baseline',
    marginBottom: 16,
  },
  breakthroughText: {
    fontSize: 17,
    color: '#374151',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 16,
  },
  breakthroughTextInline: {
    fontSize: 17,
    color: '#374151',
    lineHeight: 26,
  },
  highlightWrapper: {
    display: 'inline-flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  breakthroughHighlightText: {
    color: '#5EC3EA',
    fontWeight: '600',
    fontSize: 17,
    lineHeight: 26,
  },
  highlightUnderline: {
    marginTop: 2,
  },
  breakthroughBold: {
    fontWeight: '700',
  },
  breakthroughDivider: {
    height: 1,
    backgroundColor: '#E5E7EB',
    marginVertical: 24,
  },
  breakthroughFinal: {
    fontSize: 17,
    textAlign: 'center',
    lineHeight: 26,
  },

  // How It Works Section Styles
  howItWorksSection: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#F8FBFF',
  },
  howItWorksTitle: {
    fontSize: 36,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
  },
  howItWorksSubtitle: {
    fontSize: 18,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 48,
    maxWidth: 600,
  },
  stepsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    marginBottom: 40,
    gap: 0,
  },
  stepsRowMobile: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 24,
  },
  stepItem: {
    alignItems: 'center',
    width: 100,
  },
  stepCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#5BA4CF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stepLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
    textAlign: 'center',
  },
  stepDescription: {
    fontSize: 11,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 16,
  },
  stepArrow: {
    fontSize: 18,
    color: '#9CA3AF',
    marginHorizontal: 4,
    marginTop: 16,
  },
  howItWorksSummary: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 800,
  },

  // Start with Clarity CTA Styles
  clarityCtaSection: {
    paddingVertical: 80,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  clarityCtaCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingVertical: 56,
    paddingHorizontal: 64,
    maxWidth: 600,
    width: '100%',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 8 },
      opacity: 0.08,
      radius: 24,
      elevation: 4,
    }),
  },
  clarityCtaTitle: {
    fontSize: 36,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 16,
  },
  clarityCtaSubtitle: {
    fontSize: 18,
    color: '#5EC3EA',
    textAlign: 'center',
    marginBottom: 12,
  },
  clarityCtaPromo: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  clarityCtaPromoCode: {
    color: '#F5A893',
    fontWeight: '700',
  },
  clarityCtaDescription: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 28,
  },
  clarityCtaButton: {
    backgroundColor: '#F5A893',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clarityCtaButtonMobile: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 300,
    backgroundColor: '#FF0000', // DEBUG: Red background to verify mobile styles apply
    borderWidth: 3,
    borderColor: '#00FF00', // DEBUG: Green border
  },
  clarityCtaButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  // BeH2O Section Styles
  beh2oSection: {
    paddingVertical: 80,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#F8FBFF',
    position: 'relative',
    overflow: 'hidden',
  },
  rippleContainer1: {
    position: 'absolute',
    top: 60,
    right: '8%',
    zIndex: 1,
  },
  rippleContainer2: {
    position: 'absolute',
    top: 30,
    left: '5%',
    zIndex: 1,
  },
  rippleContainer3: {
    position: 'absolute',
    bottom: 50,
    right: '18%',
    zIndex: 1,
  },
  beh2oLogo: {
    marginBottom: 32,
    zIndex: 2,
  },
  beh2oLogoImage: {
    width: 550,
    height: 220,
  },
  beh2oTitle: {
    fontSize: 36,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
  },
  beh2oDescription: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 26,
    marginBottom: 32,
    maxWidth: 600,
  },
  beh2oButton: {
    backgroundColor: '#5EC3EA',
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
  },
  beh2oButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },

  // Scaffolding Section Styles
  scaffoldingSection: {
    paddingVertical: 40,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  scaffoldingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 40,
    maxWidth: 900,
    width: '100%',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.08,
      radius: 8,
      elevation: 2,
    }),
  },
  scaffoldingIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F0F8FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  scaffoldingTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 12,
  },
  scaffoldingSubtitle: {
    fontSize: 16,
    color: '#374151',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 16,
  },
  scaffoldingDescription: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
  },

  // Safe & Confidential Section Styles
  safeSection: {
    paddingVertical: 40,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#F8FBFF',
  },
  safeCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 40,
    maxWidth: 900,
    width: '100%',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.08,
      radius: 8,
      elevation: 2,
    }),
  },
  safeIconContainer: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F0F8FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  safeTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 8,
  },
  safeSubtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 16,
  },
  safeDescription: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 12,
  },
  safeLink: {
    fontSize: 15,
    color: '#5EC3EA',
    textDecorationLine: 'underline',
    marginTop: 8,
  },

  // Coming Soon Header Styles
  comingSoonHeader: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  comingSoonTitle: {
    fontSize: 42,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
  },
  comingSoonSubtitle: {
    fontSize: 18,
    color: '#6B7280',
    textAlign: 'center',
  },
  comingSoonHeaderMobile: {
    paddingVertical: 40,
    paddingHorizontal: 16,
  },
  comingSoonTitleMobile: {
    fontSize: 28,
  },
  comingSoonSubtitleMobile: {
    fontSize: 16,
  },

  // Feature Cards Styles
  featureCardsSection: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 40,
    backgroundColor: '#F8FBFF',
    gap: 32,
  },
  featureCardsSectionMobile: {
    flexDirection: 'column',
    justifyContent: 'flex-start',
    alignItems: 'stretch',
    paddingHorizontal: 16,
    paddingVertical: 24,
    gap: 0,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 32,
    maxWidth: 500,
    flex: 1,
    justifyContent: 'flex-start',
    position: 'relative',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.08,
      radius: 8,
      elevation: 2,
    }),
  },
  featureCardMobile: {
    flex: 0,
    flexBasis: 'auto',
    flexShrink: 0,
    flexGrow: 0,
    alignSelf: 'stretch',
    width: '100%',
    maxWidth: '100%',
    padding: 20,
    marginBottom: 24,
  },
  featureCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 20,
    gap: 16,
  },
  featureIcon: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#F0F8FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureCardTitleContainer: {
    flex: 1,
  },
  featureCardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#374151',
    marginBottom: 4,
  },
  launchDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  launchDate: {
    fontSize: 13,
    color: '#5EC3EA',
  },
  featureCardDescription: {
    fontSize: 14,
    color: '#6B7280',
    lineHeight: 22,
    marginBottom: 24,
    flex: 1,
  },
  featureCardDescriptionMobile: {
    flex: 0,
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 'auto',
  },
  // Breakthrough Section Mobile Styles
  breakthroughHeaderMobile: {
    flexDirection: 'column',
    alignItems: 'center',
  },
  breakthroughTitleMobile: {
    textAlign: 'center',
    width: '100%',
  },
  waitlistButton: {
    backgroundColor: '#5BA4CF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  waitlistButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // Building the Future Styles
  buildingFutureSection: {
    paddingVertical: 60,
    paddingHorizontal: 40,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  buildingFutureTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#374151',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
  },
  buildingFutureSubtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 800,
  },

  // Final CTA Styles
  finalCtaSection: {
    paddingVertical: 80,
    paddingHorizontal: 40,
    alignItems: 'center',
  },
  finalCtaTitle: {
    fontSize: 42,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 24,
    fontFamily: ds.typography.fontFamily.heading,
  },
  finalCtaDescription: {
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 28,
    marginBottom: 40,
    maxWidth: 600,
    opacity: 0.95,
  },
  finalCtaButtons: {
    flexDirection: 'column',
    gap: 16,
    alignItems: 'center',
    marginBottom: 32,
  },
  finalCtaPrimaryButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    minWidth: 250,
    alignItems: 'center',
  },
  finalCtaPrimaryButtonText: {
    color: '#5BA4CF',
    fontSize: 16,
    fontWeight: '600',
  },
  finalCtaSecondaryButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    minWidth: 250,
    alignItems: 'center',
  },
  finalCtaSecondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  finalCtaSubtext: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    opacity: 0.9,
  },
})
