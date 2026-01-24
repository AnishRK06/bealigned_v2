import React, { useEffect, useState, useRef } from 'react'
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, Share, Image, Modal, Alert, TextInput, TouchableOpacity, Linking, useWindowDimensions } from 'react-native'
import * as Sharing from 'expo-sharing'
import * as FileSystem from 'expo-file-system'
import { Asset } from 'expo-asset'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { supabase } from '../../lib/supabase'
import { Session } from '@supabase/supabase-js'
import { Ionicons } from '@expo/vector-icons'
import InAppNavigationHeader from '../../components/InAppNavigationHeader'
import TrialStatus from '../../components/TrialStatus'
import FeedbackSurvey from '../../components/FeedbackSurvey'
import ResourceLibraryModal from '../../components/ResourceLibraryModal'
import FounderSoundbiteModal from '../../components/FounderSoundbiteModal'
import ProofOfReflectionModal from '../../components/ProofOfReflectionModal'
import DailyWelcomeModal from '../../components/DailyWelcomeModal'
import WaveCircle from '../../components/WaveCircle'
import PulsatingHighlight from '../../components/PulsatingHighlight'
import GroundYourWhyFlow from '../../components/GroundYourWhyFlow'
import { useWhyReminder } from '../../hooks/useWhyReminder'
import { Target, Heart } from 'lucide-react-native'
import ds from '../../styles/design-system'
import debug from '../../lib/debugLogger'

// Conditionally import react-native-share and Facebook SDK only for native platforms
let RNShare: any = null
let ShareDialog: any = null
let FBSDK: any = null

if (Platform.OS !== 'web') {
  try {
    RNShare = require('react-native-share').default
    FBSDK = require('react-native-fbsdk-next')
    ShareDialog = FBSDK?.ShareDialog
  } catch (error) {
    console.warn('Native share libraries not available:', error)
  }
}

interface RecentReflection {
  id: string
  created_at: string
  title: string
  status: 'in_progress' | 'completed' | 'archived'
  current_step: number
}

export default function Dashboard() {
  const router = useRouter()
  const params = useLocalSearchParams()
  const scrollViewRef = useRef<ScrollView>(null)
  const { width } = useWindowDimensions()
  const isMobile = width < 768
  const [session, setSession] = useState<Session | null>(null)
  const [firstName, setFirstName] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [recentReflections, setRecentReflections] = useState<RecentReflection[]>([])
  const [inProgressSession, setInProgressSession] = useState<RecentReflection | null>(null)
  const [streakCount, setStreakCount] = useState(5)
  const [loading, setLoading] = useState(true)
  const [yourWhy, setYourWhy] = useState('Your Child\'s Stability = Your North Star')
  const [yourWhyQuote, setYourWhyQuote] = useState('')
  const [streakMessage, setStreakMessage] = useState('')
  const [weeklyGoal] = useState(5) // Default goal: 5 reflections per week (Monday-Sunday)
  const [weeklyReflections, setWeeklyReflections] = useState(0)
  const [completedReflections, setCompletedReflections] = useState(0)
  const [currentWeekNumber, setCurrentWeekNumber] = useState(1)
  const [userCreatedAt, setUserCreatedAt] = useState<string | null>(null)
  const [showFeedbackSurvey, setShowFeedbackSurvey] = useState(false)
  const [completedReflectionId, setCompletedReflectionId] = useState<string | null>(null)
  const [daysSinceLastReflection, setDaysSinceLastReflection] = useState(0)
  const [daysSinceRegistration, setDaysSinceRegistration] = useState(0)
  const [showSocialMediaModal, setShowSocialMediaModal] = useState(false)
  const [showSocialMediaSetup, setShowSocialMediaSetup] = useState(false)
  const [socialMediaSettings, setSocialMediaSettings] = useState<any>({})
  const [setupPlatform, setSetupPlatform] = useState('')
  const [showResourceLibrary, setShowResourceLibrary] = useState(false)
  const [showFounderSoundbite, setShowFounderSoundbite] = useState(false)
  const [showProofOfReflection, setShowProofOfReflection] = useState(false)
  const [showDailyWelcome, setShowDailyWelcome] = useState(false)
  const [hasCompletedFirstReflection, setHasCompletedFirstReflection] = useState(true) // Default true to hide button until loaded
  const [tourCompletedAt, setTourCompletedAt] = useState<string | null>(null)
  const [showGroundYourWhyFlow, setShowGroundYourWhyFlow] = useState(false)

  // Anchor card state
  const [expandedAnchors, setExpandedAnchors] = useState<Set<string>>(new Set())
  const [editingAnchor, setEditingAnchor] = useState<any>(null)
  const [archivedExpanded, setArchivedExpanded] = useState(false)

  // Tile expand/collapse state
  const [whyTileExpanded, setWhyTileExpanded] = useState(false)

  // Why Reminder hook (now supports multiple anchors)
  const {
    whyReminders,
    archivedReminders,
    activeCount,
    canAddNew,
    saving: savingWhy,
    saveWhyReminder,
    archiveReminder,
    restoreReminder,
    deleteReminder,
    refresh: refreshWhyReminders
  } = useWhyReminder()

  // Auto-collapse Why tile expanded section when no reminders remain
  useEffect(() => {
    if (whyReminders.length === 0) {
      setWhyTileExpanded(false)
    }
  }, [whyReminders.length])

  // Toggle anchor card expansion
  const toggleAnchor = (id: string) => {
    setExpandedAnchors(prev => {
      const newSet = new Set(prev)
      if (newSet.has(id)) {
        newSet.delete(id)
      } else {
        newSet.add(id)
      }
      return newSet
    })
  }

  // Handle editing an anchor
  const handleEditAnchor = (reminder: any) => {
    setEditingAnchor(reminder)
    setShowGroundYourWhyFlow(true)
  }

  // Handle closing flow (reset editing state)
  const handleCloseWhyFlow = () => {
    setShowGroundYourWhyFlow(false)
    setEditingAnchor(null)
  }

  // Get "Your Commitment" statement - uses AI-generated if available, falls back to rule-based
  const generateCommitment = (reminder: any): string => {
    // First, try to use stored AI-generated commitment
    if (reminder.commitmentText) {
      return reminder.commitmentText
    }

    // Fallback: Generate from source fields (rule-based)
    if (!reminder.whyText || !reminder.cueDescription) {
      return ''
    }

    const valuesText = reminder.values && reminder.values.length > 0
      ? reminder.values.join(', ')
      : 'my values'

    // Smart handling of "When" - avoid duplication if cue already starts with "When"
    const cueText = reminder.cueDescription.startsWith('When ') || reminder.cueDescription.startsWith('when ')
      ? reminder.cueDescription.substring(5) // Remove "When " or "when " prefix
      : reminder.cueDescription

    // Ensure whyText flows naturally (lowercase first letter if it starts with "To")
    const whyText = reminder.whyText.startsWith('To ')
      ? reminder.whyText.substring(3).charAt(0).toLowerCase() + reminder.whyText.substring(4)
      : reminder.whyText.charAt(0).toLowerCase() + reminder.whyText.substring(1)

    return `When ${cueText}, I will pause and open BeAligned because I want to ${whyText}.\n\nI want to lead with ${valuesText}—so my child feels safe and free.`
  }

  const getStreakMessage = (streak: number, completedData: any[], weeklyGoal: number): string => {
    // Get start of current week (Monday)
    const now = new Date()
    const currentDay = now.getDay()
    const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay // Handle Sunday as day 0
    const startOfWeek = new Date(now)
    startOfWeek.setDate(now.getDate() + mondayOffset)
    startOfWeek.setHours(0, 0, 0, 0)

    // Count reflections this week
    const thisWeekReflections = completedData.filter(session => {
      const sessionDate = new Date(session.completed_at!)
      return sessionDate >= startOfWeek
    }).length

    const remaining = Math.max(0, weeklyGoal - thisWeekReflections)
    const daysUntilSunday = (7 - currentDay) % 7 || 7

    // Dynamic messaging based on context
    if (streak === 0) {
      return 'Ready to start your reflection journey? Your first streak begins today!'
    } else if (thisWeekReflections >= weeklyGoal) {
      return `🎉 Weekly goal achieved! You've completed ${thisWeekReflections} reflections this week.`
    } else if (streak === 1) {
      return `Great start! You've begun your streak. ${remaining} more reflections to reach your weekly goal.`
    } else if (remaining === 1) {
      return `Almost there! Just 1 more reflection to reach your weekly goal.`
    } else if (daysUntilSunday <= 2 && remaining > 0) {
      return `Weekend push! ${remaining} more reflections needed by Sunday.`
    } else if (remaining > 0) {
      return `${remaining} more reflections to reach your weekly goal of ${weeklyGoal}.`
    } else {
      return `Keep the momentum going! Your ${streak}-day streak is building strong habits.`
    }
  }

  useEffect(() => {
    loadDashboardData()
  }, [])

  // Check if user should see daily welcome message
  useEffect(() => {
    const checkDailyMessage = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session?.user) return

        const { data: profile } = await supabase
          .from('profiles')
          .select('last_daily_message_at, tour_completed_at')
          .eq('id', session.user.id)
          .single()

        if (!profile) return

        // Don't show if tour hasn't been completed yet
        if (!profile.tour_completed_at) return

        const now = new Date()
        const lastShown = profile.last_daily_message_at ? new Date(profile.last_daily_message_at) : null

        // Check if it's a new day (or never shown)
        const shouldShow = !lastShown ||
          (now.toDateString() !== lastShown.toDateString())

        if (shouldShow) {
          // Show after 7 seconds
          setTimeout(() => {
            setShowDailyWelcome(true)
          }, 7000)
        }
      } catch (error) {
        console.error('Error checking daily message:', error)
      }
    }

    checkDailyMessage()
  }, [])

  // Check for completed reflection feedback survey trigger
  useEffect(() => {
    if (params.showFeedback === 'true' && params.reflectionId) {
      setShowFeedbackSurvey(true)
      setCompletedReflectionId(params.reflectionId as string)
      // Clear the URL parameters to prevent re-showing on refresh
      router.replace('/(tabs)/dashboard')
    }
  }, [params])

  async function loadDashboardData() {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      setSession(session)

      if (session?.user) {
        const { data: profileData } = await supabase
          .from('profiles')
          .select('user_type, your_why, social_media_settings, first_name, first_reflection_completed_at, tour_completed_at')
          .eq('id', session.user.id)
          .single()

        setIsAdmin(profileData?.user_type === 'admin' || profileData?.user_type === 'super_admin')

        // Check if user has completed first reflection
        setHasCompletedFirstReflection(!!profileData?.first_reflection_completed_at)

        // Set tour completion status
        setTourCompletedAt(profileData?.tour_completed_at || null)

        // Set first name from profile data (takes precedence over user_metadata)
        if (profileData?.first_name) {
          setFirstName(profileData.first_name)
        } else if (session.user.user_metadata?.first_name) {
          setFirstName(session.user.user_metadata.first_name)
        }

        // Set user's Your Why or use default
        if (profileData?.your_why) {
          setYourWhy(profileData.your_why)
        }

        // Load social media settings
        if (profileData?.social_media_settings) {
          setSocialMediaSettings(profileData.social_media_settings)
        }

        // Get user registration date from session metadata or auth.users
        const userCreatedDate = session.user.created_at

        if (userCreatedDate) {
          setUserCreatedAt(userCreatedDate)
          const weekNumber = calculateWeekNumber(userCreatedDate)
          setCurrentWeekNumber(weekNumber)
        }

        const { data: sessionsData } = await supabase
          .from('reflection_sessions')
          .select('id, title, status, current_step, created_at')
          .eq('owner_id', session.user.id)
          .order('created_at', { ascending: false })
          .limit(3)

        if (sessionsData) {
          setRecentReflections(sessionsData)
          const inProgress = sessionsData.find(s => s.status === 'in_progress')
          setInProgressSession(inProgress || null)
        }

        // Calculate streak count and completed reflections
        const { data: completedData } = await supabase
          .from('reflection_sessions')
          .select('completed_at')
          .eq('owner_id', session.user.id)
          .eq('status', 'completed')
          .not('completed_at', 'is', null)
          .order('completed_at', { ascending: false })

        // Calculate days since last reflection and registration
        if (completedData && completedData.length > 0) {
          const lastReflectionDate = new Date(completedData[0].completed_at!)
          const today = new Date()
          const diffTime = Math.abs(today.getTime() - lastReflectionDate.getTime())
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
          setDaysSinceLastReflection(diffDays)
        }

        if (userCreatedDate) {
          const registrationDate = new Date(userCreatedDate)
          const today = new Date()
          const diffTime = Math.abs(today.getTime() - registrationDate.getTime())
          const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))
          setDaysSinceRegistration(diffDays)
        }

        if (completedData && completedData.length > 0) {
          // Set the actual completed reflections count
          setCompletedReflections(completedData.length)

          // Calculate consecutive day streak
          let streak = 0
          const today = new Date()
          today.setHours(0, 0, 0, 0)

          // Get unique dates (in case multiple reflections on same day)
          const uniqueDates = [...new Set(completedData.map(session => {
            const date = new Date(session.completed_at!)
            date.setHours(0, 0, 0, 0)
            return date.getTime()
          }))].sort((a, b) => b - a) // Sort most recent first

          // Start checking from today or most recent reflection day
          let checkDate = new Date(Math.max(today.getTime(), uniqueDates[0]))
          checkDate.setHours(0, 0, 0, 0)

          for (let i = 0; i < uniqueDates.length; i++) {
            const reflectionDate = new Date(uniqueDates[i])
            const daysDiff = Math.floor((checkDate.getTime() - reflectionDate.getTime()) / (1000 * 60 * 60 * 24))

            if (daysDiff === 0) {
              // Found reflection on this day
              streak++
              checkDate.setDate(checkDate.getDate() - 1) // Move to previous day
            } else if (daysDiff === 1 && streak === 0) {
              // If no reflection today but one yesterday, start streak
              streak++
              checkDate = new Date(reflectionDate)
              checkDate.setDate(checkDate.getDate() - 1)
            } else {
              // Gap in streak, stop counting
              break
            }
          }

          setStreakCount(streak)

          // Calculate weekly progress for smart messaging
          const weeklyMessage = getStreakMessage(streak, completedData, weeklyGoal)
          setStreakMessage(weeklyMessage)

          // Calculate weekly reflections for progress bar
          const now = new Date()
          const currentDay = now.getDay()
          const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay
          const startOfWeek = new Date(now)
          startOfWeek.setDate(now.getDate() + mondayOffset)
          startOfWeek.setHours(0, 0, 0, 0)

          const thisWeekCount = completedData.filter(session => {
            const sessionDate = new Date(session.completed_at!)
            return sessionDate >= startOfWeek
          }).length
          setWeeklyReflections(thisWeekCount)

          // Set personalized "Your Why" content based on completed reflections
          // TODO: In the future, this will be generated from cumulative chat responses
          setYourWhy('Your Child\'s Stability = Your North Star')
          setYourWhyQuote('Every reflection I do brings me closer to being the parent my child deserves. When I\'m centered, they feel secure.')
        } else {
          // No completed reflections yet - show first-time user content
          setCompletedReflections(0)
          setStreakCount(0)
          setWeeklyReflections(0)
          setStreakMessage('Start your first reflection to begin building your streak!')
          setYourWhy('Complete your first reflection to discover your personalized Why')
          setYourWhyQuote('Your personalized insights will appear here after your first reflection, based on your responses and goals.')
        }
      }
    } catch (error) {
      console.error('Error loading dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }



  const scrollToTop = () => {
    scrollViewRef.current?.scrollTo({
      y: 0,
      animated: true
    })
  }

  const calculateWeekNumber = (createdAt: string): number => {
    const registrationDate = new Date(createdAt)
    const currentDate = new Date()
    const diffTime = Math.abs(currentDate.getTime() - registrationDate.getTime())
    const diffWeeks = Math.floor(diffTime / (1000 * 60 * 60 * 24 * 7))

    // Cycle through weeks 1-12, starting from week 1
    return ((diffWeeks % 12) + 1)
  }

  const getGroundingImageSource = () => {
    // Static mapping of week numbers to image sources
    const groundingImages = {
      1: require('../../assets/grounding/WK1.png'),
      2: require('../../assets/grounding/WK2.png'),
      3: require('../../assets/grounding/WK3.png'),
      4: require('../../assets/grounding/WK4.png'),
      5: require('../../assets/grounding/WK5.png'),
      6: require('../../assets/grounding/WK6.png'),
      7: require('../../assets/grounding/WK7.png'),
      8: require('../../assets/grounding/WK8.png'),
      9: require('../../assets/grounding/WK9.png'),
      10: require('../../assets/grounding/WK10.png'),
      11: require('../../assets/grounding/WK11.png'),
      12: require('../../assets/grounding/WK12.png'),
    }

    return groundingImages[currentWeekNumber as keyof typeof groundingImages] || groundingImages[1]
  }

  const getGroundingImageUri = async (): Promise<string | null> => {
    try {
      debug.log('📸 Getting image URI for week:', currentWeekNumber)

      // For web, return the public URL
      if (Platform.OS === 'web') {
        const webUri = `/images/grounding/be_grounding_wk${currentWeekNumber}.png`
        debug.log('  - Web URI:', webUri)
        return webUri
      }

      // For mobile, we need to use Asset.fromModule to get the local URI
      const imageMapping = {
        1: require('../../assets/grounding/WK1.png'),
        2: require('../../assets/grounding/WK2.png'),
        3: require('../../assets/grounding/WK3.png'),
        4: require('../../assets/grounding/WK4.png'),
        5: require('../../assets/grounding/WK5.png'),
        6: require('../../assets/grounding/WK6.png'),
        7: require('../../assets/grounding/WK7.png'),
        8: require('../../assets/grounding/WK8.png'),
        9: require('../../assets/grounding/WK9.png'),
        10: require('../../assets/grounding/WK10.png'),
        11: require('../../assets/grounding/WK11.png'),
        12: require('../../assets/grounding/WK12.png'),
      }

      const imageModule = imageMapping[currentWeekNumber as keyof typeof imageMapping]
      debug.log('  - Image module:', imageModule)

      // Load the asset and get its local URI
      const [asset] = await Asset.loadAsync(imageModule)
      debug.log('  - Asset loaded, downloading...')
      await asset.downloadAsync()

      debug.log('  - Asset localUri:', asset.localUri)
      debug.log('  - Asset uri:', asset.uri)

      if (asset.localUri) {
        return asset.localUri
      }

      return null
    } catch (error) {
      console.error('❌ Error getting image URI:', error)
      return null
    }
  }

  const shareImageWithMessage = async (message: string) => {
    try {
      // First try to get the image URI
      const imageUri = await getGroundingImageUri()

      if (imageUri && Platform.OS !== 'web') {
        // Share with image on mobile platforms
        const isAvailable = await Sharing.isAvailableAsync()
        if (isAvailable) {
          await Sharing.shareAsync(imageUri, {
            mimeType: 'image/png',
            dialogTitle: `Week ${currentWeekNumber} Grounding from BeAligned™`
          })
          return true
        }
      }

      // Fallback to text-only sharing (works on all platforms)
      await Share.share({
        message: `${message}\n\n🖼️ View Week ${currentWeekNumber} Grounding Card at: https://bealigned.app/grounding/week-${currentWeekNumber}`,
        title: `Week ${currentWeekNumber} Grounding from BeAligned™`,
      })

      return true
    } catch (error) {
      console.error('Error sharing:', error)
      return false
    }
  }


  const downloadReflectionSummary = () => {
    // Implementation for downloading reflection summary
    debug.log('Downloading reflection summary...')
  }

  const handleFeedbackSurveySubmit = () => {
    setShowFeedbackSurvey(false)
    setCompletedReflectionId(null)
    // Survey submission is handled within the FeedbackSurvey component
  }

  const handleFeedbackSurveySkip = () => {
    setShowFeedbackSurvey(false)
    setCompletedReflectionId(null)
  }

  const handleSocialMediaShare = () => {
    setShowSocialMediaModal(true)
  }

  const shareToSocialMedia = async (platform: string) => {
    const message = `Week ${currentWeekNumber} Grounding from BeAligned™\n\nBe grounded. Be clear. BeAligned.™\n\n#BeAligned #Mindfulness #CoParenting`

    try {
      // Get the grounding image URI for sharing
      const imageUri = await getGroundingImageUri()

      switch (platform) {
        case 'facebook':
          // Facebook sharing always uses the grounding page URL so FB can scrape OG tags
          // Determine the base URL
          const baseUrl = Platform.OS === 'web'
            ? (typeof window !== 'undefined' && window.location.hostname === 'localhost'
                ? 'http://localhost:8081'
                : typeof window !== 'undefined'
                  ? `${window.location.protocol}//${window.location.hostname}`
                  : 'https://bealigned.app')
            : process.env.EXPO_PUBLIC_BASE_URL || 'https://bealigned.app'

          debug.log('🔍 Facebook Sharing Debug:')
          debug.log('  - Base URL:', baseUrl)
          debug.log('  - Week Number:', currentWeekNumber)

          // Share the grounding landing page URL (Facebook will scrape OG tags for image)
          const groundingPageUrl = `${baseUrl}/grounding/${currentWeekNumber}`
          debug.log('  - Grounding Page URL:', groundingPageUrl)

          const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(groundingPageUrl)}`
          debug.log('  - Facebook Share URL:', facebookUrl)

          if (Platform.OS === 'web') {
            window.open(facebookUrl, '_blank')
          } else {
            await Linking.openURL(facebookUrl)
          }
          setShowSocialMediaModal(false)
          break

        case 'twitter':
          // Twitter - share landing page URL so image preview works
          const twitterBaseUrl = Platform.OS === 'web'
            ? (window.location.hostname === 'localhost'
                ? 'http://localhost:8081'
                : `${window.location.protocol}//${window.location.hostname}`)
            : process.env.EXPO_PUBLIC_BASE_URL || 'https://bealigned.app'

          const twitterGroundingUrl = `${twitterBaseUrl}/grounding/${currentWeekNumber}`
          const twitterMessage = `Week ${currentWeekNumber} Grounding from BeAligned™\n\n${twitterGroundingUrl}\n\n#BeAligned #Mindfulness #CoParenting`
          const twitterDeepLink = `twitter://post?message=${encodeURIComponent(twitterMessage)}`
          const twitterWebIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(twitterMessage)}`

          try {
            await Linking.openURL(twitterDeepLink)
          } catch {
            // Fallback to web intent if app not installed
            if (Platform.OS === 'web') {
              window.open(twitterWebIntent, '_blank')
            } else {
              await Linking.openURL(twitterWebIntent)
            }
          }
          setShowSocialMediaModal(false)
          break

        case 'linkedin':
          // LinkedIn - share landing page URL
          const linkedInBaseUrl = Platform.OS === 'web'
            ? (window.location.hostname === 'localhost'
                ? 'http://localhost:8081'
                : `${window.location.protocol}//${window.location.hostname}`)
            : process.env.EXPO_PUBLIC_BASE_URL || 'https://bealigned.app'

          const linkedInGroundingUrl = `${linkedInBaseUrl}/grounding/${currentWeekNumber}`
          const linkedInUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(linkedInGroundingUrl)}`

          if (Platform.OS === 'web') {
            window.open(linkedInUrl, '_blank')
          } else {
            await Linking.openURL(linkedInUrl)
          }
          setShowSocialMediaModal(false)
          break

        case 'instagram':
          // Instagram - share image directly
          if (Platform.OS !== 'web' && imageUri && RNShare) {
            try {
              await RNShare.shareSingle({
                social: RNShare.Social.INSTAGRAM,
                url: imageUri,
              })
              setShowSocialMediaModal(false)
              return
            } catch (error: any) {
              if (error.message !== 'User did not share') {
                console.error('Instagram share error:', error)
              }
            }
          }

          // Fallback instructions for web or if share fails
          Alert.alert(
            'Share to Instagram',
            `To share on Instagram:\n\n1. Save the grounding image\n2. Open Instagram app\n3. Create a new post/story\n4. Use the saved image\n5. Add caption: "${message}"`,
            [{ text: 'Got it!', onPress: () => setShowSocialMediaModal(false) }]
          )
          break

        default:
          // Generic share - let user pick from all apps
          if (Platform.OS !== 'web' && imageUri && RNShare) {
            await RNShare.open({
              url: imageUri,
              message: message,
              title: `Week ${currentWeekNumber} Grounding - BeAligned™`,
            })
          } else {
            await Share.share({ message: message })
          }
          setShowSocialMediaModal(false)
          break
      }
    } catch (error) {
      console.error('Error sharing to social media:', error)
      Alert.alert('Error', 'Failed to share to social media. Please try again.')
    }
  }

  const saveSocialMediaSettings = async (settings: any) => {
    try {
      if (!session?.user) return

      const { error } = await supabase
        .from('profiles')
        .update({ social_media_settings: settings })
        .eq('id', session.user.id)

      if (error) throw error

      setSocialMediaSettings(settings)
    } catch (error) {
      console.error('Error saving social media settings:', error)
    }
  }

  const handleGetStarted = async () => {
    try {
      if (!session?.user) return

      // Reset tour completion and set landing to chat for first reflection
      // This ensures the tour shows and user lands on chat after completion
      const { error } = await supabase
        .from('profiles')
        .update({
          tour_completed_at: null,
          post_tour_landing_route: 'chat'
        })
        .eq('id', session.user.id)

      if (error) throw error

      // Navigate to chat - the tour will show automatically
      router.push('/(tabs)/chat')
    } catch (error) {
      console.error('Error triggering Get Started:', error)
      Alert.alert('Error', 'Failed to start tour. Please try again.')
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <InAppNavigationHeader onLogoPress={scrollToTop} />

      <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false} style={styles.scrollView}>
        {/* New Header Section */}
        <View style={styles.content}>
          <View style={styles.newHeaderSection}>
            <View style={styles.welcomeRow}>
              <Text style={[styles.welcomeText, isMobile && styles.welcomeTextMobile]}>👋 Welcome back{firstName ? `, ${firstName}` : ''}</Text>
            </View>

            <View style={[styles.statsRow, isMobile && styles.statsRowMobile]}>
              <View style={[styles.statsTextContainer, isMobile && styles.statsTextContainerMobile]}>
                <View style={[styles.statsNumberContainer, isMobile && styles.statsNumberContainerMobile, !hasCompletedFirstReflection && (isMobile ? styles.statsNumberContainerColumn : styles.statsNumberContainerRow)]}>
                  <View style={[styles.statsNumberAndLabel, isMobile && styles.statsNumberAndLabelMobile]}>
                    <Text style={styles.statsNumber}>{completedReflections}</Text>
                    <View style={styles.statsLabelContainer}>
                      <Text style={styles.statsLabel}>Reflections Completed</Text>
                      <Text style={styles.statsSubtitle}>
                        {completedReflections === 0 ? 'No reflections completed yet.' : `You have had ${completedReflections} reflections over the past ${daysSinceRegistration} days`}
                      </Text>
                    </View>
                  </View>
                  {!hasCompletedFirstReflection && (
                    <Pressable style={[styles.getStartedButton, isMobile && styles.getStartedButtonMobile]} onPress={handleGetStarted}>
                      <Text style={styles.getStartedButtonText}>▶ Get Started</Text>
                    </Pressable>
                  )}
                </View>
              </View>
              <View style={[styles.targetContainer, isMobile && styles.targetContainerMobile]}>
                <WaveCircle
                  size={60}
                  color={ds.colors.primary.main}
                  waveColor={`${ds.colors.primary.main}30`}
                  waveCount={3}
                  duration={2500}
                >
                  <Image
                    source={require('../../assets/target_ball.png')}
                    style={styles.statsCircle}
                    resizeMode="contain"
                  />
                </WaveCircle>
                <View style={[styles.targetTextContainer, isMobile && styles.targetTextContainerMobile]}>
                  <Text style={styles.targetLabel}>Last reflection: <Text style={styles.targetValue}>{completedReflections === 0 ? 'None completed' : `${daysSinceLastReflection} ${daysSinceLastReflection === 1 ? 'day' : 'days'} ago`}</Text></Text>
                </View>
              </View>
            </View>

          <Text style={styles.motivationalMessage}>
            Your commitment to pause, reflect, and align is creating lasting change
          </Text>
          </View>
        </View>
        {/* Trial Status */}
        {session?.user?.id && (
          <TrialStatus userId={session.user.id} />
        )}

        {/* Feedback Survey Modal */}
        <FeedbackSurvey
          visible={showFeedbackSurvey}
          onSubmit={handleFeedbackSurveySubmit}
          onSkip={handleFeedbackSurveySkip}
          reflectionId={completedReflectionId}
        />

        {/* Resource Library Modal */}
        <ResourceLibraryModal
          visible={showResourceLibrary}
          onClose={() => setShowResourceLibrary(false)}
        />

        {/* Proof of Reflection Modal */}
        <ProofOfReflectionModal
          visible={showProofOfReflection}
          onClose={() => setShowProofOfReflection(false)}
          userId={session?.user?.id || ''}
        />

        {/* Daily Welcome Modal */}
        <DailyWelcomeModal
          visible={showDailyWelcome}
          onClose={async () => {
            setShowDailyWelcome(false)
            // Update last_daily_message_at in database
            if (session?.user) {
              try {
                await supabase
                  .from('profiles')
                  .update({ last_daily_message_at: new Date().toISOString() })
                  .eq('id', session.user.id)
              } catch (error) {
                console.error('Error updating last daily message time:', error)
              }
            }
          }}
        />

        {/* Founder Soundbite Modal */}
        <FounderSoundbiteModal
          visible={showFounderSoundbite}
          onClose={() => setShowFounderSoundbite(false)}
        />

        {/* Ground Your Why Flow Modal */}
        <GroundYourWhyFlow
          visible={showGroundYourWhyFlow}
          onClose={handleCloseWhyFlow}
          onComplete={async (data) => {
            await saveWhyReminder(data, editingAnchor?.id)
            await refreshWhyReminders()
            handleCloseWhyFlow()
          }}
          initialWhy={editingAnchor?.whyText || ''}
          initialValues={editingAnchor?.values || []}
          activeAnchorCount={activeCount}
          editingAnchorId={editingAnchor?.id}
          initialCue={editingAnchor?.cueDescription || ''}
          initialTriggerType={editingAnchor?.triggerCategory || 'time'}
        />

        <View style={styles.content}>
          {/* Main Reflection Action Area */}
          <View style={styles.reflectionActionCard}>
            <View style={styles.playButtonContainer}>
              <Pressable
                style={styles.playButton}
                onPress={() => router.push('/(tabs)/chat')}
              >
                <Ionicons name="play" size={32} color={ds.colors.background.primary} />
              </Pressable>
            </View>
            <Text style={styles.actionTitle}>
              {completedReflections === 0 && inProgressSession
                ? 'Ready to complete your first reflection?'
                : completedReflections === 0
                ? 'Ready for your first reflection?'
                : 'Ready for your next reflection?'}
            </Text>
            <Text style={styles.actionSubtitle}>Transform today's challenges into tomorrow's wisdom</Text>

            <View style={[styles.actionButtons, isMobile && styles.actionButtonsMobile]}>
              <Pressable
                style={[styles.actionButton, styles.primaryButton]}
                onPress={() => router.push('/(tabs)/chat')}
              >
                <Ionicons name="play" size={16} color={ds.colors.text.inverse} style={styles.buttonIcon} />
                <Text style={styles.primaryButtonText}>Start Reflection</Text>
              </Pressable>

              {inProgressSession && (
                <Pressable
                  style={[styles.actionButton, styles.secondaryButton]}
                  onPress={() => router.push(`/session/${inProgressSession.id}`)}
                >
                  <Ionicons name="refresh" size={16} color={ds.colors.primary.main} style={styles.buttonIcon} />
                  <Text style={styles.secondaryButtonText}>Continue Reflection</Text>
                </Pressable>
              )}
            </View>

            {/* Getting Started Tip */}
            <View style={styles.gettingStartedTip}>
              <Text style={styles.gettingStartedTipLabel}>Getting started tip:</Text>
              <Text style={styles.gettingStartedTipText}>
                This isn't an ongoing chat. Each issue is its own reflection — follow the steps for best results.
              </Text>
            </View>
          </View>

          {/* Why & Grounding Tiles Row */}
          <View style={[styles.tilesRow, isMobile && styles.tilesRowMobile]}>
            {/* My BeAligned™ Why Tile */}
            <View style={styles.tile}>
              <View style={styles.tileHeader}>
                <View style={styles.tileIconContainer}>
                  <Target size={18} color={ds.colors.primary.main} strokeWidth={2} />
                </View>
                <Text style={styles.tileTitle}>My BeAligned™ Why</Text>
                {whyReminders.length > 0 && canAddNew && (
                  <TouchableOpacity
                    onPress={() => {
                      setEditingAnchor(null)
                      setShowGroundYourWhyFlow(true)
                    }}
                  >
                    <Ionicons name="add-circle-outline" size={20} color={ds.colors.primary.main} />
                  </TouchableOpacity>
                )}
              </View>

              {whyReminders.length > 0 ? (
                <>
                  <Text style={styles.tileSubtitle}>{activeCount} of 3 active</Text>
                  {/* Mini anchor cards */}
                  {whyReminders.slice(0, 3).map((reminder) => (
                    <View key={reminder.id} style={styles.miniAnchorCard}>
                      {/* Cue */}
                      {reminder.cueDescription && (
                        <Text style={styles.miniAnchorCue} numberOfLines={1}>
                          {reminder.cueDescription}
                        </Text>
                      )}
                      {/* Why preview */}
                      <Text style={styles.miniAnchorWhy} numberOfLines={2}>
                        {reminder.whyText}
                      </Text>
                      {/* Values */}
                      <View style={styles.miniAnchorValues}>
                        {(reminder.values || []).slice(0, 3).map((v, i) => (
                          <Text key={i} style={styles.miniValueChip}>{v}</Text>
                        ))}
                      </View>
                    </View>
                  ))}
                  {/* Tagline - pushed to bottom */}
                  <View style={styles.whyFilledTaglineContainer}>
                    <Ionicons name="water-outline" size={18} color={ds.colors.primary.main} />
                    <Text style={styles.whyFilledTaglineText}>Pause. Reflect. Align.</Text>
                  </View>
                  {/* Action row */}
                  <View style={styles.tileActionsRow}>
                    {canAddNew && (
                      <Pressable
                        style={styles.addAnotherWhyButton}
                        onPress={() => {
                          setEditingAnchor(null)
                          setShowGroundYourWhyFlow(true)
                        }}
                      >
                        <Ionicons name="add-circle-outline" size={16} color={ds.colors.primary.main} />
                        <Text style={styles.addAnotherWhyText}>Add Why</Text>
                      </Pressable>
                    )}
                    <Pressable
                      style={styles.tileActionButton}
                      onPress={() => setWhyTileExpanded(!whyTileExpanded)}
                    >
                      <Text style={styles.tileActionButtonText}>
                        {whyTileExpanded ? 'Collapse' : 'Details'}
                      </Text>
                      <Ionicons
                        name={whyTileExpanded ? 'chevron-up' : 'chevron-down'}
                        size={14}
                        color={ds.colors.primary.main}
                      />
                    </Pressable>
                  </View>
                </>
              ) : (
                <View style={styles.whyEmptyState}>
                  <View style={styles.whyEmptyIconCircle}>
                    <Ionicons name="radio-button-on" size={40} color={ds.colors.primary.main} />
                  </View>
                  <Text style={styles.whyEmptyTitle}>Ground in Your Why</Text>
                  <Text style={styles.whyEmptyBody}>
                    When things get hard, your child needs your calm, not your conflict.
                  </Text>
                  <Text style={styles.whyEmptyBody}>
                    Take a few minutes to name what drives you—so you can come back to it when it matters most.
                  </Text>
                  <View style={styles.whyEmptyTagline}>
                    <Ionicons name="water-outline" size={14} color={ds.colors.primary.main} />
                    <Text style={styles.whyEmptyTaglineText}>Pause. Reflect. Align.</Text>
                  </View>
                  <Pressable
                    style={styles.groundYourWhyTileButton}
                    onPress={() => setShowGroundYourWhyFlow(true)}
                  >
                    <Text style={styles.groundYourWhyTileButtonText}>Ground Your Why →</Text>
                  </Pressable>
                </View>
              )}
            </View>

            {/* Expanded Why Section - rendered here for mobile responsiveness */}
            {whyTileExpanded && whyReminders.length > 0 && (
              <View style={[styles.yourCoreWhyCard, { marginHorizontal: 0, marginTop: ds.spacing[4] }]}>
                <View style={styles.sectionHeader}>
                  <View style={styles.targetIconContainer}>
                    <Target size={20} color={ds.colors.primary.main} strokeWidth={2} />
                  </View>
                  <View style={styles.sectionTitleContainer}>
                    <Text style={styles.sectionTitle}>
                      My BeAligned™ Why
                    </Text>
                    {whyReminders.length > 0 && (
                      <Text style={styles.sectionSubtitle}>{activeCount} of 3 active</Text>
                    )}
                  </View>
                </View>

                {whyReminders.length > 0 ? (
                  <>
                    {/* Display all active anchors as collapsible cards */}
                    {whyReminders.map((reminder, index) => {
                      const isExpanded = expandedAnchors.has(reminder.id)

                      return (
                        <View key={reminder.id} style={[styles.anchorCard, index > 0 && styles.anchorCardSpacing]}>
                          {/* Card Header */}
                          <TouchableOpacity
                            style={styles.anchorCardHeader}
                            onPress={() => toggleAnchor(reminder.id)}
                            activeOpacity={0.7}
                          >
                            <View style={styles.anchorCardHeaderLeft}>
                              <View style={styles.anchorCardHeaderIcon}>
                                <Ionicons name="water" size={24} color={ds.colors.primary.main} />
                              </View>
                              <Text style={styles.anchorCardTitle} numberOfLines={3}>
                                {generateCommitment(reminder)}
                              </Text>
                            </View>
                            <View style={styles.anchorCardHeaderRight}>
                              <Ionicons
                                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                                size={20}
                                color={ds.colors.text.secondary}
                              />
                            </View>
                          </TouchableOpacity>

                          {/* Expanded Content */}
                          {isExpanded && (
                            <View style={styles.anchorCardExpanded}>
                              {/* MY CUE Section */}
                              {reminder.cueDescription && (
                                <View style={styles.anchorSection}>
                                  <View style={styles.anchorSectionLabel}>
                                    <Ionicons name="notifications-outline" size={16} color={ds.colors.primary.main} />
                                    <Text style={styles.anchorSectionLabelText}>MY CUE</Text>
                                  </View>
                                  <View style={styles.anchorSectionContent}>
                                    <Text style={styles.anchorSectionText}>{reminder.cueDescription}</Text>
                                  </View>
                                </View>
                              )}

                              {/* MY WHY Section */}
                              <View style={styles.anchorSection}>
                                <View style={styles.anchorSectionLabel}>
                                  <Ionicons name="heart-outline" size={16} color={ds.colors.primary.main} />
                                  <Text style={styles.anchorSectionLabelText}>MY WHY</Text>
                                </View>
                                <View style={styles.anchorSectionContent}>
                                  <Text style={styles.anchorSectionText}>{reminder.whyText}</Text>
                                </View>
                              </View>

                              {/* MY VALUES Section */}
                              {reminder.values && reminder.values.length > 0 && (
                                <View style={styles.anchorSection}>
                                  <View style={styles.anchorSectionLabel}>
                                    <Ionicons name="radio-button-on-outline" size={16} color={ds.colors.primary.main} />
                                    <Text style={styles.anchorSectionLabelText}>MY VALUES</Text>
                                  </View>
                                  <View style={styles.anchorValuesRow}>
                                    {reminder.values.map((value, idx) => (
                                      <View key={idx} style={styles.anchorValueChip}>
                                        <Ionicons name="diamond-outline" size={12} color={ds.colors.primary.main} />
                                        <Text style={styles.anchorValueChipText}>{value}</Text>
                                      </View>
                                    ))}
                                  </View>
                                </View>
                              )}

                              {/* Action Buttons */}
                              <View style={styles.anchorActionButtons}>
                                <TouchableOpacity
                                  style={styles.updateWhyButton}
                                  onPress={() => handleEditAnchor(reminder)}
                                >
                                  <Text style={styles.updateWhyButtonText}>Update My Why</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                  style={styles.archiveWhyButton}
                                  onPress={() => {
                                    if (confirm('Archive this Why? You can restore it later from the archived section.')) {
                                      archiveReminder(reminder.id)
                                      setEditingAnchor(null)
                                    }
                                  }}
                                >
                                  <Text style={styles.archiveWhyButtonText}>Archive</Text>
                                </TouchableOpacity>
                              </View>
                            </View>
                          )}
                        </View>
                      )
                    })}

                    {/* Archived anchors (collapsible) */}
                    {archivedReminders.length > 0 && (
                      <View style={styles.archivedSection}>
                        <TouchableOpacity
                          style={styles.archivedHeader}
                          onPress={() => setArchivedExpanded(!archivedExpanded)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.archivedTitle}>
                            Archived Whys ({archivedReminders.length})
                          </Text>
                          <Ionicons
                            name={archivedExpanded ? 'chevron-up' : 'chevron-down'}
                            size={20}
                            color={ds.colors.text.secondary}
                          />
                        </TouchableOpacity>
                        {archivedExpanded && archivedReminders.map(reminder => (
                          <View key={reminder.id} style={styles.archivedAnchorRow}>
                            <Text style={styles.archivedAnchorName} numberOfLines={2}>
                              {reminder.whyText}
                            </Text>
                            <View style={styles.archivedAnchorActions}>
                              <TouchableOpacity
                                onPress={() => restoreReminder(reminder.id)}
                                disabled={!canAddNew}
                              >
                                <Text style={[
                                  styles.restoreButtonText,
                                  !canAddNew && styles.restoreButtonTextDisabled
                                ]}>
                                  Restore
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                onPress={() => {
                                  if (confirm('Permanently remove this Why? This action cannot be undone.')) {
                                    deleteReminder(reminder.id)
                                  }
                                }}
                              >
                                <Text style={styles.removeButtonText}>
                                  Remove
                                </Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        ))}
                      </View>
                    )}
                  </>
                ) : (
                  <>
                    {/* Empty state - prompt to ground Why */}
                    <View style={styles.emptyWhyState}>
                      <View style={styles.emptyWhyIconCircle}>
                        <Target size={48} color={ds.colors.primary.main} strokeWidth={2} />
                      </View>
                      <Text style={styles.emptyWhyTitle}>
                        Ground yourself in what matters most. Take a few minutes to define your parenting Why and set an intention that keeps you aligned.
                      </Text>
                      <TouchableOpacity
                        style={styles.groundYourWhyButton}
                        onPress={() => setShowGroundYourWhyFlow(true)}
                      >
                        <Text style={styles.groundYourWhyButtonText}>Ground Your Why →</Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            )}

            {/* Weekly Grounding Tile */}
            <View style={styles.tile}>
              <View style={styles.tileHeader}>
                <View style={styles.tileIconContainer}>
                  <Ionicons name="leaf" size={18} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.tileTitle}>Weekly Grounding</Text>
              </View>

              <Text style={styles.tileSubtitle}>Week {currentWeekNumber}</Text>

              {/* Grounding image */}
              <View style={styles.groundingImageWrapper}>
                <Image
                  source={getGroundingImageSource()}
                  style={styles.groundingTileImage}
                  resizeMode="contain"
                />
              </View>
              {/* Share button - below image */}
              <View style={styles.groundingTileButtons}>
                <Pressable style={styles.groundingShareButton} onPress={handleSocialMediaShare}>
                  <Ionicons name="share-social" size={16} color={ds.colors.text.inverse} />
                  <Text style={styles.groundingShareButtonText}>Share</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Past Reflections Section */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <View style={styles.iconContainer}>
                <Ionicons name="document-text" size={20} color={ds.colors.primary.main} />
              </View>
              <View style={styles.sectionTitleContainer}>
                <Text style={styles.sectionTitle}>Past Reflections</Text>
              </View>
              <Pressable style={styles.viewAllButton} onPress={() => router.push('/(tabs)/history')}>
                <Text style={styles.viewAllText}>View All</Text>
                <Ionicons name="chevron-forward" size={16} color={ds.colors.primary.main} />
              </Pressable>
            </View>

            {/* Past Reflections List */}
            <View style={styles.pastReflectionsList}>
              {recentReflections.filter(r => r.status === 'completed').slice(0, 3).map((reflection, index) => (
                <View key={reflection.id} style={styles.pastReflectionItem}>
                  <View style={styles.pastReflectionMain}>
                    <View style={styles.pastReflectionLeft}>
                      <Text style={styles.pastReflectionDate}>
                        {new Date(reflection.created_at).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric'
                        })}
                      </Text>
                      <Text style={styles.pastReflectionTitle}>
                        {reflection.title || `Reflection Session ${index + 1}`}
                      </Text>
                      <View style={styles.completedStatusBadge}>
                        <Text style={styles.completedStatusText}>Complete</Text>
                      </View>
                    </View>
                    <Pressable
                      style={styles.viewReflectionButton}
                      onPress={() => router.push(`/(tabs)/chat?session_id=${reflection.session_id}`)}
                    >
                      <Ionicons name="eye" size={16} color={ds.colors.primary.main} />
                      <Text style={styles.viewReflectionText}>View</Text>
                    </Pressable>
                  </View>
                </View>
              ))}

              {recentReflections.filter(r => r.status === 'completed').length === 0 && (
                <View style={styles.emptyReflectionsContainer}>
                  <Text style={styles.emptyReflectionsText}>
                    Complete your first reflection to see your journey here
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Quick Access Section */}
          <View style={styles.quickAccessSection}>
            <Text style={styles.quickAccessTitle}>Quick Access</Text>
            <Text style={styles.quickAccessSubtitle}>Tools and support for your co-parenting journey</Text>

            <View style={styles.quickAccessGrid}>
              <Pressable
                style={styles.quickAccessCard}
                onPress={() => setShowFeedbackSurvey(true)}
              >
                <View style={styles.quickAccessIconContainer}>
                  <Ionicons name="star" size={24} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.quickAccessCardTitle}>Feedback Survey</Text>
                <Text style={styles.quickAccessCardDescription}>Share your reflection experience</Text>
              </Pressable>

              <Pressable
                style={styles.quickAccessCard}
                onPress={() => router.push('/free-first-why')}
              >
                <View style={styles.quickAccessIconContainer}>
                  <Ionicons name="heart" size={24} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.quickAccessCardTitle}>Free First Win</Text>
                <Text style={styles.quickAccessCardDescription}>Connect with a BeH2O Certified Coach</Text>
                <Text style={styles.quickAccessCardSubtext}>FREE 15-minute coaching session</Text>
              </Pressable>

              <Pressable
                style={styles.quickAccessCard}
                onPress={() => setShowResourceLibrary(true)}
              >
                <View style={styles.quickAccessIconContainer}>
                  <Ionicons name="library" size={24} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.quickAccessCardTitle}>Resource Library</Text>
                <Text style={styles.quickAccessCardDescription}>Feelings & Needs Bank and Guardrails</Text>
              </Pressable>

              <Pressable
                style={styles.quickAccessCard}
                onPress={() => setShowProofOfReflection(true)}
              >
                <View style={styles.quickAccessIconContainer}>
                  <Ionicons name="document-text" size={24} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.quickAccessCardTitle}>Proof of Reflection</Text>
                <Text style={styles.quickAccessCardDescription}>Generate engagement certificate</Text>
              </Pressable>

              <Pressable
                style={[styles.quickAccessCard, styles.quickAccessCardDisabled]}
                disabled={true}
              >
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>Coming Soon!</Text>
                </View>
                <View style={styles.quickAccessIconContainer}>
                  <Ionicons name="mic" size={24} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.quickAccessCardTitle}>Founder Soundbite Request</Text>
                <Text style={styles.quickAccessCardDescription}>Request personalized guidance</Text>
              </Pressable>

              <Pressable style={[styles.quickAccessCard, styles.quickAccessCardDisabled]} disabled={true}>
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>Coming Soon!</Text>
                </View>
                <View style={styles.quickAccessIconContainer}>
                  <Ionicons name="people" size={24} color={ds.colors.primary.main} />
                </View>
                <Text style={styles.quickAccessCardTitle}>BeAligned Community Access</Text>
                <Text style={styles.quickAccessCardDescription}>Be part of the BeAligned Community</Text>
              </Pressable>
            </View>
          </View>

          {/* Legal Disclaimer */}
          <View style={styles.disclaimerContainer}>
            <Ionicons name="warning" size={16} color={ds.colors.warning} />
            <Text style={styles.disclaimerText}>BeAligned does not offer legal advice or therapy</Text>
          </View>
        </View>
      </ScrollView>

      {/* Social Media Share Modal */}
      <Modal
        visible={showSocialMediaModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowSocialMediaModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Share to Social Media</Text>
              <Pressable onPress={() => setShowSocialMediaModal(false)}>
                <Ionicons name="close" size={24} color={ds.colors.text.primary} />
              </Pressable>
            </View>

            <Text style={styles.modalSubtitle}>Choose your platform:</Text>

            <View style={styles.socialPlatforms}>
              <Pressable style={styles.platformButton} onPress={() => shareToSocialMedia('twitter')}>
                <Ionicons name="logo-twitter" size={24} color="#1DA1F2" />
                <Text style={styles.platformText}>Twitter</Text>
              </Pressable>

              <Pressable style={styles.platformButton} onPress={() => shareToSocialMedia('facebook')}>
                <Ionicons name="logo-facebook" size={24} color="#1877F2" />
                <Text style={styles.platformText}>Facebook</Text>
              </Pressable>

              <Pressable style={styles.platformButton} onPress={() => shareToSocialMedia('linkedin')}>
                <Ionicons name="logo-linkedin" size={24} color="#0A66C2" />
                <Text style={styles.platformText}>LinkedIn</Text>
              </Pressable>

              <Pressable style={styles.platformButton} onPress={() => shareToSocialMedia('instagram')}>
                <Ionicons name="logo-instagram" size={24} color="#E4405F" />
                <Text style={styles.platformText}>Instagram</Text>
              </Pressable>
            </View>

            <Pressable style={styles.genericShareButton} onPress={() => shareToSocialMedia('generic')}>
              <Ionicons name="share" size={20} color={ds.colors.primary.main} />
              <Text style={styles.genericShareText}>Use Device Share Menu</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Social Media Setup Modal */}
      <Modal
        visible={showSocialMediaSetup}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowSocialMediaSetup(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Set up {setupPlatform?.charAt(0).toUpperCase() + setupPlatform?.slice(1)}</Text>
              <Pressable onPress={() => setShowSocialMediaSetup(false)}>
                <Ionicons name="close" size={24} color={ds.colors.text.primary} />
              </Pressable>
            </View>

            <Text style={styles.modalSubtitle}>
              Connect your {setupPlatform} account to share directly to your profile.
            </Text>

            <View style={styles.setupForm}>
              <Text style={styles.setupLabel}>Account Handle/Username:</Text>
              <TextInput
                style={styles.setupInput}
                placeholder={`@your${setupPlatform}handle`}
                placeholderTextColor={ds.colors.text.tertiary}
                onChangeText={(text) => {
                  const newSettings = { ...socialMediaSettings }
                  newSettings[setupPlatform] = { handle: text }
                  setSocialMediaSettings(newSettings)
                }}
                value={socialMediaSettings[setupPlatform]?.handle || ''}
              />
            </View>

            <View style={styles.setupActions}>
              <Pressable
                style={styles.setupCancelButton}
                onPress={() => setShowSocialMediaSetup(false)}
              >
                <Text style={styles.setupCancelText}>Cancel</Text>
              </Pressable>

              <Pressable
                style={styles.setupSaveButton}
                onPress={async () => {
                  await saveSocialMediaSettings(socialMediaSettings)
                  setShowSocialMediaSetup(false)
                  // Now proceed with sharing
                  shareToSocialMedia(setupPlatform)
                }}
              >
                <Text style={styles.setupSaveText}>Save & Share</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.secondary,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: ds.spacing[4], // Reduced for mobile - will use more space
    paddingBottom: ds.spacing[8],
    maxWidth: 1200, // Max width for desktop
    width: '100%',
    alignSelf: 'center',
  },

  // New Header Section
  newHeaderSection: {
    backgroundColor: '#f0f7ff', // Light blue tinted background
    paddingHorizontal: ds.spacing[6],
    paddingVertical: ds.spacing[6],
    borderRadius: ds.borderRadius.xl,
    marginTop: ds.spacing[6], // Add margin below nav
    marginBottom: ds.spacing[6],
    marginHorizontal: ds.spacing[4], // Now inside content wrapper, match other cards
    ...ds.shadows.lg,
  },
  welcomeRow: {
    marginBottom: ds.spacing[4],
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: ds.spacing[4],
  },
  welcomeText: {
    fontSize: ds.typography.fontSize.lg.size * 1.44,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
    flexShrink: 1,
    flexWrap: 'nowrap',
  },
  welcomeTextMobile: {
    fontSize: ds.typography.fontSize.lg.size * 1.1,
  },
  getStartedButton: {
    backgroundColor: ds.colors.primary.main,
    paddingHorizontal: ds.spacing[5],
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.full,
    ...ds.shadows.md,
    alignSelf: 'center',
  },
  getStartedButtonMobile: {
    marginTop: ds.spacing[4],
    alignSelf: 'flex-start',
  },
  getStartedButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
    fontFamily: ds.typography.fontFamily.base,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: ds.spacing[4],
  },
  statsRowMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  statsCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  targetContainer: {
    alignItems: 'flex-start',
    marginTop: -ds.spacing[4],
  },
  targetContainerMobile: {
    marginTop: ds.spacing[4],
    paddingTop: ds.spacing[4],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
  },
  lastReflectionRow: {
    width: '100%',
    marginTop: ds.spacing[2],
    marginBottom: ds.spacing[2],
  },
  targetTextContainer: {
    marginTop: ds.spacing[6],
    alignItems: 'flex-start',
  },
  targetTextContainerMobile: {
    marginTop: 0,
    flex: 1,
  },
  targetLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: '#1a1a1a',
    fontFamily: ds.typography.fontFamily.base,
  },
  targetValue: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  statsNumberContainer: {
    marginLeft: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ds.spacing[6],
    marginTop: ds.spacing[4],
  },
  statsNumberContainerMobile: {
    marginLeft: 0,
    marginTop: 0,
    minHeight: 60,
    width: '100%',
  },
  statsNumberContainerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statsNumberContainerColumn: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  statsNumberAndLabel: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: ds.spacing[6],
    flex: 1,
    minWidth: 0,
  },
  statsNumberAndLabelMobile: {
    flexDirection: 'column',
    gap: ds.spacing[2],
  },
  statsNumber: {
    fontSize: ds.typography.fontSize['4xl'].size * 1.2,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.primary.main,
    fontFamily: ds.typography.fontFamily.heading,
    lineHeight: ds.typography.fontSize['4xl'].size * 1.2,
    minWidth: 40,
  },
  statsLabelContainer: {
    flex: 1,
    alignItems: 'flex-start',
    minWidth: 0,
  },
  statsLabel: {
    fontSize: ds.typography.fontSize.xl.size,
    color: ds.colors.text.primary,
    fontWeight: ds.typography.fontWeight.bold,
    fontFamily: ds.typography.fontFamily.heading,
    flexShrink: 1,
  },
  statsTextContainer: {
    flex: 1,
    minWidth: 0,
  },
  statsTextContainerMobile: {
    flex: 1,
    minWidth: 0,
    width: '100%',
  },
  statsTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
    marginBottom: ds.spacing[1],
  },
  statsSubtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    marginTop: 0,
    flexShrink: 1,
  },
  lastReflectionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontFamily: ds.typography.fontFamily.base,
    marginTop: ds.spacing[1],
    flexShrink: 1,
  },
  motivationalMessage: {
    fontSize: ds.typography.fontSize.sm.size * 1.1,
    color: ds.colors.primary.main,
    textAlign: 'left',
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.sm.lineHeight + 4,
    flexShrink: 1,
  },


  // Main Reflection Action
  reflectionActionCard: {
    backgroundColor: '#f0f7ff', // Light blue tinted background
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[8],
    marginBottom: ds.spacing[6],
    marginHorizontal: ds.spacing[4], // Reset to original - content wrapper handles the padding
    alignItems: 'center',
    ...ds.shadows.lg,
  },
  playButtonContainer: {
    marginBottom: ds.spacing[4],
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: ds.colors.primary.main,
    alignItems: 'center',
    justifyContent: 'center',
    ...ds.shadows.lg,
  },
  actionTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
    flexShrink: 1,
  },
  actionSubtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.base,
    flexShrink: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonsMobile: {
    flexDirection: 'column',
    width: '100%',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ds.spacing[2],
    paddingHorizontal: ds.spacing[4],
    borderRadius: ds.borderRadius.md,
    minWidth: 140,
  },
  primaryButton: {
    backgroundColor: ds.colors.primary.main,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
  },
  primaryButtonText: {
    color: ds.colors.text.inverse,
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  secondaryButtonText: {
    color: ds.colors.primary.main,
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  buttonIcon: {
    marginRight: ds.spacing[2],
  },

  // Getting Started Tip
  gettingStartedTip: {
    backgroundColor: 'rgba(255, 255, 255, 0.7)',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[3],
    marginTop: ds.spacing[4],
  },
  gettingStartedTipLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold as any,
    color: ds.colors.primary.main,
    marginBottom: ds.spacing[1],
  },
  gettingStartedTipText: {
    fontSize: ds.typography.fontSize.sm.size,
    lineHeight: ds.typography.fontSize.sm.lineHeight,
    color: ds.colors.text.secondary,
  },

  // Section Cards
  sectionCard: {
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[6],
    marginBottom: ds.spacing[6],
    marginHorizontal: ds.spacing[4], // Match other panels width
    ...ds.shadows.base,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: ds.spacing[4],
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: ds.colors.primary.light + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: ds.spacing[3],
  },
  targetIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#e0f2fe',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: ds.spacing[3],
  },
  sectionTitleContainer: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  sectionSubtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    fontFamily: ds.typography.fontFamily.base,
    flexShrink: 1,
  },
  sectionAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
  },
  actionLinkText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },

  // Your Why Section
  quoteContainer: {
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
  },
  quote: {
    fontSize: ds.typography.fontSize.base.size,
    fontStyle: 'italic',
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.base.lineHeight + 4,
    fontFamily: ds.typography.fontFamily.base,
  },

  // Tiles Row - Side by Side Layout
  tilesRow: {
    flexDirection: 'row',
    gap: ds.spacing[4],
    marginHorizontal: ds.spacing[4],
    marginBottom: ds.spacing[6],
  },
  tilesRowMobile: {
    flexDirection: 'column',
  },
  tile: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[5],
    minHeight: 480,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    ...ds.shadows.lg,
  },
  tileExpanded: {
    flex: 'none' as any,
    width: '100%',
  },
  tileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginBottom: ds.spacing[3],
  },
  tileIconContainer: {
    width: 36,
    height: 36,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    flex: 1,
  },
  tileSubtitle: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[3],
  },
  tileValuesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
    marginTop: ds.spacing[2],
  },
  tileValueChip: {
    backgroundColor: ds.colors.primary.lightest,
    paddingVertical: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    borderRadius: ds.borderRadius.full,
    borderWidth: 1,
    borderColor: ds.colors.primary.light,
  },
  tileValueChipText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.dark,
    fontWeight: ds.typography.fontWeight.medium,
  },
  tileExpandButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[1],
    marginTop: 'auto',
    paddingTop: ds.spacing[3],
  },
  tileExpandButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  groundingThumbnail: {
    width: '100%',
    height: 100,
    borderRadius: ds.borderRadius.lg,
    marginTop: ds.spacing[2],
  },
  groundingImageWrapper: {
    position: 'relative',
  },
  groundingTileImage: {
    width: '100%',
    height: 360,
    borderRadius: ds.borderRadius.lg,
  },
  groundingTileButtons: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 'auto',
  },
  groundingShareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[2],
    paddingHorizontal: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
  },
  groundingShareButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.inverse,
  },
  tileActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingVertical: ds.spacing[1],
  },
  tileActionButtonText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  // Mini anchor card styles for tile
  miniAnchorCard: {
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[3],
    marginTop: ds.spacing[2],
    borderLeftWidth: 3,
    borderLeftColor: ds.colors.primary.main,
  },
  miniAnchorCue: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    marginBottom: ds.spacing[1],
  },
  miniAnchorWhy: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    lineHeight: 18,
  },
  miniAnchorValues: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[1],
    marginTop: ds.spacing[2],
  },
  miniValueChip: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.dark,
    backgroundColor: ds.colors.primary.lightest,
    paddingHorizontal: ds.spacing[2],
    paddingVertical: 2,
    borderRadius: ds.borderRadius.full,
    overflow: 'hidden',
  },
  moreAnchorsText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    marginTop: ds.spacing[2],
    textAlign: 'center',
  },
  tileActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 'auto',
    paddingTop: ds.spacing[3],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[100],
  },
  addAnotherWhyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingVertical: ds.spacing[1],
  },
  addAnotherWhyText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  groundYourWhyTileButton: {
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[5],
    borderRadius: ds.borderRadius.lg,
    alignItems: 'center',
    marginTop: 'auto',
  },
  groundYourWhyTileButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
  },
  whyEmptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ds.spacing[4],
  },
  whyEmptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[4],
  },
  whyEmptyTitle: {
    fontSize: ds.typography.fontSize['2xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[3],
  },
  whyEmptyBody: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[2],
    paddingHorizontal: ds.spacing[2],
  },
  whyEmptyTagline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    marginTop: ds.spacing[2],
    marginBottom: ds.spacing[4],
  },
  whyEmptyTaglineText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontStyle: 'italic',
  },
  whyFilledTaglineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    marginTop: 'auto',
    paddingTop: ds.spacing[4],
  },
  whyFilledTaglineText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.primary.main,
    fontStyle: 'italic',
    fontWeight: ds.typography.fontWeight.medium,
  },

  // Your Core Why Section - White with Grey Border
  yourCoreWhyCard: {
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[6],
    marginBottom: ds.spacing[6],
    marginHorizontal: ds.spacing[4], // Match other panels width
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    ...ds.shadows.lg,
  },
  // Blue Inner Box for "Your Child's Stability"
  blueFoundationalBox: {
    backgroundColor: '#e3f2ff',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    marginVertical: ds.spacing[4],
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  whiteFoundationalValueTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    marginLeft: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
    flexShrink: 1,
  },
  whiteFoundationalValueDescription: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.base.lineHeight,
    marginBottom: ds.spacing[3],
    fontFamily: ds.typography.fontFamily.base,
    flexShrink: 1,
  },
  whiteConsistencyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderRadius: ds.borderRadius.full,
    alignSelf: 'center',
  },
  whiteConsistencyText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: '#000000',
    marginLeft: ds.spacing[1],
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
    flexShrink: 1,
  },
  foundationalValueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[2],
  },
  reminderBox: {
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    marginTop: ds.spacing[4],
  },
  reminderText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.sm.lineHeight + 4,
    fontFamily: ds.typography.fontFamily.base,
  },
  reminderBold: {
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
  },
  // New Why Reminder Styles
  setupWhyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.lg,
  },
  setupWhyButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  emptyWhyState: {
    alignItems: 'center',
    paddingVertical: ds.spacing[8],
    paddingHorizontal: ds.spacing[6],
  },
  emptyWhyIconCircle: {
    width: 96,
    height: 96,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[6],
  },
  emptyWhyTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    lineHeight: ds.typography.fontSize.lg.lineHeight * 1.4,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    marginBottom: ds.spacing[6],
  },
  groundYourWhyButton: {
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[8],
    borderRadius: ds.borderRadius.lg,
  },
  groundYourWhyButtonText: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
  },
  whyContentBox: {
    paddingVertical: ds.spacing[6],
    alignItems: 'center',
  },
  whyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[4],
  },
  whyText: {
    fontSize: ds.typography.fontSize.xl.size,
    lineHeight: ds.typography.fontSize.xl.lineHeight * 1.5,
    color: ds.colors.text.primary,
    textAlign: 'center',
    marginBottom: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
  },
  reminderStatusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.lightest,
    paddingVertical: ds.spacing[2],
    paddingHorizontal: ds.spacing[4],
    borderRadius: ds.borderRadius.full,
  },
  reminderStatusText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.dark,
    fontWeight: ds.typography.fontWeight.medium,
  },
  whyContentBoxSpacing: {
    marginTop: ds.spacing[6],
  },
  anchorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[4],
  },
  anchorName: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    flex: 1,
  },
  anchorMenuButton: {
    padding: ds.spacing[2],
  },
  valuesSection: {
    marginTop: ds.spacing[4],
    marginBottom: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    width: '100%',
  },
  valuesLabel: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[2],
    fontWeight: ds.typography.fontWeight.medium,
  },
  valuesChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  valueChip: {
    backgroundColor: ds.colors.primary.lightest,
    paddingVertical: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    borderRadius: ds.borderRadius.full,
    borderWidth: 1,
    borderColor: ds.colors.primary.light,
  },
  valueChipText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.dark,
    fontWeight: ds.typography.fontWeight.medium,
  },
  // New Anchor Card Styles
  anchorCard: {
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.xl,
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    overflow: 'hidden',
  },
  anchorCardSpacing: {
    marginTop: ds.spacing[4],
  },
  anchorCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: ds.spacing[4],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
  },
  anchorCardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    flex: 1,
  },
  anchorCardHeaderIcon: {
    width: 48,
    height: 48,
    borderRadius: ds.borderRadius.full,
    backgroundColor: ds.colors.primary.lightest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  anchorCardTriggerIcon: {
    marginLeft: -8,
  },
  anchorCardTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    flex: 1,
  },
  anchorCardHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  anchorCardSettingsButton: {
    padding: ds.spacing[2],
  },
  anchorCardChevron: {
    marginLeft: ds.spacing[1],
  },
  anchorCardCollapsed: {
    padding: ds.spacing[4],
    paddingTop: ds.spacing[3],
  },
  anchorCardCollapsedText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight * 1.4,
    color: ds.colors.text.primary,
  },
  anchorCardExpanded: {
    padding: ds.spacing[4],
    gap: ds.spacing[5],
  },
  anchorSection: {
    gap: ds.spacing[2],
  },
  anchorSectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  anchorSectionLabelText: {
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.primary.main,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  anchorSectionContent: {
    backgroundColor: ds.colors.neutral[50],
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
  },
  anchorSectionText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight * 1.4,
    color: ds.colors.text.primary,
  },
  anchorCommitmentText: {
    fontSize: ds.typography.fontSize.base.size,
    lineHeight: ds.typography.fontSize.base.lineHeight * 1.5,
    color: ds.colors.text.primary,
    fontStyle: 'italic',
  },
  anchorValuesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[2],
  },
  anchorValueChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    backgroundColor: ds.colors.primary.lightest,
    paddingVertical: ds.spacing[2],
    paddingHorizontal: ds.spacing[3],
    borderRadius: ds.borderRadius.full,
    borderWidth: 1,
    borderColor: ds.colors.primary.light,
  },
  anchorValueChipText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.dark,
    fontWeight: ds.typography.fontWeight.medium,
  },
  anchorActionButtons: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    marginTop: ds.spacing[2],
  },
  updateWhyButton: {
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[6],
    borderRadius: ds.borderRadius.lg,
    flex: 1,
  },
  updateWhyButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.inverse,
    textAlign: 'center',
  },
  archiveWhyButton: {
    backgroundColor: ds.colors.neutral[100],
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[6],
    borderRadius: ds.borderRadius.lg,
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    flex: 1,
  },
  archiveWhyButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
    textAlign: 'center',
  },
  archivedSection: {
    marginTop: ds.spacing[6],
    paddingTop: ds.spacing[6],
    borderTopWidth: 1,
    borderTopColor: ds.colors.neutral[200],
  },
  archivedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[3],
  },
  archivedTitle: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.secondary,
  },
  archivedAnchorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    backgroundColor: ds.colors.neutral[50],
    borderRadius: ds.borderRadius.md,
    marginBottom: ds.spacing[2],
  },
  archivedAnchorName: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
  },
  restoreButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
  },
  restoreButtonTextDisabled: {
    color: ds.colors.neutral[400],
  },
  archivedAnchorActions: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    alignItems: 'center',
  },
  removeButtonText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: '#DC2626', // Red color to indicate destructive action
  },

  // Past Reflections Section
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
  },
  viewAllText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  pastReflectionsList: {
    marginTop: ds.spacing[4],
  },
  pastReflectionItem: {
    paddingVertical: ds.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: ds.colors.neutral[100],
  },
  pastReflectionMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pastReflectionLeft: {
    flex: 1,
  },
  pastReflectionDate: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[1],
  },
  pastReflectionTitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
    marginBottom: ds.spacing[2],
  },
  completedStatusBadge: {
    backgroundColor: ds.colors.success + '15',
    paddingHorizontal: ds.spacing[2],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.sm,
    alignSelf: 'flex-start',
  },
  completedStatusText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.success,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  viewReflectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[1],
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[2],
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.md,
    backgroundColor: 'transparent',
  },
  viewReflectionText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  emptyReflectionsContainer: {
    paddingVertical: ds.spacing[8],
    alignItems: 'center',
  },
  emptyReflectionsText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },

  // Proof Section
  completedBadge: {
    backgroundColor: ds.colors.success + '20',
    paddingHorizontal: ds.spacing[3],
    paddingVertical: ds.spacing[1],
    borderRadius: ds.borderRadius.full,
  },
  completedText: {
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.success,
    fontFamily: ds.typography.fontFamily.base,
  },

  // Weekly Grounding - Header
  groundingHeader: {
    alignItems: 'flex-start',
    marginBottom: ds.spacing[4],
  },
  groundingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
    marginBottom: ds.spacing[1],
  },

  // Weekly Grounding - Image Design
  groundingImageCard: {
    alignItems: 'flex-start',
    marginTop: ds.spacing[4],
    width: '100%',
  },
  groundingImageContainer: {
    width: '100%',
    maxWidth: 389,
    alignSelf: 'flex-start',
    marginBottom: ds.spacing[4],
    borderRadius: ds.borderRadius.xl,
    ...ds.shadows.lg,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 6,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    overflow: 'hidden',
  },
  groundingWeeklyImage: {
    width: '100%',
    height: 389,
    maxWidth: 389,
    borderRadius: ds.borderRadius.xl,
  },

  // Quick Access Section
  quickAccessSection: {
    marginBottom: ds.spacing[8],
    marginHorizontal: ds.spacing[4], // Match other panels width
  },
  quickAccessTitle: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
  },
  quickAccessSubtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[6],
    fontFamily: ds.typography.fontFamily.base,
  },
  quickAccessGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[4],
  },
  quickAccessCard: {
    width: '47%',
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    alignItems: 'flex-start',
    ...ds.shadows.sm,
    minHeight: 120,
    position: 'relative',
  },
  quickAccessCardDisabled: {
    opacity: 0.6,
  },
  comingSoonBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#F4A582',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: ds.borderRadius.full,
    zIndex: 10,
  },
  comingSoonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.xs.size,
    fontWeight: ds.typography.fontWeight.bold,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickAccessIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ds.colors.primary.light + '20',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: ds.spacing[3],
  },
  quickAccessCardTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.heading,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
  },
  quickAccessCardDescription: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[1],
    fontFamily: ds.typography.fontFamily.base,
    lineHeight: ds.typography.fontSize.sm.lineHeight + 2,
  },
  quickAccessCardSubtext: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },

  // Disclaimer
  disclaimerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.warning + '10',
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    borderRadius: ds.borderRadius.lg,
    marginBottom: ds.spacing[6],
  },
  disclaimerText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },

  // Social Media Sharing Styles
  groundingShareContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ds.spacing[3],
  },
  socialMediaPrimaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[4],
    paddingHorizontal: ds.spacing[6],
    borderRadius: ds.borderRadius.lg,
    flex: 1,
    ...ds.shadows.base,
  },
  socialMediaPrimaryText: {
    color: ds.colors.text.inverse,
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  shareGroundingSecondaryButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ds.colors.background.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
    ...ds.shadows.sm,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: ds.colors.background.primary,
    borderRadius: ds.borderRadius.xl,
    padding: ds.spacing[6],
    margin: ds.spacing[6],
    minWidth: 300,
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: ds.spacing[4],
  },
  modalTitle: {
    fontSize: ds.typography.fontSize.lg.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  modalSubtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    marginBottom: ds.spacing[4],
    fontFamily: ds.typography.fontFamily.base,
  },
  socialPlatforms: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ds.spacing[3],
    marginBottom: ds.spacing[6],
  },
  platformButton: {
    alignItems: 'center',
    padding: ds.spacing[3],
    borderRadius: ds.borderRadius.lg,
    backgroundColor: ds.colors.neutral[50],
    minWidth: 80,
    flex: 1,
  },
  platformText: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.primary,
    marginTop: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.base,
  },
  genericShareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[3],
    borderWidth: 1,
    borderColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.lg,
    backgroundColor: 'transparent',
  },
  genericShareText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.primary.main,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },

  // Social Media Setup Modal Styles
  setupForm: {
    marginVertical: ds.spacing[6],
  },
  setupLabel: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[2],
    fontFamily: ds.typography.fontFamily.base,
  },
  setupInput: {
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.md,
    paddingHorizontal: ds.spacing[4],
    paddingVertical: ds.spacing[3],
    fontSize: ds.typography.fontSize.base.size,
    fontFamily: ds.typography.fontFamily.base,
    backgroundColor: ds.colors.background.primary,
  },
  setupActions: {
    flexDirection: 'row',
    gap: ds.spacing[3],
    marginTop: ds.spacing[4],
  },
  setupCancelButton: {
    flex: 1,
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.md,
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  setupCancelText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.secondary,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  setupSaveButton: {
    flex: 1,
    paddingVertical: ds.spacing[3],
    paddingHorizontal: ds.spacing[4],
    backgroundColor: ds.colors.primary.main,
    borderRadius: ds.borderRadius.md,
    alignItems: 'center',
    ...ds.shadows.sm,
  },
  setupSaveText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.inverse,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },

})