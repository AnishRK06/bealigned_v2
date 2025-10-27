import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Platform } from 'react-native'
import { useRouter } from 'expo-router'
import { WebView } from 'react-native-webview'
import { Brain, Heart, Shield, Target, Lightbulb, Users } from 'lucide-react-native'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'

export default function HearTheWhy() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768

  const videoId = 'tVxlAcHttzI'
  const embedUrl = `https://www.youtube.com/embed/${videoId}`

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="hear-the-why" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="hear-the-why" />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero} sunriseEffect={true}>
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>Why BeAligned™</Text>
          <Text style={styles.heroSubtitle}>
            When "just behave better" isn't enough
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* Main Content */}
      <View style={styles.contentWrapper}>
        <View style={[styles.mainContent, isMobile && styles.mainContentMobile]}>

          {/* Section 1: The Challenge */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconCoral}>
                <Brain size={32} color="#F5A893" />
              </View>
              <Text style={styles.sectionTitleAligned}>The Challenge with "Just Behave Better"</Text>
            </View>
            <Text style={styles.sectionText}>
              Most programs build shame because they track your mistakes, when you know best
              how to self-advocate with your co-parent. They leave you feeling like you've failed.
            </Text>
            <Text style={styles.sectionText}>
              And their fix? "Just behave better."
            </Text>
            <Text style={styles.sectionText}>
              When we just produce these narratives, we ask our failing practice emotions or
              others, and allowing "tools" to reveal the only essential we were trying to hold it used.
            </Text>
          </View>

          {/* Section 2: The Truth */}
          <View style={styles.sectionBlue}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconBlue}>
                <Heart size={32} color={ds.colors.primary.main} />
              </View>
              <Text style={styles.sectionTitleAligned}>The Truth About Why We React</Text>
            </View>
            <Text style={styles.sectionText}>
              You don't get upset in spite of your kids — you react because of them. Fear of
              failing them drives emotion. And when you care deeply, it shows up as stress that
              must first be felt and sifted, or it simply spills out aimlessly.
            </Text>
          </View>

          {/* Section 3: What Makes BeAligned Different */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIconBlue}>
                <Shield size={32} color={ds.colors.primary.main} />
              </View>
              <Text style={styles.sectionTitleAligned}>What Makes BeAligned™ Different</Text>
            </View>
            <Text style={styles.sectionText}>
              Real tools let where we are be discussed (conflict), not between it. BeAligned™
              gives you three things they won't:
            </Text>

            {/* Three Pillars */}
            <View style={styles.pillarsContainer}>
              <View style={styles.pillarBlue}>
                <View style={styles.pillarIconBlue}>
                  <Target size={28} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.pillarTitle}>Private Space</Text>
                <Text style={styles.pillarText}>
                  A private place to name feelings without judgment
                </Text>
              </View>
              <View style={styles.pillarCoral}>
                <View style={styles.pillarIconCoral}>
                  <Lightbulb size={28} color="#F5A893" />
                </View>
                <Text style={styles.pillarTitle}>Gentle Guidance</Text>
                <Text style={styles.pillarText}>
                  Structured steps that calm emotions and clarify thoughts
                </Text>
              </View>
              <View style={styles.pillarBlue}>
                <View style={styles.pillarIconBlue}>
                  <Users size={28} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.pillarTitle}>Clear Communication</Text>
                <Text style={styles.pillarText}>
                  Child-focused messages ready to send with confidence
                </Text>
              </View>
            </View>

            <Text style={styles.sectionTextCentered}>
              BeAligned™ doesn't fight human nature — it partners with it.
            </Text>
          </View>

          {/* The Bigger Why Section */}
          <View style={styles.biggerWhySection}>
            <Text style={styles.biggerWhyTitle}>The Bigger Why</Text>
            <Text style={styles.biggerWhyText}>
              This is about safeguarding childhoods - one message at a time
            </Text>
          </View>

          {/* Video Section */}
          <View style={styles.videoSection}>
            <Text style={styles.videoTitle}>Hear the Why from Trina</Text>
            <View style={styles.videoContainer}>
              {Platform.OS === 'web' ? (
                <iframe
                  src={embedUrl}
                  style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    borderRadius: ds.borderRadius.lg,
                  }}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <WebView
                  source={{ uri: embedUrl }}
                  style={styles.webView}
                  allowsFullscreenVideo
                  javaScriptEnabled
                  domStorageEnabled
                />
              )}
            </View>
          </View>

          {/* CTA Button */}
          <View style={styles.ctaContainer}>
            <Pressable
              style={styles.ctaButton}
              onPress={() => router.push('/(auth)/signup')}
            >
              <Text style={styles.ctaButtonText}>Start Your BeAligned Journey</Text>
            </Pressable>
          </View>

        </View>
      </View>

      {/* Footer */}
      <MarketingFooter activeLink="hear-the-why" />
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
  contentWrapper: {
    flexDirection: 'row',
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: ds.spacing[10],
    paddingVertical: ds.spacing[20],
  },
  mainContent: {
    flex: 1,
    maxWidth: 900,
  },
  mainContentMobile: {
    maxWidth: '100%',
  },
  section: {
    marginBottom: ds.spacing[16],
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionBlue: {
    marginBottom: ds.spacing[16],
    backgroundColor: 'rgba(94, 195, 234, 0.08)',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[4],
    gap: ds.spacing[4],
  },
  sectionIcon: {
    width: 56,
    height: 56,
    borderRadius: ds.borderRadius.md,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[4],
  },
  sectionIconCoral: {
    width: 56,
    height: 56,
    borderRadius: ds.borderRadius.md,
    backgroundColor: 'rgba(245, 168, 147, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIconBlue: {
    width: 56,
    height: 56,
    borderRadius: ds.borderRadius.md,
    backgroundColor: 'rgba(94, 195, 234, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.heading,
  },
  sectionTitleAligned: {
    flex: 1,
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    paddingTop: 2,
  },
  sectionText: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  sectionTextCentered: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
  },
  pillarsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[4],
    marginVertical: ds.spacing[6],
  },
  pillar: {
    flex: 1,
    minWidth: 200,
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[4],
    borderLeftWidth: 4,
    borderLeftColor: ds.colors.primary.main,
  },
  pillarBlue: {
    flex: 1,
    minWidth: 200,
    backgroundColor: 'rgba(94, 195, 234, 0.08)',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[5],
    alignItems: 'center',
  },
  pillarCoral: {
    flex: 1,
    minWidth: 200,
    backgroundColor: 'rgba(245, 168, 147, 0.08)',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[5],
    alignItems: 'center',
  },
  pillarIcon: {
    width: 48,
    height: 48,
    borderRadius: ds.borderRadius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[3],
  },
  pillarIconBlue: {
    width: 48,
    height: 48,
    borderRadius: ds.borderRadius.md,
    backgroundColor: 'rgba(94, 195, 234, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[3],
  },
  pillarIconCoral: {
    width: 48,
    height: 48,
    borderRadius: ds.borderRadius.md,
    backgroundColor: 'rgba(245, 168, 147, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[3],
  },
  pillarTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
    textAlign: 'center',
  },
  pillarText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
  },
  biggerWhySection: {
    backgroundColor: 'linear-gradient(135deg, #5EC3EA 0%, #F5A893 100%)',
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[12],
    marginBottom: ds.spacing[16],
    alignItems: 'center',
    // Fallback solid color since React Native doesn't support CSS gradients in backgroundColor
    backgroundColor: '#5EC3EA',
  },
  biggerWhyTitle: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.heading,
  },
  biggerWhyText: {
    fontSize: ds.typography.fontSize.xl.size,
    color: '#FFFFFF',
    textAlign: 'center',
    opacity: 0.95,
    fontFamily: ds.typography.fontFamily.base,
  },
  videoSection: {
    marginBottom: ds.spacing[16],
    alignItems: 'center',
  },
  videoTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.heading,
    textAlign: 'center',
  },
  videoContainer: {
    width: '100%',
    maxWidth: 800,
    aspectRatio: 16 / 9,
    backgroundColor: '#000',
    borderRadius: ds.borderRadius.lg,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 8,
  },
  webView: {
    flex: 1,
    backgroundColor: '#000',
  },
  ctaContainer: {
    alignItems: 'center',
    marginTop: ds.spacing[8],
    marginBottom: ds.spacing[12],
  },
  ctaButton: {
    backgroundColor: '#F5A893',
    paddingHorizontal: 48,
    paddingVertical: 14,
    borderRadius: ds.borderRadius.md,
    ...ds.shadows.base,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'center',
  },
})
