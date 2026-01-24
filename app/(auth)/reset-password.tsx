import { useState, useEffect } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  useWindowDimensions,
} from 'react-native'
import { Link, useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'

export default function ResetPassword() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null)
  const [isValidSession, setIsValidSession] = useState(false)
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 768

  useEffect(() => {
    // Check if we have a valid session (user clicked email link)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setIsValidSession(true)
      } else {
        setMessage({
          type: 'error',
          text: 'Invalid or expired reset link. Please request a new password reset.'
        })
      }
    })
  }, [])

  async function updatePassword() {
    if (!password) {
      setMessage({ type: 'error', text: 'Please enter a new password' })
      return
    }

    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters' })
      return
    }

    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match' })
      return
    }

    setLoading(true)
    setMessage(null)

    const { error } = await supabase.auth.updateUser({
      password: password
    })

    if (error) {
      setMessage({ type: 'error', text: error.message })
      setLoading(false)
    } else {
      setMessage({
        type: 'success',
        text: 'Password updated successfully! Redirecting to login...'
      })
      // Sign out and redirect to login
      setTimeout(async () => {
        await supabase.auth.signOut()
        router.replace('/(auth)/login')
      }, 2000)
    }
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="login" />

      {/* Navigation Header */}
      <NavigationHeader />

      {/* Hero Section with Form */}
      <AnimatedWaveHero style={styles.hero}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={styles.formContainer}>
            <Text style={styles.title}>Set New Password</Text>
            <Text style={styles.subtitle}>
              Enter your new password below
            </Text>

            {message && (
              <View style={[styles.messageBox, message.type === 'success' ? styles.successBox : styles.errorBox]}>
                <Text style={[styles.messageText, message.type === 'success' ? styles.successText : styles.errorText]}>
                  {message.text}
                </Text>
              </View>
            )}

            {isValidSession && (
              <>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="New Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    editable={!loading}
                    placeholderTextColor={ds.colors.text.tertiary}
                  />
                </View>

                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Confirm New Password"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    secureTextEntry
                    editable={!loading}
                    placeholderTextColor={ds.colors.text.tertiary}
                  />
                </View>

                <Pressable
                  style={[styles.button, loading && styles.buttonDisabled]}
                  onPress={updatePassword}
                  disabled={loading}
                >
                  <Text style={styles.buttonText}>
                    {loading ? 'Updating...' : 'Update Password'}
                  </Text>
                </Pressable>
              </>
            )}

            {!isValidSession && message?.type === 'error' && (
              <View style={styles.linkContainer}>
                <Link href="/(auth)/forgot-password" asChild>
                  <Pressable style={styles.button}>
                    <Text style={styles.buttonText}>Request New Reset Link</Text>
                  </Pressable>
                </Link>
              </View>
            )}

            <View style={styles.linkContainer}>
              <Text style={styles.linkText}>Remember your password? </Text>
              <Link href="/(auth)/login" asChild>
                <Pressable>
                  <Text style={styles.link}>Sign In</Text>
                </Pressable>
              </Link>
            </View>
          </View>
        </KeyboardAvoidingView>
      </AnimatedWaveHero>

      {/* Footer */}
      <MarketingFooter hideCTA />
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
    minHeight: 600,
  },
  keyboardView: {
    width: '100%',
    maxWidth: 400,
  },
  formContainer: {
    width: '100%',
    paddingHorizontal: ds.spacing[6],
  },
  title: {
    fontSize: ds.typography.fontSize['4xl'].size,
    fontWeight: ds.typography.fontWeight.semibold,
    marginBottom: ds.spacing[2],
    color: ds.colors.text.inverse,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.heading,
  },
  subtitle: {
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.inverse,
    marginBottom: ds.spacing[8],
    textAlign: 'center',
    opacity: 0.9,
    fontFamily: ds.typography.fontFamily.base,
  },
  inputContainer: {
    marginBottom: ds.spacing[4],
  },
  input: {
    backgroundColor: ds.colors.background.primary,
    borderWidth: 1,
    borderColor: ds.colors.neutral[300],
    borderRadius: ds.borderRadius.md,
    padding: ds.spacing[3],
    fontSize: ds.typography.fontSize.base.size,
    color: ds.colors.text.primary,
    fontFamily: ds.typography.fontFamily.base,
  },
  button: {
    backgroundColor: ds.colors.background.primary,
    paddingVertical: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    alignItems: 'center',
    marginTop: ds.spacing[4],
    ...ds.shadows.base,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: ds.colors.primary.main,
    fontSize: ds.typography.fontSize.base.size,
    fontWeight: ds.typography.fontWeight.semibold,
    fontFamily: ds.typography.fontFamily.base,
  },
  linkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: ds.spacing[6],
  },
  linkText: {
    color: ds.colors.text.inverse,
    opacity: 0.8,
    fontFamily: ds.typography.fontFamily.base,
  },
  link: {
    color: ds.colors.text.inverse,
    fontWeight: ds.typography.fontWeight.semibold,
    textDecorationLine: 'underline',
    fontFamily: ds.typography.fontFamily.base,
  },
  messageBox: {
    padding: ds.spacing[3],
    borderRadius: ds.borderRadius.md,
    marginBottom: ds.spacing[4],
  },
  successBox: {
    backgroundColor: ds.colors.background.primary,
    borderWidth: 1,
    borderColor: ds.colors.success,
  },
  errorBox: {
    backgroundColor: ds.colors.background.primary,
    borderWidth: 1,
    borderColor: ds.colors.error,
  },
  messageText: {
    fontSize: ds.typography.fontSize.sm.size,
    textAlign: 'center',
    fontFamily: ds.typography.fontFamily.base,
  },
  successText: {
    color: ds.colors.success,
  },
  errorText: {
    color: ds.colors.error,
  },
})
