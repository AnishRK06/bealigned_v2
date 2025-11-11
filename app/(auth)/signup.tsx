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
  Image,
} from 'react-native'
import { Link, useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'
import ds from '../../styles/design-system'
import AnimatedWaveHero from '../../components/AnimatedWaveHero'
import NavigationHeader from '../../components/NavigationHeader'
import SEOHead from '../../components/SEOHead'
import MarketingFooter from '../../components/MarketingFooter'

export default function SignUp() {
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [registrationCode, setRegistrationCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string, showPasswordReset?: boolean } | null>(null)
  const [requireAlignmentCode, setRequireAlignmentCode] = useState(true)
  const [codeValidationState, setCodeValidationState] = useState<'idle' | 'validating' | 'valid' | 'invalid'>('idle')
  const [codeValidationMessage, setCodeValidationMessage] = useState('')
  const router = useRouter()
  const { width } = useWindowDimensions()
  const isDesktop = width >= 768

  // Load system settings to check if alignment code is required
  useEffect(() => {
    const loadSystemSettings = async () => {
      try {
        const { data, error } = await supabase
          .from('system_settings')
          .select('setting_value')
          .eq('setting_key', 'require_alignment_code')
          .single()

        if (!error && data && data.setting_value) {
          setRequireAlignmentCode(data.setting_value.enabled ?? true)
        }
      } catch (error) {
        console.error('Error loading system settings:', error)
        // Default to requiring code on error
        setRequireAlignmentCode(true)
      }
    }
    loadSystemSettings()
  }, [])

  // Real-time alignment code validation with debouncing
  useEffect(() => {
    // Only validate if code is entered
    if (!registrationCode || registrationCode.length === 0) {
      setCodeValidationState('idle')
      setCodeValidationMessage('')
      return
    }

    // Debounce validation to avoid excessive API calls
    const timeoutId = setTimeout(async () => {
      setCodeValidationState('validating')

      try {
        const { data: codeData, error: codeError } = await supabase.rpc('validate_alignment_code', {
          p_code: registrationCode  // Case-sensitive validation
        })

        if (codeError) {
          setCodeValidationState('invalid')
          setCodeValidationMessage('Invalid Alignment Pass')
          return
        }

        if (codeData && codeData.length > 0 && codeData[0].success) {
          setCodeValidationState('valid')
          setCodeValidationMessage('✓ Valid code')
        } else {
          setCodeValidationState('invalid')
          setCodeValidationMessage('Invalid Alignment Pass')
        }
      } catch (error) {
        setCodeValidationState('invalid')
        setCodeValidationMessage('Invalid Alignment Pass')
      }
    }, 500) // Wait 500ms after user stops typing

    return () => clearTimeout(timeoutId)
  }, [registrationCode])

  async function signUpWithEmail() {
    setLoading(true)

    // Validate passwords match
    if (password !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match' })
      setLoading(false)
      return
    }

    // Basic password validation
    if (password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters long' })
      setLoading(false)
      return
    }

    let data, error
    let alignmentCodeResult = null

    // Check if alignment code is required
    if (requireAlignmentCode && !registrationCode) {
      setMessage({ type: 'error', text: 'Alignment code is required for signup' })
      setLoading(false)
      return
    }

    // Quick check of real-time validation state before proceeding
    if (registrationCode && codeValidationState === 'invalid') {
      setMessage({ type: 'error', text: codeValidationMessage })
      setLoading(false)
      return
    }

    // Validate alignment code if provided or required
    let requiresApproval = false
    if (registrationCode) {
      try {
        // First check if code requires approval
        const { data: codeDetails, error: codeCheckError } = await supabase
          .from('alignment_codes')
          .select('requires_approval')
          .eq('code', registrationCode)
          .eq('is_active', true)
          .single()

        if (!codeCheckError && codeDetails) {
          requiresApproval = codeDetails.requires_approval || false
        }

        const { data: codeData, error: codeError } = await supabase.rpc('validate_alignment_code', {
          p_code: registrationCode
        })

        if (codeError) {
          console.error('Alignment code validation error:', codeError)
          setMessage({ type: 'error', text: 'Error validating alignment code' })
          setLoading(false)
          return
        }

        // Check first result for validation
        if (codeData && codeData.length > 0) {
          alignmentCodeResult = codeData[0]
          if (!alignmentCodeResult.success) {
            setMessage({ type: 'error', text: alignmentCodeResult.message })
            setLoading(false)
            return
          }
        } else {
          setMessage({ type: 'error', text: 'Invalid alignment code' })
          setLoading(false)
          return
        }
      } catch (codeException) {
        console.error('Alignment code validation exception:', codeException)
        setMessage({ type: 'error', text: 'Error validating alignment code' })
        setLoading(false)
        return
      }
    }

    try {
      const response = await supabase.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            first_name: firstName,
            last_name: lastName,
            registration_code: registrationCode,
          },
          emailRedirectTo: `${window.location.origin}/(auth)/email-verified`,
        }
      })
      data = response.data
      error = response.error

      // Apply alignment code after successful user creation
      if (!error && data?.user && registrationCode && alignmentCodeResult) {
        try {
          const { error: applyCodeError } = await supabase.rpc('use_alignment_code', {
            p_code: registrationCode,
            p_user_id: data.user.id
          })

          if (applyCodeError) {
            console.error('Error applying alignment code:', applyCodeError)
            // If code application fails due to it already being used, still allow signup to proceed
            if (applyCodeError.code === '409' || applyCodeError.message?.includes('already used')) {
              console.warn('Alignment code already used, but user account created successfully')
            }
          }

          // Set approval status if code requires approval
          if (requiresApproval) {
            await supabase
              .from('profiles')
              .update({ approval_status: 'pending' })
              .eq('id', data.user.id)
          }
        } catch (applyError) {
          console.warn('Failed to apply alignment code after signup:', applyError)
        }
      }
    } catch (exception) {
      error = { message: `Signup failed: ${exception.message}` }
    }

    if (error) {
      // Check if this is a duplicate email error
      const errorMessage = error.message?.toLowerCase() || ''
      if (
        errorMessage.includes('already registered') ||
        errorMessage.includes('user already exists') ||
        errorMessage.includes('already been registered') ||
        errorMessage.includes('duplicate') ||
        errorMessage.includes('email already') ||
        error.status === 409 ||
        error.code === '23505' // PostgreSQL unique violation
      ) {
        setMessage({
          type: 'error',
          text: 'An account with this email already exists. Please sign in instead, or use the "Forgot Password" link if you need to reset your password.',
          showPasswordReset: true
        })
      } else {
        setMessage({ type: 'error', text: error.message })
      }
    } else if (data?.user) {
      // Check if the code requires approval
      if (requiresApproval) {
        setMessage({
          type: 'success',
          text: 'Account created! Your account is pending admin approval. You\'ll be notified when approved.'
        })
        setTimeout(() => {
          router.replace('/pending-approval')
        }, 2000)
      } else {
        // Check if email confirmation is required
        if (data.user.email_confirmed_at) {
          // Email already confirmed, redirect to welcome
          setMessage({ type: 'success', text: 'Account created successfully!' })
          setTimeout(() => {
            router.replace('/(auth)/welcome')
          }, 1500)
        } else {
          // Email confirmation required - redirect to confirmation page
          setMessage({ type: 'success', text: 'Account created successfully!' })
          setTimeout(() => {
            router.replace(`/(auth)/confirm-email?email=${encodeURIComponent(email)}`)
          }, 1000)
        }
      }
    }
    setLoading(false)
  }

  async function resetPassword() {
    if (!email) {
      setMessage({ type: 'error', text: 'Please enter your email address first' })
      return
    }

    setLoading(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/(auth)/reset-password`,
    })

    if (error) {
      setMessage({ type: 'error', text: error.message })
    } else {
      setMessage({
        type: 'success',
        text: 'Password reset email sent! Check your inbox for instructions.'
      })
    }
    setLoading(false)
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <SEOHead page="signup" />

      {/* Navigation Header */}
      <NavigationHeader />

      {/* Hero Section with Form */}
      <AnimatedWaveHero style={styles.hero}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          <View style={[styles.formContainer, !isDesktop && styles.formContainerMobile]}>
            <Text style={styles.title}>Get Started</Text>
            <Text style={styles.subtitle}>Create your BeAligned account to begin your reflection journey</Text>

            {message && (
              <View style={[styles.messageBox, message.type === 'success' ? styles.successBox : styles.errorBox]}>
                <Text style={[styles.messageText, message.type === 'success' ? styles.successText : styles.errorText]}>
                  {message.text}
                </Text>
                {message.showPasswordReset && (
                  <Pressable
                    style={styles.resetPasswordButton}
                    onPress={resetPassword}
                    disabled={loading}
                  >
                    <Text style={styles.resetPasswordButtonText}>
                      Reset Password
                    </Text>
                  </Pressable>
                )}
              </View>
            )}

            <View style={styles.nameContainer}>
              <View style={[styles.inputContainer, styles.halfInput]}>
                <TextInput
                  style={styles.input}
                  placeholder="First Name"
                  value={firstName}
                  onChangeText={setFirstName}
                  editable={!loading}
                  placeholderTextColor={ds.colors.text.tertiary}
                />
              </View>
              <View style={[styles.inputContainer, styles.halfInput]}>
                <TextInput
                  style={styles.input}
                  placeholder="Last Name"
                  value={lastName}
                  onChangeText={setLastName}
                  editable={!loading}
                  placeholderTextColor={ds.colors.text.tertiary}
                />
              </View>
            </View>

            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Email"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!loading}
                placeholderTextColor={ds.colors.text.tertiary}
              />
            </View>

            <View style={styles.inputContainer}>
              <TextInput
                style={styles.input}
                placeholder="Password"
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
                placeholder="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                editable={!loading}
                placeholderTextColor={ds.colors.text.tertiary}
              />
            </View>

            <View style={styles.inputContainer}>
              <TextInput
                style={[
                  styles.input,
                  codeValidationState === 'valid' && styles.inputValid,
                  codeValidationState === 'invalid' && styles.inputInvalid
                ]}
                placeholder={requireAlignmentCode ? "Alignment Pass (required)" : "Alignment Pass (optional)"}
                value={registrationCode}
                onChangeText={setRegistrationCode}
                autoCapitalize="characters"
                editable={!loading}
                placeholderTextColor={ds.colors.text.tertiary}
              />
              {codeValidationState === 'validating' && (
                <Text style={styles.validationText}>Checking code...</Text>
              )}
              {codeValidationState === 'valid' && (
                <Text style={styles.validationTextSuccess}>{codeValidationMessage}</Text>
              )}
              {codeValidationState === 'invalid' && (
                <Text style={styles.validationTextError}>{codeValidationMessage}</Text>
              )}
            </View>

            <Pressable
              style={[styles.button, loading && styles.buttonDisabled]}
              onPress={signUpWithEmail}
              disabled={loading}
            >
              <Text style={styles.buttonText}>
                {loading ? 'Creating Account...' : 'Create Account'}
              </Text>
            </Pressable>

            <Text style={styles.disclaimer}>
              By signing up, you agree to our{' '}
              <Link href="/(marketing)/terms" asChild>
                <Text style={styles.linkInline}>Terms of Service</Text>
              </Link>{' '}
              and{' '}
              <Link href="/(marketing)/privacy" asChild>
                <Text style={styles.linkInline}>Privacy Policy</Text>
              </Link>
            </Text>

            <View style={styles.linkContainer}>
              <Text style={styles.linkText}>Already have an account? </Text>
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
    maxWidth: 500,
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
  nameContainer: {
    flexDirection: 'row',
    gap: ds.spacing[3],
  },
  inputContainer: {
    marginBottom: ds.spacing[4],
  },
  halfInput: {
    flex: 1,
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
  disclaimer: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.inverse,
    textAlign: 'center',
    marginTop: ds.spacing[4],
    opacity: 0.8,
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
  linkInline: {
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
  resetPasswordButton: {
    backgroundColor: ds.colors.primary.main,
    paddingVertical: ds.spacing[2],
    paddingHorizontal: ds.spacing[4],
    borderRadius: ds.borderRadius.sm,
    marginTop: ds.spacing[3],
    alignSelf: 'center',
  },
  resetPasswordButtonText: {
    color: ds.colors.text.inverse,
    fontSize: ds.typography.fontSize.sm.size,
    fontWeight: ds.typography.fontWeight.medium,
    fontFamily: ds.typography.fontFamily.base,
  },
  footer: {
    backgroundColor: ds.colors.neutral[800],
    paddingVertical: ds.spacing[10],
    paddingHorizontal: ds.spacing[10],
    alignItems: 'center',
  },
  footerLogoImage: {
    width: 120,
    height: 32,
    marginBottom: 24,
    tintColor: '#FFFFFF',
  },
  footerLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  footerLink: {
    fontSize: ds.typography.fontSize.sm.size,
    color: ds.colors.neutral[300],
    fontFamily: ds.typography.fontFamily.base,
  },
  footerDivider: {
    color: '#666666',
    marginHorizontal: 12,
    fontFamily: ds.typography.fontFamily.base,
  },
  footerDisclaimer: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.neutral[400],
    textAlign: 'center',
    lineHeight: ds.typography.fontSize.xs.lineHeight + 2,
    fontFamily: ds.typography.fontFamily.base,
  },
  formContainerMobile: {
    paddingHorizontal: ds.spacing[8],
  },
  inputValid: {
    borderColor: ds.colors.success,
    borderWidth: 2,
  },
  inputInvalid: {
    borderColor: ds.colors.error,
    borderWidth: 2,
  },
  validationText: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.text.secondary,
    marginTop: ds.spacing[1],
    fontFamily: ds.typography.fontFamily.base,
  },
  validationTextSuccess: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.success,
    marginTop: ds.spacing[1],
    fontFamily: ds.typography.fontFamily.base,
  },
  validationTextError: {
    fontSize: ds.typography.fontSize.xs.size,
    color: ds.colors.error,
    marginTop: ds.spacing[1],
    fontFamily: ds.typography.fontFamily.base,
  },
})