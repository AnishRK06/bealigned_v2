import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n🔍 CHECKING phase_prompts TABLE\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Try querying phase_prompts directly (without ordering first)
const { data, error } = await supabase
  .from('phase_prompts')
  .select('*')

if (error) {
  console.error('❌ Error querying phase_prompts:', error)
  console.log('\n📋 Attempting to list all tables...\n')

  // Try to see what tables exist
  const { data: tables, error: tablesError } = await supabase
    .from('information_schema.tables')
    .select('table_name')
    .eq('table_schema', 'public')

  if (tablesError) {
    console.error('❌ Could not list tables:', tablesError)
  } else {
    console.log('Available tables:', tables?.map(t => t.table_name).join(', '))
  }
} else {
  console.log(`✅ Found ${data?.length || 0} rows in phase_prompts\n`)

  if (data && data.length > 0) {
    console.log('📋 PHASE_PROMPTS TABLE STRUCTURE:\n')
    console.log('Columns:', Object.keys(data[0]).join(', '))
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

    // Show all phases
    data.forEach(row => {
      console.log(`Phase ${row.order}: ${row.semantic_id}`)
      console.log(`  Title: ${row.title}`)
      console.log(`  Welcome: ${row.welcome_prompt?.substring(0, 80)}...`)
      console.log(`  Has AI Guidance: ${row.ai_guidance ? 'YES (' + row.ai_guidance.length + ' chars)' : 'NO'}`)
      console.log('')
    })
  }
}

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
