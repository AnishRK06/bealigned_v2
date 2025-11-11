import { supabase } from './supabase'
import { Alert } from 'react-native'
import debug from './debugLogger'

interface ExportChatPDFOptions {
  sessionId: string
  firstMessage?: string
}

/**
 * Exports a chat session as a PDF file
 * Shared utility used by main chat and admin reflection review
 */
export async function exportChatPDF({ sessionId, firstMessage }: ExportChatPDFOptions): Promise<void> {
  debug.log('📤 Exporting chat PDF', {
    sessionId,
    firstMessage: firstMessage?.substring(0, 50)
  })

  if (!sessionId) {
    debug.log('❌ No session ID provided')
    Alert.alert('No Chat to Export', 'No valid session to export.')
    return
  }

  try {
    debug.log('🚀 Calling export-pdf function...')

    // Get the auth token for the request
    const { data: { session: authSession } } = await supabase.auth.getSession()
    if (!authSession) {
      Alert.alert('Authentication Error', 'Please log in to export chats.')
      return
    }

    // Make direct fetch request to get binary PDF data
    const response = await fetch(`${supabase.supabaseUrl}/functions/v1/export-pdf`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${authSession.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sessionId,
        format: 'pdf'
      })
    })

    debug.log('📥 Export response received:', response.status)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('❌ PDF Export failed:', {
        status: response.status,
        statusText: response.statusText,
        error: errorText,
        sessionId
      })
      Alert.alert('Export Failed', `HTTP ${response.status}: ${errorText}`)
      return
    }

    // Get PDF as blob
    const blob = await response.blob()
    debug.log('💾 Processing PDF download... Blob size:', blob.size)

    if (blob.size === 0) {
      Alert.alert('Export Failed', 'Empty PDF received')
      return
    }

    // Create download link
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url

    // Generate filename matching the backend format
    const now = new Date()
    const dateStr = now.toISOString().split('T')[0]
    const timeStr = now.toTimeString().split(' ')[0].replace(/:/g, '-')
    const sessionShort = sessionId?.split('-')[0] || 'session'
    const filename = `BeAligned_Chat__${dateStr}_${timeStr}_${sessionShort}.pdf`

    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)

    Alert.alert('Success', `Chat exported as ${filename}`)
  } catch (error) {
    const errorMessage = error.message || 'Could not export chat as PDF. Please try again.'
    Alert.alert('Export Failed', errorMessage)
  }
}
