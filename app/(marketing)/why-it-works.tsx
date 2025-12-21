import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Linking } from 'react-native'
import { useRouter } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'

export default function WhyItWorks() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isMobile = width < 768

  const handleExternalLink = (url: string) => {
    Linking.openURL(url)
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="why-it-works" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="why-it-works" />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>BeAligned™ wasn't built to manage conflict.</Text>
          <Text style={styles.heroSubtitle}>
            It was built to change what conflict does to people — and to children.
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* The Reality Section - Grey */}
      <View style={styles.sectionGrey}>
        <View style={styles.sectionInner}>
          <Text style={styles.sectionTitle}>The Reality</Text>
          <Text style={styles.text}>
            Years of work in family systems, courts, and high-conflict co-parenting revealed a consistent truth:
          </Text>
          <Text style={styles.text}>When people are overwhelmed, more information doesn't help.</Text>
          <Text style={styles.text}>More rules don't help.</Text>
          <Text style={styles.text}>More pressure doesn't help.</Text>
          <Text style={styles.blueItalic}>What helps is clarity — and clarity comes from alignment.</Text>
        </View>
      </View>

      {/* What the Research Shows Section - White */}
      <View style={styles.sectionWhite}>
        <View style={styles.sectionInner}>
          <Text style={styles.sectionTitle}>What the Research Shows</Text>
          <Text style={styles.text}>
            Across neuroscience, behavioral science, and conflict resolution, research points in the same direction:
          </Text>

          <View style={styles.iconList}>
            <View style={styles.iconItem}>
              <Ionicons name="fitness-outline" size={24} color="#6BC5D9" style={styles.icon} />
              <Text style={styles.iconText}>Stress narrows attention and decision-making</Text>
            </View>
            <View style={styles.iconItem}>
              <Ionicons name="refresh-outline" size={24} color="#6BC5D9" style={styles.icon} />
              <Text style={styles.iconText}>Threat responses override long-term thinking</Text>
            </View>
            <View style={styles.iconItem}>
              <Ionicons name="radio-button-on-outline" size={24} color="#6BC5D9" style={styles.icon} />
              <Text style={styles.iconText}>Reactivity increases as clarity decreases</Text>
            </View>
          </View>

          <Text style={styles.text}>In these moments, people don't need instruction.</Text>
          <Text style={styles.text}>They need space to reconnect with what they value.</Text>
          <Text style={styles.text}>Even when people care deeply, change often falls apart in the moment.</Text>
          <Text style={styles.text}>
            Doing the right thing usually feels worse right away. It takes more effort, gives less relief, and competes with habits that promise instant comfort. After one misstep, many people lose confidence and decide they've failed.
          </Text>

          <View style={styles.quoteBox}>
            <Text style={styles.quoteText}>
              Better decisions don't come from willpower. They come from{'\n'}
              having a process that makes the next step clear, breaks the moment{'\n'}
              into something manageable, and allows recovery instead of collapse.
            </Text>
          </View>

          <Text style={styles.text}>
            This is a core insight of decision science and is reflected in the work of Annie Duke.
          </Text>

          {/* Continued Research - same white section */}
          <Text style={[styles.text, { marginTop: ds.spacing[8] }]}>
            Lasting change also depends on follow-through. It sticks when the right choice is easier to act on, when timing is considered, and when short-term rewards aren't working against long-term goals.
          </Text>

          <View style={styles.quoteBox}>
            <Text style={styles.quoteText}>Structure matters. Values alone aren't enough.</Text>
          </View>

          <Text style={styles.text}>
            These principles are central to behavior change research, including the work of Katy Milkman.
          </Text>
          <Text style={styles.text}>
            Research on values-based decision-making, including the work of Emily Falk, shows that change is most durable when choices connect back to identity, values, and purpose rather than pressure or compliance.
          </Text>
          <Text style={styles.textBold}>
            BeAligned™ brings structure, behavior support, and values together in a guided process parents can actually use when emotions are high.
          </Text>
        </View>
      </View>

      {/* Designed for Integrity Section - Grey */}
      <View style={styles.sectionGrey}>
        <View style={styles.sectionInner}>
          <Text style={styles.sectionTitle}>Designed for Integrity</Text>
          <Text style={styles.text}>BeAligned™ was built with clear boundaries.</Text>
          <Text style={styles.text}>It does not provide legal advice.</Text>
          <Text style={styles.text}>It does not replace therapy.</Text>
          <Text style={styles.text}>It does not force outcomes.</Text>
          <Text style={styles.text}>Instead, it supports:</Text>

          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• agency</Text>
            <Text style={styles.bulletItem}>• child-centered decision-making</Text>
            <Text style={styles.bulletItem}>• calmer communication</Text>
            <Text style={styles.bulletItem}>• reduced escalation</Text>
          </View>

          <Text style={styles.text}>
            Everything is private, secure, and non-judgmental — because safety comes first.
          </Text>
        </View>
      </View>

      {/* Where BeH2O Fits Section - White */}
      <View style={styles.sectionWhite}>
        <View style={styles.sectionInner}>
          <Text style={styles.sectionTitle}>Where BeH2O® Fits</Text>
          <Text style={styles.text}>
            BeAligned™ draws from BeH2O®, an evidence-based co-parenting system developed through years of work with families, courts, and professionals.
          </Text>
          <Text style={styles.text}>
            BeH2O® established a core truth that still guides everything we build:
          </Text>

          <View style={styles.quoteBox}>
            <Text style={styles.quoteText}>Alignment matters more than agreement.</Text>
          </View>

          <Text style={styles.text}>
            When parents reconnect to purpose — even in high-conflict situations — communication changes, escalation decreases, and children experience less emotional spillover.
          </Text>
          <Text style={styles.text}>BeAligned™ doesn't replace BeH2O®.</Text>
          <Text style={styles.text}>
            It extends it, bringing those principles into moments where support is needed most.
          </Text>

          <Pressable onPress={() => handleExternalLink('https://www.BeH2OCoparenting.com')}>
            <Text style={styles.link}>Learn more about BeH2O® →</Text>
          </Pressable>
        </View>
      </View>

      {/* Why One Parent Is Enough Section - Grey */}
      <View style={styles.sectionGrey}>
        <View style={styles.sectionInner}>
          <Text style={styles.sectionTitle}>Why One Parent Is Enough</Text>
          <Text style={styles.text}>Progress doesn't require cooperation to begin.</Text>
          <Text style={styles.text}>
            Our work shows that change often starts when one person chooses clarity over reaction.
          </Text>
          <Text style={styles.text}>That insight shaped BeAligned™ from the ground up:</Text>

          <View style={styles.bulletList}>
            <Text style={styles.bulletItem}>• one parent can begin</Text>
            <Text style={styles.bulletItem}>• reflection remains private</Text>
            <Text style={styles.bulletItem}>• solutions are generated through shared purpose, not power</Text>
          </View>

          <Text style={styles.coralText}>This isn't about winning.</Text>
          <Text style={styles.coralText}>It's about shifting the system around the child.</Text>
        </View>
      </View>

      {/* Why This Matters Section - White */}
      <View style={styles.sectionWhite}>
        <View style={styles.sectionInner}>
          <Text style={styles.sectionTitle}>Why This Matters</Text>
          <Text style={styles.text}>This is what makes alignment practical — not theoretical.</Text>
          <Text style={styles.text}>
            And why even one parent choosing differently can shift an entire system.
          </Text>
        </View>
      </View>

      {/* Return to Home Button */}
      <View style={styles.returnSection}>
        <Pressable style={styles.returnButton} onPress={() => router.push('/')}>
          <Text style={styles.returnButtonText}>← Return to Home</Text>
        </Pressable>
      </View>

      {/* Footer */}
      <MarketingFooter activeLink="why-it-works" />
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
  sectionGrey: {
    backgroundColor: '#F8F9FA',
    paddingVertical: ds.spacing[12],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
  },
  sectionWhite: {
    backgroundColor: '#FFFFFF',
    paddingVertical: ds.spacing[12],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
  },
  sectionInner: {
    maxWidth: 800,
    alignSelf: 'center',
    alignItems: 'flex-start',
    width: '100%',
    paddingLeft: ds.spacing[4],
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.medium,
    color: '#6BC5D9',
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.heading,
  },
  text: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.base,
  },
  textBold: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
    fontWeight: ds.typography.fontWeight.bold,
  },
  blueItalic: {
    fontSize: ds.typography.fontSize.lg.size,
    color: '#6BC5D9',
    fontStyle: 'italic',
    marginTop: ds.spacing[2],
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  iconList: {
    marginVertical: ds.spacing[4],
    paddingLeft: ds.spacing[6],
  },
  iconItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: ds.spacing[3],
  },
  icon: {
    marginRight: ds.spacing[3],
  },
  iconText: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    flex: 1,
  },
  quoteBox: {
    backgroundColor: 'rgba(107, 197, 217, 0.06)',
    borderLeftWidth: 3,
    borderLeftColor: '#6BC5D9',
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[5],
    marginVertical: ds.spacing[4],
    marginLeft: ds.spacing[6],
    borderRadius: ds.borderRadius.md,
    width: '100%',
  },
  quoteText: {
    fontSize: ds.typography.fontSize.lg.size,
    color: '#6BC5D9',
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 4,
  },
  bulletList: {
    marginVertical: ds.spacing[3],
    paddingLeft: ds.spacing[6],
  },
  bulletItem: {
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 4,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.base,
  },
  link: {
    fontSize: ds.typography.fontSize.base.size,
    color: '#6BC5D9',
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[2],
  },
  coralText: {
    fontSize: ds.typography.fontSize.lg.size,
    color: '#F5A893',
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1],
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
})
