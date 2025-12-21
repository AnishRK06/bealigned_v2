import { View, Text, ScrollView, Pressable, StyleSheet, useWindowDimensions, Linking } from 'react-native'
import { useState, useEffect } from 'react'
import { useRouter } from 'expo-router'
import { LinearGradient } from 'expo-linear-gradient'
import { ChevronDown, ChevronUp, HelpCircle, Droplets, MessageCircle, Users, Shield, List, Scale, Heart, User, Star, CheckCircle, RefreshCw, Clock, FileText, DollarSign, AlertTriangle } from 'lucide-react-native'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'
import { supabase } from '../../lib/supabase'

interface FAQItem {
  id: string
  category: string
  question: string
  answer: string
  display_order: number
  is_published: boolean
}

// Icon mapping for each FAQ
const faqIcons = [
  { Icon: Droplets, color: '#5EC3EA' },      // What is BeAligned?
  { Icon: MessageCircle, color: '#5EC3EA' }, // How is BeAligned different...
  { Icon: Users, color: '#5EC3EA' },         // Do both parents have to use...
  { Icon: Shield, color: '#5EC3EA' },        // Is my information private?
  { Icon: List, color: '#5EC3EA' },          // How does the 7-step...
  { Icon: Scale, color: '#5EC3EA' },         // Does BeAligned replace...
  { Icon: Heart, color: '#5EC3EA' },         // How can I get more support?
  { Icon: User, color: '#5EC3EA' },          // Who created BeAligned?
  { Icon: Star, color: '#5EC3EA' },          // When will new features...
  { Icon: CheckCircle, color: '#5EC3EA' },   // Is BeAligned only for parents...
  { Icon: RefreshCw, color: '#5EC3EA' },     // What if my co-parent never...
  { Icon: Clock, color: '#5EC3EA' },         // How much time does it take?
  { Icon: FileText, color: '#5EC3EA' },      // What is a Proof of Reflection...
  { Icon: DollarSign, color: '#5EC3EA' },    // How much does BeAligned cost?
  { Icon: AlertTriangle, color: '#5EC3EA' }, // What if I'm a survivor...
]

export default function FAQ() {
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 768
  const [expandedFAQ, setExpandedFAQ] = useState<number | null>(null)
  const [faqs, setFaqs] = useState<FAQItem[]>([])
  const [loading, setLoading] = useState(true)

  const renderAnswerText = (text: string) => {
    // Split text into paragraphs
    const paragraphs = text.split('\n\n')

    const renderTextWithLinks = (content: string, key: string) => {
      // Handle [LINK]...[/LINK] format for Privacy Policy and Terms
      if (content.includes('[LINK]') && content.includes('[/LINK]')) {
        const beforeLink = content.split('[LINK]')[0]
        const linkSection = content.split('[LINK]')[1].split('[/LINK]')[0]
        const afterLink = content.split('[/LINK]')[1] || ''

        const parts = linkSection.split(/(\[.*?\])/)

        return (
          <Text key={key} style={styles.answerText}>
            {beforeLink}
            {parts.map((part, index) => {
              if (part === '[Privacy Policy]') {
                return (
                  <Text
                    key={`${key}-link-${index}`}
                    style={styles.linkText}
                    onPress={() => router.push('/(marketing)/privacy')}
                  >
                    Privacy Policy
                  </Text>
                )
              } else if (part === '[Terms]') {
                return (
                  <Text
                    key={`${key}-link-${index}`}
                    style={styles.linkText}
                    onPress={() => router.push('/(marketing)/terms')}
                  >
                    Terms
                  </Text>
                )
              } else {
                return <Text key={`${key}-text-${index}`}>{part}</Text>
              }
            })}
            {afterLink}
          </Text>
        )
      }

      // Handle [URL]...[/URL] format for external links
      if (content.includes('[URL]') && content.includes('[/URL]')) {
        const parts = content.split(/(\[URL\].*?\[\/URL\])/)
        return (
          <Text key={key} style={styles.answerText}>
            {parts.map((part, index) => {
              if (part.startsWith('[URL]') && part.endsWith('[/URL]')) {
                const url = part.replace('[URL]', '').replace('[/URL]', '')
                const fullUrl = url.startsWith('http') ? url : `https://${url}`
                return (
                  <Text
                    key={`${key}-url-${index}`}
                    style={styles.linkText}
                    onPress={() => Linking.openURL(fullUrl)}
                  >
                    {url}
                  </Text>
                )
              }
              return <Text key={`${key}-text-${index}`}>{part}</Text>
            })}
          </Text>
        )
      }

      return <Text key={key} style={styles.answerText}>{content}</Text>
    }

    return (
      <View>
        {paragraphs.map((paragraph, pIndex) => {
          const trimmedParagraph = paragraph.trim()

          // Check if paragraph contains bullet points or numbered list
          const lines = trimmedParagraph.split('\n')
          const hasBullets = lines.some(line => line.trim().startsWith('•'))
          const hasNumberedList = lines.some(line => /^\d+\.\s/.test(line.trim()))

          if (hasBullets || hasNumberedList) {
            return (
              <View key={`p-${pIndex}`} style={styles.listContainer}>
                {lines.map((line, lIndex) => {
                  const trimmedLine = line.trim()

                  // Bullet point
                  if (trimmedLine.startsWith('•')) {
                    return (
                      <View key={`line-${pIndex}-${lIndex}`} style={styles.listItem}>
                        <Text style={styles.bulletPoint}>•</Text>
                        {renderTextWithLinks(trimmedLine.substring(1).trim(), `bullet-${pIndex}-${lIndex}`)}
                      </View>
                    )
                  }

                  // Numbered list
                  const numberedMatch = trimmedLine.match(/^(\d+\.)\s(.*)/)
                  if (numberedMatch) {
                    return (
                      <View key={`line-${pIndex}-${lIndex}`} style={styles.listItem}>
                        <Text style={styles.listNumber}>{numberedMatch[1]}</Text>
                        <Text style={styles.answerText}>{numberedMatch[2]}</Text>
                      </View>
                    )
                  }

                  // Regular text line within a list section
                  if (trimmedLine) {
                    return renderTextWithLinks(trimmedLine, `text-${pIndex}-${lIndex}`)
                  }
                  return null
                })}
              </View>
            )
          }

          // Regular paragraph
          if (trimmedParagraph) {
            return (
              <View key={`p-${pIndex}`} style={pIndex > 0 ? styles.paragraph : undefined}>
                {renderTextWithLinks(trimmedParagraph, `para-${pIndex}`)}
              </View>
            )
          }
          return null
        })}
      </View>
    )
  }

  useEffect(() => {
    loadFAQs()
  }, [])

  const loadFAQs = async () => {
    try {
      const { data, error } = await supabase
        .from('faq_items')
        .select('*')
        .eq('is_published', true)
        .is('deleted_at', null)
        .order('display_order')

      if (error) throw error
      setFaqs(data || [])
    } catch (error) {
      console.error('Error loading FAQs:', error)
      setFaqs([])
    } finally {
      setLoading(false)
    }
  }

  const toggleFAQ = (index: number) => {
    setExpandedFAQ(expandedFAQ === index ? null : index)
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="faq" />

      {/* Navigation Header */}
      <NavigationHeader activeLink="faq" />

      {/* Hero Section */}
      <AnimatedWaveHero style={styles.hero}>
        <View style={styles.heroContent}>
          <Text style={styles.heroTitle}>Frequently Asked Questions</Text>
          <Text style={styles.heroSubtitle}>
            Every question is welcome here. BeAligned™ was created to help parents pause, reflect, and move forward with clarity — and that starts with answering what's on your mind. This isn't about judgment or blame. It's about safeguarding childhoods, one message at a time.
          </Text>
        </View>
      </AnimatedWaveHero>

      {/* FAQ List */}
      <View style={styles.faqSection}>
        {loading ? (
          <Text style={styles.loadingText}>Loading FAQs...</Text>
        ) : faqs.length === 0 ? (
          <Text style={styles.emptyText}>No FAQs available at the moment.</Text>
        ) : (
          <View style={styles.faqContainer}>
            {faqs.map((faq, index) => {
              const isExpanded = expandedFAQ === index
              const iconData = faqIcons[index] || { Icon: Sparkles, color: '#5EC3EA' }
              const IconComponent = iconData.Icon

              return (
                <Pressable
                  key={faq.id}
                  style={styles.faqItemContainer}
                  onPress={() => toggleFAQ(index)}
                >
                  <LinearGradient
                    colors={['rgba(229, 231, 235, 0.4)', '#FFFFFF']}
                    start={{ x: 0, y: 0.5 }}
                    end={{ x: 1, y: 0.5 }}
                    style={styles.faqItem}
                  >
                    <View style={styles.leftBlueBand} />
                    <View style={styles.faqHeader}>
                      <View style={styles.iconCircle}>
                        <IconComponent size={20} color={iconData.color} />
                      </View>
                      <Text style={styles.questionText}>{faq.question}</Text>
                      {isExpanded ? (
                        <ChevronUp size={20} color={ds.colors.text.tertiary} />
                      ) : (
                        <ChevronDown size={20} color={ds.colors.text.tertiary} />
                      )}
                    </View>

                    {isExpanded && (
                      <View style={styles.faqAnswer}>
                        {renderAnswerText(faq.answer)}
                      </View>
                    )}
                  </LinearGradient>
                </Pressable>
              )
            })}
          </View>
        )}
      </View>

      {/* Contact Section */}
      <View style={styles.contactSection}>
        <View style={styles.helpIconContainer}>
          <HelpCircle size={48} color="#5EC3EA" strokeWidth={1.5} />
        </View>
        <Text style={styles.contactTitle}>Still have questions?</Text>
        <Text style={styles.contactText}>
          We're here to help you on your journey to clearer, calmer communication.
        </Text>
        <Pressable
          style={styles.contactButton}
          onPress={() => router.push('/(marketing)/contact')}
        >
          <Text style={styles.contactButtonText}>Contact Us</Text>
        </Pressable>
      </View>

      {/* Back to Home Button */}
      <View style={styles.backSection}>
        <Pressable style={styles.backButton} onPress={() => router.push('/')}>
          <Text style={styles.backButtonText}>← Return to Home</Text>
        </Pressable>
      </View>

      {/* Footer */}
      <MarketingFooter activeLink="faq" />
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
    fontSize: ds.typography.fontSize.base.size + 1,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    opacity: 0.95,
    lineHeight: ds.typography.fontSize.lg.lineHeight + 2,
    fontFamily: ds.typography.fontFamily.base,
    maxWidth: 700,
  },
  faqSection: {
    paddingVertical: ds.spacing[12],
    paddingHorizontal: ds.spacing[10],
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
  },
  faqContainer: {
    gap: ds.spacing[4],
  },
  faqItemContainer: {
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    overflow: 'hidden',
  },
  faqItem: {
    borderRadius: ds.borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  leftBlueBand: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: '#5EC3EA',
    opacity: 0.6,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: ds.spacing[5],
    gap: ds.spacing[3],
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 6,
    backgroundColor: 'rgba(94, 195, 234, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  questionText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    flex: 1,
    fontFamily: ds.typography.fontFamily.base,
  },
  faqAnswer: {
    marginLeft: 48 + ds.spacing[5], // Align with question text (icon width + gap + padding)
    marginRight: ds.spacing[5],
    marginBottom: ds.spacing[5],
    marginTop: ds.spacing[3],
    padding: ds.spacing[4],
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(229, 231, 235, 0.8)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  answerText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
    fontFamily: ds.typography.fontFamily.base,
  },
  linkText: {
    color: '#5EC3EA',
    textDecorationLine: 'underline',
    cursor: 'pointer' as any,
  },
  paragraph: {
    marginTop: ds.spacing[4],
  },
  listContainer: {
    marginTop: ds.spacing[2],
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[2],
    paddingLeft: ds.spacing[2],
  },
  bulletPoint: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    marginRight: ds.spacing[2],
    lineHeight: ds.typography.fontSize.lg.lineHeight,
  },
  listNumber: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    marginRight: ds.spacing[2],
    minWidth: 24,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
  },
  contactSection: {
    paddingVertical: ds.spacing[16],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
    maxWidth: 600,
    alignSelf: 'center',
  },
  helpIconContainer: {
    marginBottom: ds.spacing[4],
  },
  contactTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.heading,
  },
  contactText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.base,
  },
  contactButton: {
    backgroundColor: '#5EC3EA',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: ds.borderRadius.md,
    ...ds.shadows.base,
  },
  contactButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  backSection: {
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: ds.spacing[10],
    alignItems: 'flex-start',
    marginTop: ds.spacing[8],
    marginBottom: ds.spacing[8],
  },
  backButton: {
    backgroundColor: '#F5A893',
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    ...ds.shadows.base,
  },
  backButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  loadingText: {
    textAlign: 'center',
    color: ds.colors.text.secondary,
    fontSize: ds.typography.fontSize.base.size,
    fontFamily: ds.typography.fontFamily.base,
    paddingVertical: ds.spacing[8],
  },
  emptyText: {
    textAlign: 'center',
    color: ds.colors.text.secondary,
    fontSize: ds.typography.fontSize.base.size,
    fontFamily: ds.typography.fontFamily.base,
    paddingVertical: ds.spacing[8],
  },
})
