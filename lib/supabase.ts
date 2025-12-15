import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { validateEnvironment } from './validateEnv'

// Validate environment variables before proceeding
validateEnvironment()

// Environment toggle: 'local', 'staging', or 'production'
const environment = process.env.EXPO_PUBLIC_ENVIRONMENT || 'production'

// Select configuration based on environment
let supabaseUrl: string
let supabasePublishableKey: string

if (environment === 'local') {
  supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_LOCAL_URL!
  supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_LOCAL_PUBLISHABLE_KEY!
} else if (environment === 'staging') {
  supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_STAGING_URL!
  supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_STAGING_PUBLISHABLE_KEY!
} else {
  supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_PROD_URL!
  supabasePublishableKey = process.env.EXPO_PUBLIC_SUPABASE_PROD_PUBLISHABLE_KEY!
}

// Log which environment we're using (helpful for debugging)
console.log(`🗄️  Supabase Environment: ${environment.toUpperCase()}`)
console.log(`🔗  Supabase URL: ${supabaseUrl}`)

export const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  }
})