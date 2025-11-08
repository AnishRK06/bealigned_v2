import * as Clipboard from 'expo-clipboard'
import { Message } from '../types'

/**
 * Formats a reflection conversation into clean, readable text
 * Copies exactly what appears in chat bubbles with simple User/BeAligned labels
 */
export function formatReflectionText(
  messages: Message[],
  chatVersion: number,
  sessionId?: string,
  createdAt?: Date | string
): string {
  if (!messages || messages.length === 0) {
    return ''
  }

  let formattedText = ''

  messages.forEach((message) => {
    // Add message label with bold formatting and colon
    if (message.role === 'user') {
      formattedText += '𝗨𝘀𝗲𝗿:\n'
    } else if (message.role === 'assistant') {
      formattedText += '𝗕𝗲𝗔𝗹𝗶𝗴𝗻𝗲𝗱:\n'
    }

    // Add message content exactly as it appears in the chat bubble
    formattedText += `${message.content}\n\n`
  })

  // Add metadata footer if session info is provided
  if (sessionId || createdAt) {
    formattedText += '---\n'

    if (sessionId) {
      formattedText += `Reflection ID: ${sessionId}\n`
    }

    if (createdAt) {
      const date = typeof createdAt === 'string' ? new Date(createdAt) : createdAt
      const formattedDate = date.toLocaleString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      })
      formattedText += `Date: ${formattedDate}\n`
    }
  }

  return formattedText.trim()
}

/**
 * Copies the formatted reflection text to clipboard
 * Returns success state and any error message
 */
export async function copyReflectionToClipboard(
  messages: Message[],
  chatVersion: number,
  sessionId?: string,
  createdAt?: Date | string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Format the reflection text with metadata
    const formattedText = formatReflectionText(messages, chatVersion, sessionId, createdAt)

    if (!formattedText) {
      return {
        success: false,
        error: 'No messages to copy'
      }
    }

    // Copy to clipboard using expo-clipboard
    await Clipboard.setStringAsync(formattedText)

    return { success: true }
  } catch (error) {
    console.error('Failed to copy reflection:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to copy'
    }
  }
}
