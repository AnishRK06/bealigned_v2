import { View, Text, ScrollView, Pressable, StyleSheet, RefreshControl } from 'react-native'
import { useState, useEffect } from 'react'
import { useRouter } from 'expo-router'
import { Mail, MailOpen } from 'lucide-react-native'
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

export default function Messages() {
  const router = useRouter()
  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    // Get current user
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id || null)
    })
  }, [])

  const loadMessages = async () => {
    if (!userId) return

    try {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .eq('recipient_user_id', userId)
        .order('created_at', { ascending: false })

      if (error) throw error
      setMessages(data || [])
    } catch (error) {
      console.error('Error loading messages:', error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    if (userId) {
      loadMessages()
    }
  }, [userId])

  const handleRefresh = () => {
    setRefreshing(true)
    loadMessages()
  }

  const markAsRead = async (messageId: string) => {
    try {
      await supabase
        .from('contact_messages')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', messageId)

      // Update local state
      setMessages(prev =>
        prev.map(msg => msg.id === messageId ? { ...msg, is_read: true } : msg)
      )
    } catch (error) {
      console.error('Error marking message as read:', error)
    }
  }

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 60) return `${diffMins}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays < 7) return `${diffDays}d ago`
    return date.toLocaleDateString()
  }

  const unreadCount = messages.filter(m => !m.is_read).length

  return (
    <ScrollView
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
        {unreadCount > 0 && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{unreadCount} unread</Text>
          </View>
        )}
      </View>

      {loading ? (
        <Text style={styles.loadingText}>Loading messages...</Text>
      ) : messages.length === 0 ? (
        <View style={styles.emptyState}>
          <Mail size={48} color={ds.colors.neutral[400]} />
          <Text style={styles.emptyText}>No messages yet</Text>
        </View>
      ) : (
        <View style={styles.messageList}>
          {messages.map((message) => (
            <Pressable
              key={message.id}
              style={[
                styles.messageCard,
                !message.is_read && styles.messageCardUnread
              ]}
              onPress={() => {
                if (!message.is_read) markAsRead(message.id)
                router.push(`/messages/${message.id}`)
              }}
            >
              <View style={styles.messageHeader}>
                <View style={styles.messageIcon}>
                  {message.is_read ? (
                    <MailOpen size={20} color={ds.colors.neutral[400]} />
                  ) : (
                    <Mail size={20} color="#5EC3EA" />
                  )}
                </View>
                <View style={styles.messageInfo}>
                  <Text style={[
                    styles.senderName,
                    !message.is_read && styles.senderNameUnread
                  ]}>
                    {message.sender_name}
                  </Text>
                  <Text style={styles.senderEmail}>{message.sender_email}</Text>
                </View>
                <Text style={styles.messageTime}>{formatDate(message.created_at)}</Text>
              </View>
              <Text
                style={[
                  styles.messagePreview,
                  !message.is_read && styles.messagePreviewUnread
                ]}
                numberOfLines={2}
              >
                {message.message}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ds.colors.background.primary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: ds.spacing[6],
    paddingTop: ds.spacing[12],
  },
  title: {
    fontSize: ds.typography.fontSize['3xl'].size,
    fontWeight: ds.typography.fontWeight.bold,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.heading,
  },
  unreadBadge: {
    backgroundColor: '#5EC3EA',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  unreadText: {
    color: '#FFFFFF',
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.semibold,
  },
  loadingText: {
    textAlign: 'center',
    color: ds.colors.text.secondary,
    padding: ds.spacing[8],
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: ds.spacing[20],
  },
  emptyText: {
    fontSize: ds.typography.fontSize.lg.size,
    color: ds.colors.text.secondary,
    marginTop: ds.spacing[4],
  },
  messageList: {
    padding: ds.spacing[6],
    gap: ds.spacing[4],
  },
  messageCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: ds.borderRadius.lg,
    padding: ds.spacing[4],
    borderWidth: 1,
    borderColor: ds.colors.neutral[200],
  },
  messageCardUnread: {
    borderColor: '#5EC3EA',
    borderWidth: 2,
    backgroundColor: 'rgba(94, 195, 234, 0.02)',
  },
  messageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: ds.spacing[3],
    gap: ds.spacing[3],
  },
  messageIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(94, 195, 234, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageInfo: {
    flex: 1,
  },
  senderName: {
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.medium,
    color: ds.colors.text.primary,
  },
  senderNameUnread: {
    fontWeight: ds.typography.fontWeight.semibold,
  },
  senderEmail: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
  },
  messageTime: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.tertiary,
  },
  messagePreview: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.text.secondary,
    lineHeight: ds.typography.fontSize.base.lineHeight,
  },
  messagePreviewUnread: {
    color: ds.colors.text.primary,
  },
})
