import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Image } from 'react-native'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { Heart } from 'lucide-react-native'
import Svg, { Circle } from 'react-native-svg'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'

export default function OurStory() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="our-story" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="our-story" />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>Our Story</Text>
          <Text style={styles.heroSubtitle}>
            Transforming how parents communicate —
          </Text>
          <Text style={[styles.heroSubtitle, { marginTop: ds.spacing[2] }]}>
            because when parents align, children thrive.
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* Main Content with Sidebar */}
      <View style={styles.contentWrapper}>
        <View style={[styles.mainContent, isMobile && styles.mainContentMobile]}>

          {/* Where it started */}
          <View style={[styles.section, styles.boxWhite]}>
            <View style={styles.coloredBalls}>
              <Svg width="60" height="20" viewBox="0 0 60 20">
                <Circle cx="10" cy="10" r="7" fill="#5EC3EA" />
                <Circle cx="28" cy="10" r="5.6" fill="#F5A893" />
                <Circle cx="44" cy="10" r="4.5" fill="#5EC3EA" />
              </Svg>
            </View>
            <Text style={styles.sectionTitle}>Where it started — and why it matters</Text>
            <Text style={styles.text}>
              BeAligned™ was born from years of frontline work with families. Its creator — an attorney, mediator, social worker, and Certified Divorce Coach® — witnessed what happens when parents are handed tools that only document conflict instead of transforming it. Families don't need more records of their struggles — they need support that helps them show up differently, for themselves and for their children.
            </Text>
          </View>

          {/* From BeH2O to BeAligned */}
          <View style={[styles.section, styles.boxBlue]}>
            <View style={styles.coloredBalls}>
              <Svg width="60" height="20" viewBox="0 0 60 20">
                <Circle cx="10" cy="10" r="7" fill="#5EC3EA" />
                <Circle cx="28" cy="10" r="5.6" fill="#F5A893" />
                <Circle cx="44" cy="10" r="4.5" fill="#5EC3EA" />
              </Svg>
            </View>
            <Text style={styles.sectionTitle}>From BeH2O® to BeAligned™</Text>
            <Text style={styles.text}>
              BeH2O® was designed to give parents a system that works. Backed by research and trusted by families and professionals, it consistently helped parents move from destructive conflict to stability. Families left with calmer communication, stronger co-parenting systems, and safeguarded childhoods.
            </Text>
            <Text style={styles.text}>
              Yet not every parent could attend a class. Not every professional could reach every family. And not every child had time to wait.
            </Text>
            <Text style={styles.text}>
              BeAligned™ grew to fill that gap — carrying the same proven process into an easy-to-use digital tool. It provides a private space for parents to reflect on fears and feelings, discover their Why, and shape words that are clear, respectful, and listener-ready.
            </Text>
          </View>

          {/* What Guides This Work */}
          <View style={[styles.section, styles.boxWhite]}>
            <View style={styles.coloredBalls}>
              <Svg width="60" height="20" viewBox="0 0 60 20">
                <Circle cx="10" cy="10" r="7" fill="#5EC3EA" />
                <Circle cx="28" cy="10" r="5.6" fill="#F5A893" />
                <Circle cx="44" cy="10" r="4.5" fill="#5EC3EA" />
              </Svg>
            </View>
            <Text style={styles.sectionTitle}>What Guides This Work</Text>
            <Text style={styles.text}>
              We use a small set of values to make decisions — what we build, what we don't, and how we show up.
            </Text>
            <Text style={styles.valueTitle}>Intentionality</Text>
            <Text style={styles.text}>
              We don't rush. We choose what belongs and leave the rest out.
            </Text>
            <Text style={styles.valueTitle}>Authenticity</Text>
            <Text style={styles.text}>
              We don't perform or script behavior. We work with what's real.
            </Text>
            <Text style={styles.valueTitle}>Agility</Text>
            <Text style={styles.text}>
              We listen, learn, and adjust — without losing direction.
            </Text>
            <Text style={styles.valueTitle}>Agency</Text>
            <Text style={styles.text}>
              The choice stays with the parent. Always.
            </Text>
            <Text style={[styles.text, { marginTop: ds.spacing[4] }]}>
              That's it.
            </Text>
            <Text style={styles.text}>
              Those values keep the work focused and the child at the center.
            </Text>
          </View>

          {/* Safeguarding childhoods */}
          <View style={[styles.section, styles.boxWhite]}>
            <View style={styles.coloredBalls}>
              <Svg width="60" height="20" viewBox="0 0 60 20">
                <Circle cx="10" cy="10" r="7" fill="#F5A893" />
                <Circle cx="28" cy="10" r="5.6" fill="#5EC3EA" />
                <Circle cx="44" cy="10" r="4.5" fill="#5EC3EA" />
              </Svg>
            </View>
            <Text style={styles.sectionTitle}>Safeguarding childhoods, one message at a time</Text>
            <Text style={styles.text}>
              This work isn't about fighting human nature — it's about partnering with it. Parents don't get upset in spite of their kids; they react because of them. Fear of getting it wrong often spills out as reactivity.
            </Text>
            <Text style={styles.text}>
              BeAligned™ helps parents pause long enough to step out of survival mode and into reflection. It's a tool for resilience — one that keeps communication child-focused and builds stability where it matters most: at home.
            </Text>
          </View>

          {/* Final Message */}
          <View style={[styles.section, styles.boxBlue]}>
            <View style={styles.coloredBalls}>
              <Svg width="60" height="20" viewBox="0 0 60 20">
                <Circle cx="10" cy="10" r="7" fill="#5EC3EA" />
                <Circle cx="28" cy="10" r="5.6" fill="#F5A893" />
                <Circle cx="44" cy="10" r="4.5" fill="#5EC3EA" />
              </Svg>
            </View>
            <Text style={styles.sectionTitle}>
              BeAligned™ is more than a tool — it's a commitment to families, to children, and to the belief that when parents align, children thrive.
            </Text>
          </View>

          {/* CTA Button */}
          <View style={styles.ctaContainer}>
            <Pressable
              style={styles.ctaButton}
              onPress={() => router.push('/')}
            >
              <Text style={styles.ctaButtonText}>← Return to Home</Text>
            </Pressable>
          </View>

          {/* Mobile - Notes from Trina */}
          {!isDesktop && (
            <LinearGradient
              colors={['rgba(94, 195, 234, 0.06)', 'rgba(255, 255, 255, 0.98)', 'rgba(255, 255, 255, 1)']}
              locations={[0, 0.25, 0.4]}
              start={{ x: 0, y: 0 }}
              end={{ x: 0.8, y: 0.35 }}
              style={styles.mobileTrinaSection}
            >
              <View style={styles.mobileTrinaContent}>
                {/* Header with heart icon */}
                <View style={styles.sidebarHeader}>
                  <LinearGradient
                    colors={['rgba(229, 231, 235, 0.6)', 'rgba(255, 255, 255, 1)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.heartIconContainer}
                  >
                    <Heart size={24} color="#5EC3EA" fill="none" />
                  </LinearGradient>
                </View>
                <Text style={styles.sidebarTitle}>A Note from Trina</Text>

                <View style={styles.sidebarImageContainer}>
                  <Image
                    source={require('../../assets/trina.avif')}
                    style={styles.sidebarImage}
                    resizeMode="cover"
                  />
                </View>
                <Text style={styles.sidebarHeading}>Hi, I'm Trina.</Text>
                <Text style={styles.sidebarBody}>
                  For over two decades, I've worked in courtrooms, classrooms, and coaching rooms, walking alongside families through some of their hardest seasons. I built BeAligned™ because I believe every child deserves a safeguarded childhood — and every parent deserves tools that work with their humanity, not against it.
                </Text>
                <Text style={styles.sidebarSignature}>with gratitude, ♡ Trina</Text>

                {/* Decorative bars */}
                <View style={styles.decorativeBars}>
                  <View style={[styles.bar, styles.barBlue, styles.barLong]} />
                  <View style={[styles.bar, styles.barCoral, styles.barShort]} />
                  <View style={[styles.bar, styles.barBlue, styles.barLong]} />
                </View>
              </View>
            </LinearGradient>
          )}

        </View>

        {/* Sidebar - Notes from Trina (Desktop) */}
        {isDesktop && (
          <LinearGradient
            colors={['rgba(94, 195, 234, 0.06)', 'rgba(255, 255, 255, 0.98)', 'rgba(255, 255, 255, 1)']}
            locations={[0, 0.25, 0.4]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.8, y: 0.35 }}
            style={styles.sidebarGradient}
          >
            <View style={styles.sidebar}>
              {/* Header with heart icon */}
              <View style={styles.sidebarHeader}>
                <LinearGradient
                  colors={['rgba(229, 231, 235, 0.6)', 'rgba(255, 255, 255, 1)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.heartIconContainer}
                >
                  <Heart size={24} color="#5EC3EA" fill="none" />
                </LinearGradient>
              </View>
              <Text style={styles.sidebarTitle}>A Note from Trina</Text>

              <View style={styles.sidebarImageContainer}>
                <Image
                  source={require('../../assets/trina.avif')}
                  style={styles.sidebarImage}
                  resizeMode="cover"
                />
              </View>
              <Text style={styles.sidebarHeading}>Hi, I'm Trina.</Text>
              <Text style={styles.sidebarBody}>
                For over two decades, I've worked in courtrooms, classrooms, and coaching rooms, walking alongside families through some of their hardest seasons. I built BeAligned™ because I believe every child deserves a safeguarded childhood — and every parent deserves tools that work with their humanity, not against it.
              </Text>
              <Text style={styles.sidebarSignature}>with gratitude, ♡ Trina</Text>

              {/* Decorative bars */}
              <View style={styles.decorativeBars}>
                <View style={[styles.bar, styles.barBlue, styles.barLong]} />
                <View style={[styles.bar, styles.barCoral, styles.barShort]} />
                <View style={[styles.bar, styles.barBlue, styles.barLong]} />
              </View>
            </View>
          </LinearGradient>
        )}
      </View>

      {/* Footer */}
      <MarketingFooter activeLink="our-story" />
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
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: ds.spacing[10],
    paddingVertical: ds.spacing[20],
    gap: 60,
  },
  mainContent: {
    flex: 1,
    maxWidth: 700,
  },
  mainContentMobile: {
    maxWidth: '100%',
  },
  section: {
    marginBottom: ds.spacing[12],
    position: 'relative',
  },
  boxWhite: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius['3xl'],
    padding: ds.spacing[6],
    borderLeftWidth: 4,
    borderLeftColor: '#5EC3EA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  boxBlue: {
    backgroundColor: 'rgba(94, 195, 234, 0.08)',
    borderRadius: ds.borderRadius['3xl'],
    padding: ds.spacing[6],
  },
  coloredBalls: {
    marginBottom: ds.spacing[4],
    alignItems: 'flex-start',
  },
  blueBorderLeft: {
    borderLeftWidth: 4,
    borderLeftColor: '#5EC3EA',
    paddingLeft: ds.spacing[4],
    marginBottom: ds.spacing[6],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: 0,
    fontFamily: ds.typography.fontFamily.heading,
    lineHeight: ds.typography.fontSize['2xl'].lineHeight,
  },
  text: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.base,
  },
  valueTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginTop: ds.spacing[3],
    marginBottom: ds.spacing[1],
    fontFamily: ds.typography.fontFamily.heading,
  },
  ctaContainer: {
    alignItems: 'flex-start',
    marginTop: ds.spacing[8],
    marginBottom: ds.spacing[8],
  },
  ctaButton: {
    backgroundColor: '#F5A893',
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    ...ds.shadows.base,
  },
  ctaButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  sidebarGradient: {
    width: 260,
    flexShrink: 0,
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[5],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.9)',
    borderLeftColor: 'rgba(255, 255, 255, 0.9)',
    position: 'sticky' as any,
    top: 100,
    alignSelf: 'flex-start',
  },
  sidebar: {
    width: '100%',
  },
  sidebarHeader: {
    alignItems: 'flex-start',
    marginBottom: ds.spacing[2],
  },
  heartIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
  },
  sidebarTitle: {
    fontSize: 19,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    textAlign: 'left',
    marginBottom: ds.spacing[4],
  },
  sidebarImageContainer: {
    width: '100%',
    height: 140,
    borderRadius: ds.borderRadius.lg,
    overflow: 'hidden',
    marginBottom: ds.spacing[4],
    borderWidth: 3,
    borderColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 1,
    elevation: 1,
  },
  sidebarImage: {
    width: '100%',
    height: '100%',
  },
  sidebarHeading: {
    fontSize: 31,
    color: '#6b9fc9',
    fontFamily: '"Brush Script MT", "Lucida Handwriting", "Apple Chancery", cursive',
    fontWeight: '300',
    lineHeight: 1.8 * 31,
    marginBottom: ds.spacing[4],
  },
  sidebarBody: {
    fontSize: 23,
    color: '#6b9fc9',
    fontFamily: '"Brush Script MT", "Lucida Handwriting", "Apple Chancery", cursive',
    fontWeight: '300',
    lineHeight: 1.5 * 23,
    marginBottom: ds.spacing[4],
  },
  sidebarSignature: {
    fontSize: 32,
    color: '#6b9fc9',
    fontFamily: '"Brush Script MT", "Lucida Handwriting", "Apple Chancery", cursive',
    fontWeight: '300',
    marginTop: ds.spacing[6],
    marginBottom: ds.spacing[4],
  },
  decorativeBars: {
    flexDirection: 'row',
    gap: 4,
    marginTop: ds.spacing[2],
    width: '50%',
    alignSelf: 'center',
  },
  bar: {
    height: 4,
    borderRadius: 2,
  },
  barBlue: {
    backgroundColor: '#5EC3EA',
    flex: 2,
  },
  barCoral: {
    backgroundColor: '#F5A893',
    flex: 1,
  },
  barLong: {
    // Not used
  },
  barShort: {
    // Not used
  },
  mobileTrinaSection: {
    marginTop: ds.spacing[12],
    marginBottom: ds.spacing[12],
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[5],
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    borderTopWidth: 1.5,
    borderLeftWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.9)',
    borderLeftColor: 'rgba(255, 255, 255, 0.9)',
  },
  mobileTrinaContent: {
    width: '100%',
  },
})
