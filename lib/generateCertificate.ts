import { supabase } from './supabase'
import { Alert, Platform } from 'react-native'
import debug from './debugLogger'

interface GenerateCertificateOptions {
  startDate: string // ISO date string
  endDate: string // ISO date string
  periodLabel: string // e.g., "Last 30 Days" or "Jan 1, 2025 - Jan 31, 2025"
}

// Get the Supabase URL from env
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_STAGING_URL ||
                     process.env.EXPO_PUBLIC_SUPABASE_LOCAL_URL ||
                     process.env.EXPO_PUBLIC_SUPABASE_PROD_URL

/**
 * Generates and downloads a Proof of Reflection certificate PDF
 */
export async function generateCertificatePDF({
  startDate,
  endDate,
  periodLabel,
}: GenerateCertificateOptions): Promise<boolean> {
  debug.log('📜 Generating certificate PDF', {
    startDate,
    endDate,
    periodLabel,
  })

  try {
    // Get the auth token for the request
    const { data: { session: authSession } } = await supabase.auth.getSession()
    if (!authSession) {
      Alert.alert('Authentication Error', 'Please log in to generate certificates.')
      return false
    }

    debug.log('🚀 Calling generate-certificate function...')

    // Make direct fetch request to get binary PDF data
    const response = await fetch(`${SUPABASE_URL}/functions/v1/generate-certificate`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authSession.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        startDate,
        endDate,
        periodLabel,
      }),
    })

    debug.log('📥 Certificate response received:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ Certificate generation failed:', {
        status: response.status,
        statusText: response.statusText,
        error: errorText,
      })
      Alert.alert('Generation Failed', `Could not generate certificate. Please try again.`)
      return false
    }

    // Get PDF as blob
    const blob = await response.blob()
    debug.log('💾 Processing PDF download... Blob size:', blob.size)

    if (blob.size === 0) {
      Alert.alert('Generation Failed', 'Empty PDF received')
      return false
    }

    // Generate filename
    const now = new Date()
    const dateStr = now.toISOString().split('T')[0]
    const filename = `BeAligned_Certificate_${dateStr}.pdf`

    if (Platform.OS === 'web') {
      // Web: Create download link and trigger click
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      Alert.alert('Success', `Certificate downloaded as ${filename}`)
    } else {
      // Mobile: Use expo-sharing if available, otherwise show alert
      try {
        const Sharing = await import('expo-sharing')
        const FileSystem = await import('expo-file-system')

        if (FileSystem.documentDirectory) {
          const fileUri = `${FileSystem.documentDirectory}${filename}`

          // Convert blob to base64
          const reader = new FileReader()
          const base64Promise = new Promise<string>((resolve, reject) => {
            reader.onload = () => {
              const base64 = (reader.result as string).split(',')[1]
              resolve(base64)
            }
            reader.onerror = reject
          })
          reader.readAsDataURL(blob)

          const base64Data = await base64Promise
          await FileSystem.writeAsStringAsync(fileUri, base64Data, {
            encoding: FileSystem.EncodingType.Base64,
          })

          debug.log('📁 Certificate saved to:', fileUri)

          // Try to share the file
          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(fileUri, {
              mimeType: 'application/pdf',
              dialogTitle: 'Save Certificate',
            })
          } else {
            Alert.alert(
              'Certificate Saved',
              `Your certificate has been saved as ${filename}. You can find it in your device's Files app.`
            )
          }
        }
      } catch (mobileError) {
        console.error('Mobile save error:', mobileError)
        Alert.alert(
          'Download Not Supported',
          'Certificate download is optimized for web. Please use the web version to download your certificate.'
        )
      }
    }

    return true
  } catch (error) {
    console.error('❌ Certificate generation error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Could not generate certificate. Please try again.'
    Alert.alert('Generation Failed', errorMessage)
    return false
  }
}
