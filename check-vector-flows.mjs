import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n📊 CHECKING v3_vector.flows TABLE\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Check if table exists and has data
const { data, error } = await supabase
  .from('v3_vector.flows')
  .select('*')
  .limit(10)

if (error) {
  console.error('❌ Error querying v3_vector.flows:', error.message)
  
  // Try alternative table names
  console.log('\n🔍 Trying alternative table names...\n')
  
  const alternatives = ['flows', 'vector_flows', 'bealigned_flows']
  for (const table of alternatives) {
    const { data: altData, error: altError } = await supabase
      .from(table)
      .select('*')
      .limit(1)
    
    if (!altError) {
      console.log(`✅ Found table: ${table}`)
    }
  }
  
  process.exit(1)
}

console.log(`✅ Found ${data?.length || 0} rows in v3_vector.flows\n`)

if (data && data.length > 0) {
  // Group by phase and kind
  const byPhase = {}
  data.forEach(row => {
    if (!byPhase[row.phase]) byPhase[row.phase] = {}
    if (!byPhase[row.phase][row.kind]) byPhase[row.phase][row.kind] = 0
    byPhase[row.phase][row.kind]++
  })
  
  console.log('📋 CONTENT BY PHASE:\n')
  Object.entries(byPhase).forEach(([phase, kinds]) => {
    console.log(`  ${phase}:`)
    Object.entries(kinds).forEach(([kind, count]) => {
      console.log(`    - ${kind}: ${count} snippets`)
    })
  })
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
  
  // Show sample content
  console.log('📝 SAMPLE CONTENT:\n')
  data.slice(0, 3).forEach(row => {
    console.log(`Phase: ${row.phase} | Kind: ${row.kind} | Steward: ${row.steward || 'unknown'}`)
    console.log(`Content: ${row.content?.substring(0, 100)}...`)
    console.log(`Tags: ${row.tags?.join(', ') || 'none'}`)
    console.log('')
  })
}

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
