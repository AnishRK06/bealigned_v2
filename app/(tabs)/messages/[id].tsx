import { View, Text, ScrollView, Pressable, StyleSheet, Linking } from 'react-native'
import { useState, useEffect } from 'react'
import { useRouter, useLocalSearchParams } from 'expo-router'
import { ArrowLeft, Mail, ExternalLink } from 'lucide-react-native'
import ds from '../../../styles/design-system'
import { supabase } from '../../../lib/supabase'

interface ContactMessage {
  id: string
  sender_name: string
  sender_email: string
  message: string
  is_read: boolean
  created_at: string
}

export default function MessageDetail() {
  const router = useRouter()
  const { id } = useLocalSearchParams()
  const [message, setMessage] = useState<ContactMessage | null>(null)
  const [loading, setLoading] = useState(true)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    // Get current user
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id || null)
    })
  }, [])

  useEffect(() => {
    if (userId && id) {
      loadMessage()
    }
  }, [userId, id])

  const loadMessage = async () => {
    if (!userId || !id) return

    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .eq('id', id)
        .eq('recipient_user_id', userId)
        .single()

      if (error) throw error
      setMessage(data)

      // Mark as read if not already
      if (data && !data.is_read) {
        await supabase
          .from('contact_messages')
          .update({ is_read: true, read_at: new Date().toISOString() })
          .eq('id', id)
      }
    } catch (error) {
      console.error('Error loading message:', error)
    } finally {
      setLoading(false)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return date.toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const handleEmailReply = () => {
    if (message) {
      Linking.openURL(`mailto:${message.sender_email}?subject=Re: Your message to BeAligned`)
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading message...</Text>
      </View>
    )
  }

  if (!message) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Message not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#5EC3EA" />
          <Text style={styles.backButtonText}>Back to Messages</Text>
        </Pressable>
      </View>
    )
  }

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <ArrowLeft size={20} color="#5EC3EA" />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
      </View>

      {/* Message Content */}
      <View style={styles.messageContainer}>
        <View style={styles.messageHeader}>
          <View style={styles.iconCircle}>
            <Mail size={32} color="#5EC3EA" />
          </View>
          <View style={styles.senderInfo}>
            <Text style={styles.senderName}>{message.sender_name}</Text>
            <Text style={styles.senderEmail}>{message.sender_email}</Text>
            <Text style={styles.messageDate}>{formatDate(message.created_at)}</Text>
          </View>
        </View>

        <View style={styles.messageBody}>
          <Text style={styles.messageText}>{message.message}</Text>
        </View>

        {/* Reply Button */}
        <Pressable style={styles.replyButton} onPress={handleEmailReply}>
          <ExternalLink size={20} color="#FFFFFF" />
          <Text style={styles.replyButtonText}>Reply via Email</Text>
        </Pressable>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
  },
  header: {
    padding: ds.spacing[6],
    paddingTop: ds.spacing[12],
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ds.spacing[2],
  },
  backButtonText: {
    fontSize: ds.typography.fontSize.base.size,
    color: '#5EC3EA',
    fontWeight: ds.typography.fontWeight.medium,
  },
  messageContainer: {
    padding: ds.spacing[6],
  },
  messageHeader: {
    flexDirection: 'row',
    gap: ds.spacing[4],
    marginBottom: ds.spacing[6],
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(94, 195, 234, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  senderInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  senderName: {
    fontSize: ds.typography.fontSize.xl.size,
    fontWeight: ds.typography.fontWeight.semibold,
    color: ds.colors.text.primary,
    marginBottom: ds.spacing[1],
  },
  senderEmail: {
    fontSize: ds.typography.fontSize.base.size,
    color: '#5EC3EA',
    marginBottom: ds.spacing[1],
  },
  messageDate: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.tertiary,
  },
  messageBody: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[6],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
    marginBottom: ds.spacing[6],
  },
  messageText: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    lineHeight: ds.typography.fontSize.lg.lineHeight,
  },
  replyButton: {
    backgroundColor: '#5EC3EA',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: ds.spacing[2],
    padding: ds.spacing[4],
    borderRadius: ds.borderRadius.md,
  },
  replyButtonText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  loadingText: {
    textAlign: 'center',
    color: ds.colors.text.secondary,
    padding: ds.spacing[8],
  },
  errorText: {
    textAlign: 'center',
    color: ds.colors.text.secondary,
    padding: ds.spacing[8],
    fontSize: ds.typography.fontSize.lg.size,
  },
})
