import React, { useState, useEffect } from 'react'
import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Platform, Image } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { Ionicons } from '@expo/vector-icons'
import { Compass, Target, Heart, Lightbulb, Eye, Star, Check, MessageCircle } from 'lucide-react-native'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import RippleBackground from '../../components/RippleBackground'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import { createShadow, createTextShadow } from '../../utils/platformStyles'
import MarketingFooter from '../../components/MarketingFooter'
import PulsatingHighlight from '../../components/PulsatingHighlight'
import JoinWaitlistModal from '../../components/JoinWaitlistModal'
import Svg, { Polygon, Text as SvgText, TSpan, Circle, Path } from 'react-native-svg'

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

      {/* Temporary Promotional Banner */}
      <View style={styles.promoBanner}>
        {isMobile ? (
          // Simplified mobile version
          <View style={styles.promoBannerMobileSimple}>
            <Text style={styles.promoBannerTitleMobile}>
              Free 7-Day Trial
            </Text>
            <View style={styles.promoBannerCodeBox}>
              <Text style={styles.promoBannerCodeLabel}>Code: </Text>
              <Text style={styles.promoBannerCodeHighlight}>BeBetaUser</Text>
            </View>
            <Pressable
              style={styles.promoBannerButtonMobile}
              onPress={() => router.push('/(auth)/signup')}
            >
              <Text style={styles.promoBannerButtonText}>Get Started</Text>
            </Pressable>
            <Text style={styles.promoBannerSubtextMobile}>No credit card required</Text>
          </View>
        ) : (
          // Desktop version
          <View style={styles.promoBannerContent}>
            <View style={styles.promoBannerLeft}>
              <Text style={styles.promoBannerTitle}>
                Join the BeAligned™ Community — free for 7 days with code <Text style={styles.promoBannerCode}>BeBetaUser</Text>
              </Text>
              <Text style={styles.promoBannerSubtitle}>
                No credit card. No strings. Just choice. Together we're learning, growing, and safeguarding childhoods.
              </Text>
              <Pressable
                style={({ hovered }) => [
                  styles.promoBannerButton,
                  hovered && styles.promoBannerButtonHovered
                ]}
                onPress={() => router.push('/(auth)/signup')}
              >
                <Text style={styles.promoBannerButtonText}>Start Free Trial</Text>
              </Pressable>
            </View>
            <View style={styles.promoBannerRight}>
              <View style={styles.communityLabelContainer}>
                <View style={styles.communityDot} />
                <Text style={styles.communityLabel}>COMMUNITY REFLECTIONS</Text>
              </View>
              <Text style={styles.communityCount}>{reflectionCount.toLocaleString()}</Text>
              <Text style={styles.communitySubtext}>and growing...</Text>
            </View>
          </View>
        )}
      </View>

      {/* Hero Section with Animated Wave Background */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          <View style={styles.logoHeroContainer}>
            <Image
              source={require('../../assets/be_logo.png')}
              style={styles.logoHero}
              resizeMode="contain"
            />
          </View>
          
          <Text style={styles.heroQuote}>
            "Some days it just feels like{'\n'}too much"
          </Text>

          <Text style={styles.heroDescription}>
            BeAligned™ meets you there — helping you sort through the noise and find words that give your child room to just be a kid.
          </Text>

          <View style={[styles.ctaButtons, isMobile && styles.ctaButtonsMobile]}>
            <Pressable
              style={({ hovered }) => [
                styles.primaryButton,
                hovered && styles.primaryButtonHovered,
                isMobile && styles.buttonMobile
              ]}
              onPress={() => router.push('/(auth)/signup')}
            >
              <Text style={styles.primaryButtonText}>Start Using BeAligned™</Text>
            </Pressable>

            <Pressable
              style={[styles.secondaryButton, isMobile && styles.buttonMobile]}
              onPress={() => router.push('/(marketing)/hear-the-why')}
            >
              <Text style={styles.secondaryButtonText}>Hear the Why</Text>
            </Pressable>
          </View>
        </View>
      </AnimatedWaveHero>

      {/* BeAligned™ Breakthrough Section */}
      <View style={{ backgroundColor: '#F0F8FF', width: '100%' }}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>BeAligned™ Breakthrough</Text>
          <Text style={styles.sectionSubtitle}>"It Only Takes One"</Text>

          {/* Content Box/Panel */}
          <View style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 16,
            padding: 32,
            marginTop: 24,
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.1,
            shadowRadius: 8,
            elevation: 3,
          }}>
          {/* First paragraph with tapered underline - Combined SVG graphic */}
          <View style={{ marginBottom: 24, alignItems: 'center' }}>
            <Svg
              height={isMobile ? "190" : "50"}
              width="100%"
              viewBox={isMobile ? "0 0 700 190" : "0 0 700 50"}
              style={{ maxWidth: 700 }}
            >
              {isMobile ? (
                <>
                  {/* Mobile: Two lines */}
                  <SvgText
                    x="350"
                    y="48"
                    fontSize="52"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    textAnchor="middle"
                    fill="#374151"
                  >
                    Most platforms track conflict.
                  </SvgText>
                  <SvgText
                    x="350"
                    y="120"
                    fontSize="52"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    textAnchor="middle"
                    fill="#5EC3EA"
                    fontWeight="600"
                  >
                    BeAligned™ transforms it.
                  </SvgText>
                  {/* Tapered wedge underline positioned exactly under "BeAligned™ transforms it." */}
                  <Polygon
                    points="100,142 600,148 600,154 100,154"
                    fill="#F5A893"
                    opacity="0.85"
                  />
                </>
              ) : (
                <>
                  {/* Desktop: One line */}
                  <SvgText
                    x="350"
                    y="25"
                    fontSize="18"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    textAnchor="middle"
                    fill="#374151"
                  >
                    <TSpan>Most platforms track conflict. </TSpan>
                    <TSpan fill="#5EC3EA" fontWeight="600">BeAligned™ transforms it.</TSpan>
                  </SvgText>
                  {/* Tapered wedge underline positioned exactly under "BeAligned™ transforms it." */}
                  <Polygon
                    points="365,32 575,34 575,36 365,36"
                    fill="#F5A893"
                    opacity="0.85"
                  />
                </>
              )}
            </Svg>
          </View>

          {/* Second paragraph */}
          <Text style={[styles.sectionText, { marginBottom: 20 }]}>
            You don't need both parents to sign up, agree, or play nice to begin.
          </Text>

          {/* Third paragraph */}
          <Text style={[styles.sectionText, { marginBottom: 32 }]}>
            One parent can start, reflect privately, find child-centered options, and invite collaboration — replacing reactive fights with aligned solutions.
          </Text>

          {/* Horizontal separator */}
          <View style={{
            height: 1,
            backgroundColor: '#D1D5DB',
            marginBottom: 24,
            width: '100%'
          }} />

          {/* Final sentence with multi-colored text */}
          <Text style={[styles.sectionText, { textAlign: 'center' }]}>
            <Text style={{ color: '#5EC3EA' }}>The power of </Text>
            <Text style={{ color: '#F5A893' }}>one aligned parent</Text>
            <Text style={{ color: '#5EC3EA' }}> is greater than the noise of two stuck ones.</Text>
          </Text>
          </View>
        </View>
      </View>

      {/* Built on What Works Section */}
      <View style={{ backgroundColor: '#F0F8FF', width: '100%', position: 'relative' }}>
        {/* Pulsating rings in top left */}
        <View style={{ position: 'absolute', top: 220, left: '40%', zIndex: 1 }}>
          <PulsatingHighlight color="rgba(94, 195, 234, 0.7)" ringCount={5} scale={10.0} duration={4000} outline={true} borderWidth={1}>
            <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: 'transparent' }} />
          </PulsatingHighlight>
        </View>

        <View style={styles.section}>
          {/* BeH2O Logo */}
          <View style={styles.beh2oLogo}>
            <Image
              source={require('../../assets/BeH2O_logo.png')}
              style={styles.beh2oLogoImage}
              resizeMode="contain"
            />
          </View>

          <Text style={[styles.sectionTitle, { marginBottom: 16 }]}>Built on What Works</Text>

          <Text style={[styles.sectionText, { color: '#5EC3EA', fontSize: 18, textAlign: 'center', marginBottom: 24 }]}>
            BeAligned™ is powered by BeH2O® — an evidence-based co-parenting program{'\n'}
            trusted by courts, professionals, and families.
          </Text>

          <Text style={[styles.sectionText, { textAlign: 'center', marginBottom: 20, lineHeight: 26 }]}>
            For years, BeH2O® has proven that alignment changes everything. Families who complete the{'\n'}
            program leave with calmer communication, stronger co-parenting systems, and children free to{'\n'}
            focus on being kids.
          </Text>

          <Text style={[styles.sectionText, { textAlign: 'center', marginBottom: 40, lineHeight: 26 }]}>
            BeAligned™ takes that truth digital — eliminating noise, breaking trauma loops, and showing that{'\n'}
            even one parent choosing clarity can shift an entire system.
          </Text>

          {/* Three outcomes icons */}
          <View style={{ flexDirection: isMobile ? 'column' : 'row', justifyContent: 'space-around', alignItems: 'center', marginBottom: 40, gap: isMobile ? 24 : 0 }}>
            <View style={{ alignItems: 'center', maxWidth: 250 }}>
              <View style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: '#E0F2FE',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12
              }}>
                <PulsatingHighlight color="rgba(94, 195, 234, 0.5)" ringCount={3} scale={2.0} duration={3500} outline={true} borderWidth={2}>
                  <View style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: '#5EC3EA'
                  }} />
                </PulsatingHighlight>
              </View>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#374151' }}>Calmer Communication</Text>
            </View>

            <View style={{ alignItems: 'center', maxWidth: 250 }}>
              <View style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: '#E0F2FE',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12
              }}>
                <PulsatingHighlight color="rgba(94, 195, 234, 0.5)" ringCount={3} scale={2.0} duration={3500} outline={true} borderWidth={2}>
                  <View style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: '#5EC3EA'
                  }} />
                </PulsatingHighlight>
              </View>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#374151' }}>Stronger Co-Parenting</Text>
            </View>

            <View style={{ alignItems: 'center', maxWidth: 250 }}>
              <View style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: '#E0F2FE',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 12
              }}>
                <PulsatingHighlight color="rgba(94, 195, 234, 0.5)" ringCount={3} scale={2.0} duration={3500} outline={true} borderWidth={2}>
                  <View style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    backgroundColor: '#5EC3EA'
                  }} />
                </PulsatingHighlight>
              </View>
              <Text style={{ fontSize: 16, fontWeight: '600', color: '#374151' }}>Kids Focused on Being Kids</Text>
            </View>
          </View>

          {/* Explore BeH2O Button */}
          <Pressable
            style={{
              backgroundColor: '#5EC3EA',
              paddingVertical: 14,
              paddingHorizontal: 32,
              borderRadius: 8,
              alignSelf: 'center'
            }}
            onPress={() => {
              if (typeof window !== 'undefined') {
                window.open('https://www.beh2ocoparenting.com/', '_blank')
              }
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '600' }}>Explore BeH2O®</Text>
          </Pressable>
        </View>
      </View>

      {/* Scaffolding Section */}
      <View style={styles.section}>
        <View style={styles.scaffoldingBox}>
          {/* Orange top band with curved taper - sunrise effect */}
          <Svg width="100%" height="8" viewBox="0 0 100 8" preserveAspectRatio="none" style={{ position: 'absolute', top: 0, left: 0 }}>
            <Path d="M0 8 Q25 5, 50 4 Q75 5, 100 8 L100 8 L0 8 Z" fill="#F5A893" opacity="0.6" />
          </Svg>

          {/* Icon */}
          <View style={styles.scaffoldingIconContainer}>
            <Svg width="45" height="45" viewBox="0 0 24 24" fill="none">
              {/* Outer circle */}
              <Circle cx="12" cy="12" r="10" stroke="#5EC3EA" strokeWidth="1.5" fill="none" />
              {/* Arrow rotated 45 degrees to the right */}
              <Path d="M12 6 L15 12 L12 11 L9 12 Z" fill="#F5A893" transform="rotate(45 12 12)" />
              <Path d="M12 18 L9 12 L12 13 L15 12 Z" fill="#5EC3EA" transform="rotate(45 12 12)" />
            </Svg>
          </View>

          <Text style={styles.scaffoldingTitle}>Scaffolding, Not a Crutch</Text>
          <Text style={styles.scaffoldingText}>
            BeAligned™ isn't here to speak for you. It's here to steady you. Like scaffolding, it gives you structure while you build your own strength and voice. The system adapts as your situation evolves, keeping you grounded in your values while you grow the confidence to handle what comes your way.
          </Text>
        </View>
      </View>

      {/* Safe & Confidential Section */}
      <View style={[styles.section, styles.sectionGray]}>
        {/* Icon */}
        <View style={styles.safeIconContainer}>
          <Svg width="48" height="48" viewBox="0 0 24 24" fill="none">
            {/* Shield outline in blue */}
            <Path
              d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"
              stroke="#5EC3EA"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            {/* Checkmark in orange/coral */}
            <Path
              d="M9 12l2 2 4-4"
              stroke="#F5A893"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </View>

        <Text style={styles.sectionTitle}>Safe & Confidential</Text>
        <Text style={[styles.sectionText, { fontWeight: '600', color: '#5EC3EA' }]}>
          Show proof you've reflected — without sharing your private words.
        </Text>
        <Text style={styles.sectionText}>
          Everything in BeAligned™ is designed to stay private and secure.
        </Text>
        <Text style={styles.sectionText}>
          BeAligned is designed with your privacy in mind. All data is encrypted in transit and at rest, with strict access controls and no sharing of personal information.
        </Text>
        <Text style={styles.sectionText}>
          You always have the option to generate a Proof of Reflection certificate that shows your progress — not your personal content.
        </Text>
        <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16, flexWrap: 'wrap' }}>
          <Text style={styles.sectionText}>Read our full </Text>
          <Pressable onPress={() => router.push('/(marketing)/privacy')}>
            <Text style={[styles.sectionText, { color: '#5EC3EA', textDecorationLine: 'underline' }]}>Privacy Policy</Text>
          </Pressable>
          <Text style={styles.sectionText}> and </Text>
          <Pressable onPress={() => router.push('/(marketing)/terms')}>
            <Text style={[styles.sectionText, { color: '#5EC3EA', textDecorationLine: 'underline' }]}>Terms</Text>
          </Pressable>
          <Text style={styles.sectionText}>.</Text>
        </View>
      </View>

      {/* How BeAligned™ Works Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>How BeAligned™ Works</Text>

        <Text style={[styles.sectionText, { fontSize: 18, marginBottom: 48, maxWidth: 900 }]}>
          A simple, guided process that helps you pause, reflect, and realign before you hit send.
        </Text>

        {/* Icons Row */}
        <View style={styles.stepsIconsRow}>
          {[
            { icon: Target, label: 'Issue', description: 'Name what\'s happening in calm words.' },
            { icon: Heart, label: 'Feelings', description: 'Notice what\'s beneath the surface.' },
            { icon: Lightbulb, label: 'Why', description: 'Connect to your deeper purpose.' },
            { icon: Eye, label: 'Perspective', description: 'Consider your co-parent\'s and child\'s view.' },
            { icon: Star, label: 'Options', description: 'Explore possible ways forward.' },
            { icon: Check, label: 'Choose', description: 'Pick what best supports your child.' },
            { icon: MessageCircle, label: 'Message', description: 'Share with calm, clear words.' }
          ].map((step, index) => {
            const IconComponent = step.icon;
            return (
              <React.Fragment key={index}>
                <View style={styles.stepColumnItem}>
                  <View style={styles.stepCircleBlue}>
                    <IconComponent size={20} color="#FFFFFF" />
                  </View>
                  <Text style={styles.stepLabelTitle}>{step.label}</Text>
                  <Text style={styles.stepLabelDescription}>{step.description}</Text>
                </View>
                {index < 6 && <Text style={styles.stepArrow}>→</Text>}
              </React.Fragment>
            );
          })}
        </View>

        <Text style={[styles.sectionText, { fontSize: 18, marginTop: 48, marginBottom: 32 }]}>
          Each step guides you deeper into understanding your situation and your options, so you can respond from a place of clarity rather than reactivity.
        </Text>

        <Pressable style={styles.demoButton} onPress={() => router.push('/(marketing)/demo')}>
          <Text style={styles.demoButtonText}>Watch the Demo</Text>
        </Pressable>
      </View>

      {/* Coming Soon Section */}
      <View style={styles.section}>
        <Text style={styles.comingSoonMainTitle}>Coming Soon to BeAligned™</Text>
        <Text style={styles.comingSoonSubtitle}>Expanding alignment from the home to the community.</Text>

        <View style={[styles.comingSoonCardsGrid, isMobile && styles.comingSoonCardsGridMobile]}>
          {/* BeAligned Families Card */}
          <View style={[styles.comingSoonCardWhite, isMobile && styles.comingSoonCardMobile]}>
            <View style={styles.comingSoonCardHeader}>
              <Ionicons name="home-outline" size={40} color="#5BA4CF" />
              <View style={styles.comingSoonCardTitleContainer}>
                <Text style={styles.comingSoonCardTitle}>BeAligned™ Families</Text>
                <View style={styles.launchDateContainer}>
                  <Ionicons name="calendar-outline" size={16} color="#F9A8A8" />
                  <Text style={styles.launchDate}>Launching Late Spring 2026</Text>
                </View>
              </View>
            </View>
            <Text style={styles.comingSoonCardDescription}>
              With BeAligned™, one parent can begin the process and invite the other to collaborate — no joint sign-up required. Each parent reflects privately, while BeAligned™ serves as the collaborator that brings both perspectives forward. The system then generates child-centered options that parents can anonymously rank, reducing the need for direct back-and-forth and making agreements easier to reach. The result is a calmer, safer path to resolution that supports even the most difficult dynamics while keeping the focus on children.
            </Text>
            <Pressable
              style={styles.joinWaitlistButton}
              onPress={() => {
                setWaitlistType('families')
                setShowWaitlistModal(true)
              }}
            >
              <Text style={styles.joinWaitlistButtonText}>Join the Waitlist</Text>
            </Pressable>
          </View>

          {/* BeAligned Partners Card */}
          <View style={[styles.comingSoonCardWhite, isMobile && styles.comingSoonCardMobile]}>
            <View style={styles.comingSoonCardHeader}>
              <Ionicons name="people-outline" size={40} color="#5BA4CF" />
              <View style={styles.comingSoonCardTitleContainer}>
                <Text style={styles.comingSoonCardTitle}>BeAligned™ Partners</Text>
                <View style={styles.launchDateContainer}>
                  <Ionicons name="calendar-outline" size={16} color="#F9A8A8" />
                  <Text style={styles.launchDate}>Launching Fall 2026</Text>
                </View>
              </View>
            </View>
            <Text style={styles.comingSoonCardDescription}>
              Schools, childcare providers, courts, and healthcare teams can use BeAligned™ to invite parents into structured collaboration. Each parent keeps their private reflection space, while BeAligned™ gathers both perspectives, highlights shared purpose, and generates child-centered options. Parents can then anonymously rank solutions, making agreements easier to reach and reducing pressure on professionals. The result is a clearer process, stronger alignment, and healthier systems of support for children.
            </Text>
            <Pressable
              style={styles.joinWaitlistButton}
              onPress={() => {
                setWaitlistType('partners')
                setShowWaitlistModal(true)
              }}
            >
              <Text style={styles.joinWaitlistButtonText}>Join the Waitlist</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Join Waitlist Modal */}
      <JoinWaitlistModal
        visible={showWaitlistModal}
        onClose={() => setShowWaitlistModal(false)}
        waitlistType={waitlistType}
      />

      {/* Building the Future Section */}
      <View style={[styles.section, styles.buildingFutureSection]}>
        <Text style={styles.buildingFutureTitle}>Building the Future of Family Communication</Text>
        <Text style={styles.buildingFutureSubtitle}>
          Each expansion of BeAligned™ maintains the core principle: private reflection leads to aligned action, keeping children at the center of every decision.
        </Text>
      </View>

      {/* Find Your Alignment CTA Section */}
      <AnimatedWaveHero style={styles.findAlignmentCTA}>
        <Text style={styles.findAlignmentTitle}>Ready to Find Your Alignment?</Text>
        <Text style={styles.findAlignmentDescription}>
          Safeguarding childhoods means supporting parents with private, judgment-free tools that move families forward— one message at a time.
        </Text>

        <View style={styles.findAlignmentButtons}>
          <Pressable
            style={styles.findAlignmentPrimaryButton}
            onPress={() => router.push('/(auth)/signup')}
          >
            <Text style={styles.findAlignmentPrimaryButtonText}>Get Started Today →</Text>
          </Pressable>

          <Pressable
            style={styles.findAlignmentSecondaryButton}
            onPress={() => router.push('/(marketing)/our-story')}
          >
            <Text style={styles.findAlignmentSecondaryButtonText}>Read Our Story</Text>
          </Pressable>
        </View>

        <Text style={styles.findAlignmentSubtext}>
          Join families already creating healthier conversations
        </Text>
      </AnimatedWaveHero>

      {/* Footer */}
      <MarketingFooter />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
  },
  promoBanner: {
    backgroundColor: '#F0F9FF',
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#BAE6FD',
    width: '100%',
    overflow: 'hidden',
  },
  promoBannerContent: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 48,
    flexWrap: 'wrap',
  },
  promoBannerMobileSimple: {
    alignItems: 'center',
    width: '100%',
    maxWidth: '100%',
  },
  promoBannerLeft: {
    flex: 1.5,
    alignItems: 'flex-start',
    minWidth: 320,
  },
  promoBannerTitleMobile: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0EA5E9',
    marginBottom: 10,
    textAlign: 'center',
  },
  promoBannerCodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  promoBannerCodeLabel: {
    fontSize: 14,
    color: '#0C4A6E',
    fontWeight: '500',
  },
  promoBannerCodeHighlight: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0EA5E9',
  },
  promoBannerButtonMobile: {
    backgroundColor: '#F4A582',
    paddingHorizontal: 32,
    paddingVertical: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  promoBannerSubtextMobile: {
    fontSize: 12,
    color: '#64748B',
    fontStyle: 'italic',
  },
  promoBannerRight: {
    backgroundColor: '#F8FBFF',
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 28,
    alignItems: 'center',
    minWidth: 220,
    maxWidth: 240,
    borderWidth: 1,
    borderColor: '#E0F2FE',
    ...createShadow({
      color: '#0EA5E9',
      offset: { width: 0, height: 8 },
      opacity: 0.15,
      radius: 24,
      elevation: 8,
    }),
  },
  communityLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  communityDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF8A65',
  },
  communityLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#7DD3FC',
    letterSpacing: 1.5,
  },
  communityCount: {
    fontSize: 48,
    fontWeight: '700',
    color: '#38BDF8',
    marginBottom: 4,
    letterSpacing: -2,
    lineHeight: 48,
  },
  communitySubtext: {
    fontSize: 14,
    color: '#7DD3FC',
    fontWeight: '400',
  },
  promoBannerTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#0EA5E9',
    marginBottom: 12,
    lineHeight: 30,
    maxWidth: 600,
  },
  promoBannerCode: {
    fontWeight: '700',
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  promoBannerSubtitle: {
    fontSize: 15,
    color: '#0C4A6E',
    marginBottom: 20,
    lineHeight: 22,
    maxWidth: 550,
  },
  promoBannerButton: {
    backgroundColor: '#F4A582',
    paddingHorizontal: 24,
    paddingVertical: 8,
    borderRadius: 8,
    transition: 'all 0.3s ease',
  },
  promoBannerButtonHovered: {
    backgroundColor: '#E8886F',
    transform: [{ scale: 1.05 }],
  },
  promoBannerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  hero: {
    paddingVertical: ds.spacing[12],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
    minHeight: 400,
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
    elevation: 4,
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
  heroQuote: {
    fontSize: 43,  // Reduced from 48px (5xl) by ~10%
    fontStyle: 'normal',
    color: ds.colors.text.inverse,
    textAlign: 'center',
    marginBottom: ds.spacing[3],
    fontWeight: ds.typography.fontWeight.bold,
    fontFamily: ds.typography.fontFamily.heading,
    ...createTextShadow({
      color: 'rgba(0, 0, 0, 0.1)',
      offset: { width: 0, height: 1 },
      radius: 2,
    }),
  },
  heroDescription: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    marginBottom: ds.spacing[8],
    opacity: 0.95,
    fontFamily: ds.typography.fontFamily.base,
  },
  ctaButtons: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  heroSubtext: {
    fontSize: 16,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    opacity: 0.9,
    fontFamily: ds.typography.fontFamily.base,
  },
  primaryButton: {
    backgroundColor: '#5FA8D3',
    paddingHorizontal: 40,
    paddingVertical: 10,
    borderRadius: 8,
    elevation: 3,
    transition: 'all 0.3s ease',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 3 },
      opacity: 0.2,
      radius: 6,
      elevation: 3,
    }),
  },
  primaryButtonHovered: {
    backgroundColor: '#78C0DC',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  secondaryButton: {
    backgroundColor: '#FF9B7D',
    paddingHorizontal: 32,
    paddingVertical: 8,
    borderRadius: 8,
    elevation: 2,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.15,
      radius: 4,
      elevation: 2,
    }),
  },
  secondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  section: {
    paddingVertical: ds.spacing[20],
    paddingHorizontal: ds.spacing[10],
    maxWidth: 900,
    width: '100%',
    alignSelf: 'center',
  },
  sectionGray: {
    backgroundColor: ds.colors.background.secondary,
  },
  sectionBlue: {
    backgroundColor: ds.colors.primary.lightest,
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.heading,
  },
  sectionSubtitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    color: ds.colors.primary.main,
    textAlign: 'center',
    marginBottom: ds.spacing[8],
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  sectionText: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    marginBottom: ds.spacing[5],
    fontFamily: ds.typography.fontFamily.base,
  },
  beh2oLogo: {
    alignSelf: 'center',
    marginBottom: 24,
  },
  beh2oLogoImage: {
    width: 515,
    height: 206,
  },
  principlesRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 60,
    marginTop: 40,
    marginBottom: 32,
  },
  principle: {
    alignItems: 'center',
    width: 140,
  },
  principleTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333333',
    marginTop: 12,
    marginBottom: 4,
    fontFamily: ds.typography.fontFamily.base,
  },
  principleText: {
    fontSize: 14,
    color: '#666666',
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },
  learnMoreButton: {
    alignSelf: 'center',
    borderWidth: 2,
    borderColor: '#4A90E2',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 4,
  },
  learnMoreText: {
    color: '#4A90E2',
    fontSize: 16,
    fontWeight: '500',
    fontFamily: ds.typography.fontFamily.base,
  },
  securityFeatures: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 40,
    marginTop: 32,
  },
  securityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  securityText: {
    fontSize: 14,
    color: '#666666',
    fontFamily: ds.typography.fontFamily.base,
  },
  stepsIconsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 0,
    marginBottom: 24,
    flexWrap: 'wrap',
  },
  stepColumnItem: {
    alignItems: 'center',
    width: 90,
  },
  stepCircleBlue: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#5BA4CF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  stepArrow: {
    fontSize: 16,
    color: '#999',
    marginHorizontal: 4,
    marginTop: 16,
  },
  stepLabelTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },
  stepLabelDescription: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
    fontFamily: ds.typography.fontFamily.base,
  },
  demoButton: {
    alignSelf: 'center',
    backgroundColor: '#5BA4CF',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    elevation: 2,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 2 },
      opacity: 0.1,
      radius: 4,
      elevation: 2,
    }),
  },
  demoButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: ds.typography.fontFamily.base,
  },
  comingSoonMainTitle: {
    fontSize: 42,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
  },
  comingSoonSubtitle: {
    fontSize: 20,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 64,
    fontFamily: ds.typography.fontFamily.base,
  },
  comingSoonCardsGrid: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 48,
    marginBottom: 32,
    paddingHorizontal: ds.spacing[4],
  },
  comingSoonCardsGridMobile: {
    flexDirection: 'column',
    gap: 32,
    paddingHorizontal: ds.spacing[6],
  },
  comingSoonCardWhite: {
    backgroundColor: '#FFFFFF',
    padding: 40,
    borderRadius: 12,
    width: 550,
    maxWidth: '100%',
    elevation: 4,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 4 },
      opacity: 0.1,
      radius: 12,
      elevation: 4,
    }),
  },
  comingSoonCardMobile: {
    padding: 24,
    width: '100%',
  },
  comingSoonCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 24,
    gap: 16,
  },
  comingSoonCardTitleContainer: {
    flex: 1,
  },
  comingSoonCardTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 8,
    fontFamily: ds.typography.fontFamily.heading,
  },
  launchDateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  launchDate: {
    fontSize: 14,
    color: '#F9A8A8',
    fontFamily: ds.typography.fontFamily.base,
  },
  comingSoonCardDescription: {
    fontSize: 16,
    color: '#4B5563',
    lineHeight: 26,
    marginBottom: 28,
    fontFamily: ds.typography.fontFamily.base,
  },
  joinWaitlistButton: {
    backgroundColor: '#5BA4CF',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    alignSelf: 'stretch',
    alignItems: 'center',
  },
  joinWaitlistButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: ds.typography.fontFamily.base,
  },
  buildingFutureSection: {
    backgroundColor: '#F9FAFB',
    paddingVertical: 80,
  },
  buildingFutureTitle: {
    fontSize: 38,
    fontWeight: '700',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 24,
    fontFamily: ds.typography.fontFamily.heading,
  },
  buildingFutureSubtitle: {
    fontSize: 20,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 32,
    maxWidth: 900,
    alignSelf: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },
  findAlignmentCTA: {
    paddingVertical: 80,
    paddingHorizontal: 40,
    alignItems: 'center',
  },
  findAlignmentTitle: {
    fontSize: 42,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 24,
    fontFamily: ds.typography.fontFamily.heading,
  },
  findAlignmentDescription: {
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 28,
    marginBottom: 40,
    maxWidth: 700,
    opacity: 0.95,
    fontFamily: ds.typography.fontFamily.base,
  },
  findAlignmentButtons: {
    flexDirection: 'column',
    gap: 16,
    alignItems: 'center',
    marginBottom: 32,
  },
  findAlignmentPrimaryButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    minWidth: 250,
    alignItems: 'center',
  },
  findAlignmentPrimaryButtonText: {
    color: '#5BA4CF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: ds.typography.fontFamily.base,
  },
  findAlignmentSecondaryButton: {
    backgroundColor: 'transparent',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    minWidth: 250,
    alignItems: 'center',
  },
  findAlignmentSecondaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: ds.typography.fontFamily.base,
  },
  findAlignmentSubtext: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    opacity: 0.9,
    fontFamily: ds.typography.fontFamily.base,
  },
  newsletterText: {
    fontSize: 16,
    color: '#FFFFFF',
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },
  finalCTA: {
    paddingVertical: 100,
    paddingHorizontal: 40,
    alignItems: 'center',
  },
  finalCTATitle: {
    fontSize: 36,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.heading,
  },
  finalCTAText: {
    fontSize: 18,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 32,
    opacity: 0.95,
    fontFamily: ds.typography.fontFamily.base,
  },
  finalCTAButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 56,
    paddingVertical: 18,
    borderRadius: 8,
    elevation: 4,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 4 },
      opacity: 0.15,
      radius: 12,
      elevation: 4,
    }),
  },
  finalCTAButtonText: {
    color: '#4A90E2',
    fontSize: 18,
    fontWeight: '600',
    fontFamily: ds.typography.fontFamily.base,
  },
  footer: {
    backgroundColor: ds.colors.neutral[800],
    paddingVertical: ds.spacing[10],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
  },
  footerLogoImage: {
    width: 120,
    height: 32,
    marginBottom: 24,
    tintColor: '#FFFFFF',
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  footerLink: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[300],
    fontFamily: ds.typography.fontFamily.base,
  },
  footerDivider: {
    color: '#666666',
    marginHorizontal: 12,
    fontFamily: ds.typography.fontFamily.base,
  },
  footerDisclaimer: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.neutral[400],
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.xs.lineHeight + 2,
    fontFamily: ds.typography.fontFamily.base,
  },
  testimonialsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 24,
    marginTop: 32,
  },
  testimonialCard: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 8,
    width: 320,
    elevation: 1,
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 1 },
      opacity: 0.05,
      radius: 2,
      elevation: 1,
    }),
  },
  testimonialQuote: {
    fontSize: 16,
    color: '#666666',
    lineHeight: 24,
    fontStyle: 'italic',
    marginBottom: 16,
    fontFamily: ds.typography.fontFamily.base,
  },
  testimonialAuthor: {
    fontSize: 14,
    color: '#999999',
    fontWeight: '500',
    fontFamily: ds.typography.fontFamily.base,
  },
  faqContainer: {
    marginTop: 32,
  },
  faqItem: {
    marginBottom: 24,
    paddingBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  faqQuestion: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333333',
    marginBottom: 8,
    fontFamily: ds.typography.fontFamily.base,
  },
  faqAnswer: {
    fontSize: 16,
    color: '#666666',
    lineHeight: 24,
    fontFamily: ds.typography.fontFamily.base,
  },
  moreQuestionsButton: {
    alignSelf: 'center',
    marginTop: 32,
  },
  moreQuestionsText: {
    fontSize: 16,
    color: '#4A90E2',
    fontWeight: '500',
    fontFamily: ds.typography.fontFamily.base,
  },
  ctaButtonsMobile: {
    flexDirection: 'column',
    width: '100%',
  },
  buttonMobile: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  principlesRowMobile: {
    flexDirection: 'column',
    gap: 24,
  },
  comingSoonGridMobile: {
    flexDirection: 'column',
    gap: 24,
  },
  testimonialsGridMobile: {
    flexDirection: 'column',
    gap: 16,
  },
  scaffoldingBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  scaffoldingIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: '#F9F9F9',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: 32,
    marginBottom: 24,
  },
  safeIconContainer: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: 'rgba(94, 195, 234, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginTop: -48,
    marginBottom: 24,
  },
  scaffoldingTitle: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.heading,
  },
  scaffoldingText: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    paddingHorizontal: ds.spacing[8],
    paddingBottom: ds.spacing[8],
    fontFamily: ds.typography.fontFamily.base,
  },
})