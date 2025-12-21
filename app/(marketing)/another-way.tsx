import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Image, Linking } from 'react-native'
import { useRouter } from 'expo-router'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'

export default function AnotherWay() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 1024
  const isMobile = width < 768

  const handleExternalLink = (url: string) => {
    Linking.openURL(url)
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="another-way" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="another-way" />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>Divorce Doesn't Have to Be Messy</Text>
          <Text style={styles.heroSubtitle}>
            Divorce is overwhelming. When people are under stress, decisions get rushed, fear takes over, and options narrow. But it doesn't have to default to chaos or escalation.
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* Understanding Your Options Section */}
      <View style={styles.contentWrapper}>
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Understanding Your Options</Text>
          <Text style={styles.sectionIntro}>
            BeAligned™ exists to help people slow down and make grounded choices. Below are trusted paths and supports that help families move forward with more clarity and less harm.
          </Text>

          {/* Resource Cards Row */}
          <View style={[styles.cardsRow, isMobile && styles.cardsRowMobile]}>
            {/* Divorce & Beyond Podcast Card */}
            <View style={[styles.resourceCard, isMobile && styles.resourceCardMobile]}>
              <Image
                source={require('../../assets/divorce_beyond_podcast.avif')}
                style={styles.podcastImage}
                resizeMode="contain"
              />
              <Text style={styles.cardTitle}>Divorce & Beyond® Podcast</Text>
              <Text style={styles.cardTagline}>Understanding divorce before reacting to it.</Text>
              <Text style={styles.cardDescription}>
                Hosted by Susan Guthrie, Esq., this podcast offers thoughtful conversations about the legal, emotional, and personal realities of divorce. It helps people feel informed and less alone when uncertainty is high.
              </Text>
              <Pressable onPress={() => handleExternalLink('https://www.divorceandbeyondpod.com/')}>
                <Text style={styles.cardLink}>Listen to Divorce & Beyond® ↗</Text>
              </Pressable>
            </View>

            {/* Hello Divorce Card */}
            <View style={[styles.resourceCard, isMobile && styles.resourceCardMobile]}>
              <Image
                source={require('../../assets/hello_divorce.avif')}
                style={styles.logoImage}
                resizeMode="contain"
              />
              <Text style={styles.cardTitle}>Hello Divorce</Text>
              <Text style={styles.cardTagline}>A simpler path through the divorce process.</Text>
              <Text style={styles.cardDescription}>
                A guided, technology-enabled platform designed to make divorce more accessible and less adversarial. Connects families with mediators and professionals when appropriate—reducing confusion, cost, and unnecessary friction.
              </Text>
              <Pressable onPress={() => handleExternalLink('https://www.hellodivorce.com/')}>
                <Text style={styles.cardLink}>Explore Hello Divorce ↗</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Supporting Children Through Change Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Supporting Children Through Change</Text>
          <Text style={styles.sectionIntro}>
            Children don't need adult details.{'\n'}They need reassurance, consistency, and language that helps them feel safe.
          </Text>
          <Text style={styles.sectionIntro}>
            Thoughtfully chosen tools can help children make sense{'\n'}of big transitions without placing them in the middle.
          </Text>

          {/* Storytailor Card - Full Width */}
          <View style={styles.storytailorCard}>
            <Image
              source={require('../../assets/storytailor.avif')}
              style={styles.storytailorLogo}
              resizeMode="contain"
            />
            <Text style={styles.storytailorTagline}>Helping children understand change through story.</Text>
            <Text style={styles.cardDescription}>
              Storytailor creates personalized stories that support children in making sense of big life transitions in an age-appropriate, non-blaming way. When used intentionally, storytelling can help children feel grounded during times of uncertainty.
            </Text>
            <Text style={styles.cardDescription}>
              We include this option because children process change differently than adults—and narrative can be a protective bridge when framed with care.
            </Text>
            <Pressable onPress={() => handleExternalLink('https://www.storytailor.com/')}>
              <Text style={[styles.cardLink, styles.cardLinkCentered]}>Learn about Storytailor ↗</Text>
            </Pressable>
          </View>
        </View>

        {/* Quote Section */}
        <View style={styles.quoteSection}>
          <Text style={styles.quoteText}>There is no single "right" way through divorce.</Text>
          <Text style={styles.quoteText}>But people do better when they know their options before decisions harden.</Text>
          <Text style={styles.quoteBlue}>
            BeAligned™ exists to be a place to pause—{'\n'}so choices are made with intention, not with fear.
          </Text>
        </View>

        {/* Optional Support Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Optional Support</Text>
          <Text style={styles.sectionIntro}>
            Some people choose to pair reflection tools with human support. BeH2O®-trained coaches are available for guided, child-centered support alongside your decision-making.
          </Text>
          <Pressable onPress={() => handleExternalLink('https://www.BeH2OCoparenting.com')}>
            <Text style={[styles.cardLink, styles.cardLinkCentered]}>Explore BeH2O® Coaching ↗</Text>
          </Pressable>
        </View>

        {/* Return Button */}
        <View style={styles.returnButtonContainer}>
          <Pressable
            style={styles.returnButton}
            onPress={() => router.push('/')}
          >
            <Text style={styles.returnButtonText}>← Return to Home</Text>
          </Pressable>
        </View>
      </View>

      {/* Footer */}
      <MarketingFooter activeLink="another-way" />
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
    minHeight: 280,
  },
  heroContent: {
    maxWidth: 800,
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.heading,
  },
  heroSubtitle: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    opacity: 0.95,
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 4,
  },
  contentWrapper: {
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: ds.spacing[10],
    paddingVertical: ds.spacing[16],
  },
  sectionContainer: {
    marginBottom: ds.spacing[16],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.heading,
    maxWidth: 800,
    alignSelf: 'center',
  },
  sectionIntro: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    marginBottom: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.base,
    maxWidth: 800,
    alignSelf: 'center',
  },
  cardsRow: {
    flexDirection: 'row',
    gap: ds.spacing[8],
    marginTop: ds.spacing[8],
  },
  cardsRowMobile: {
    flexDirection: 'column',
  },
  resourceCard: {
    flex: 1,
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
  resourceCardMobile: {
    flex: undefined,
    marginBottom: ds.spacing[6],
  },
  podcastImage: {
    width: '100%',
    height: 160,
    marginBottom: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
  },
  logoImage: {
    width: '100%',
    height: 160,
    marginBottom: ds.spacing[4],
  },
  cardTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
  },
  cardTagline: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
    marginBottom: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.base,
  },
  cardDescription: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.base.lineHeight + 4,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  cardLink: {
    fontSize: ds.typography.fontSize.base.size,
    color: '#5EC3EA',
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  cardLinkCentered: {
    textAlign: 'center',
    marginTop: ds.spacing[2],
  },
  storytailorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius['3xl'],
    padding: ds.spacing[8],
    borderLeftWidth: 4,
    borderLeftColor: '#5EC3EA',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
    marginTop: ds.spacing[8],
    alignItems: 'center',
  },
  storytailorLogo: {
    width: 280,
    height: 80,
    marginBottom: ds.spacing[4],
  },
  storytailorTagline: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.secondary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  quoteSection: {
    marginBottom: ds.spacing[16],
    paddingVertical: ds.spacing[8],
    alignItems: 'center',
  },
  quoteText: {
    fontSize: ds.typography.fontSize['2xl'].size,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
    fontWeight: ds.typography.fontWeight.medium,
  },
  quoteBlue: {
    fontSize: ds.typography.fontSize.xl.size,
    color: '#5EC3EA',
    textAlign: 'center',
    marginTop: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.base,
    fontStyle: 'italic',
    lineHeight: ds.typography.fontSize.xl.lineHeight + 6,
  },
  returnButtonContainer: {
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
})
