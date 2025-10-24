const { createClient } = require('@supabase/supabase-js')

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co'
const supabaseServiceKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9vaHJkYWJlaHh6endkbXBtY2Z2Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc1NzI0ODk4MSwiZXhwIjoyMDcyODI0OTgxfQ.kBG2hSdxYKn53FmzA7u-fPKWILgWIR3hd5cclAzrOB4'

const supabase = createClient(supabaseUrl, supabaseServiceKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
})

async function createDemoUser() {
  try {
    console.log('Creating demo user...')

    // Create user with admin API (bypasses email confirmation)
    const { data, error } = await supabase.auth.admin.createUser({
      email: 'demo@socalmediation.org',
      password: 'BeAligned2025!',
      email_confirm: true, // Auto-confirm email
      user_metadata: {
        first_name: 'Demo',
        last_name: 'SoCal',
        registration_code: 'SOCAL-DEMO'
      }
    })

    if (error) {
      console.error('❌ Error creating user:', error)
      return
    }

    console.log('✅ User created:', data.user.id, data.user.email)

    // Apply alignment code
    const { data: codeData, error: codeError } = await supabase.rpc('use_alignment_code', {
      p_code: 'SOCAL-DEMO',
      p_user_id: data.user.id
    })

    if (codeError) {
      console.warn('⚠️ Warning: Could not apply alignment code:', codeError.message)
    } else {
      console.log('✅ Alignment code applied')
    }

    // Verify profile was created
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single()

    if (profileError) {
      console.error('❌ Error fetching profile:', profileError)
    } else {
      console.log('✅ Profile verified:', {
        id: profile.id,
        first_name: profile.first_name,
        last_name: profile.last_name,
        user_type: profile.user_type
      })
    }

    console.log('\n🎉 Demo account ready!')
    console.log('Email: demo@socalmediation.org')
    console.log('Password: BeAligned2025!')
    console.log('Alignment Code: SOCAL-DEMO')

  } catch (exception) {
    console.error('❌ Exception:', exception)
  }
}

createDemoUser()
