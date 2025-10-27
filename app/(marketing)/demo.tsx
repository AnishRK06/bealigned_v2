import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import { useRouter } from 'expo-router'
import { PlayCircle } from 'lucide-react-native'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'
import { createShadow } from '../../utils/platformStyles'

export default function Demo() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 768

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="home" />

      {/* Navigation Header */}
      <NavigationHeader />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          {/* Icon */}
          <View style={styles.iconContainer}>
            <PlayCircle size={64} color="#FFFFFF" />
          </View>

          <Text style={styles.heroTitle}>Demo Coming Soon</Text>
          <Text style={styles.heroSubtitle}>
            We're creating an interactive demo that will walk you through the BeAligned reflection process.
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* Main Content */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>What to Expect</Text>
        <Text style={styles.text}>
          Our upcoming demo will show you exactly how BeAligned guides you through each step of the reflection process — from naming what's happening to crafting a calm, clear message to your co-parent.
        </Text>
        <Text style={styles.text}>
          You'll see firsthand how the system helps you pause, reflect, and respond from a place of clarity rather than reactivity.
        </Text>
      </View>

      {/* Gray Section */}
      <View style={[styles.section, styles.sectionGray]}>
        <Text style={styles.sectionTitle}>Ready to Get Started?</Text>
        <Text style={styles.text}>
          While the demo is being finalized, you can start using BeAligned today. Experience the full reflection process and see how it helps you navigate difficult conversations with confidence and calm.
        </Text>
        <Text style={styles.textCentered}>
          The best way to understand BeAligned is to use it.
        </Text>

        <Pressable
          style={styles.primaryButton}
          onPress={() => router.push('/(auth)/signup')}
        >
          <Text style={styles.primaryButtonText}>Start Using BeAligned™</Text>
        </Pressable>
      </View>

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
  hero: {
    paddingVertical: ds.spacing[20],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
    minHeight: 400,
  },
  heroContent: {
    alignItems: 'center',
    maxWidth: 700,
  },
  iconContainer: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
  },
  heroTitle: {
    fontSize: ds.typography.fontSize['5xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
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
    lineHeight: ds.typography.fontSize.xl.lineHeight + 4,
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
  sectionTitle: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.heading,
  },
  text: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 4,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  textCentered: {
    fontSize: ds.typography.fontSize.xl.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
    textAlign: 'center',
    marginTop: ds.spacing[6],
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.base,
  },
  primaryButton: {
    backgroundColor: '#5FA8D3',
    paddingHorizontal: 40,
    paddingVertical: 10,
    borderRadius: 8,
    elevation: 3,
    alignSelf: 'center',
    ...createShadow({
      color: '#000',
      offset: { width: 0, height: 3 },
      opacity: 0.2,
      radius: 6,
      elevation: 3,
    }),
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
})
