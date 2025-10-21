import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n🔍 EXAMINING v3_vector SCHEMA\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Try different approaches to access the tables
const approaches = [
  { name: 'flows (direct)', from: 'flows' },
  { name: 'principles (direct)', from: 'principles' },
  { name: 'exemplars (direct)', from: 'exemplars' }
]

for (const approach of approaches) {
  const { data, error } = await supabase
    .from(approach.from)
    .select('*')
    .limit(5)

  console.log(`📊 ${approach.name}:`)
  if (error) {
    console.log('   Error:', error.message)
  } else {
    console.log('   Rows:', data?.length || 0)
    if (data && data.length > 0) {
      console.log('   Columns:', Object.keys(data[0]).join(', '))
      if (approach.from === 'flows') {
        console.log('\n   Sample flow rows:')
        data.forEach(f => {
          console.log('   -', {
            phase: f.phase,
            kind: f.kind,
            content: f.content?.substring(0, 60) + '...',
            steward: f.steward,
            status: f.status,
            tags: f.tags
          })
        })
      }
    }
  }
  console.log('')
}

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Count by phase and status
console.log('📊 FLOWS BY PHASE AND STATUS:\n')
const phases = ['issue', 'feelings', 'why', 'coparent', 'child', 'choose', 'message']

for (const phase of phases) {
  const { data, error } = await supabase
    .from('flows')
    .select('status')
    .eq('phase', phase)

  if (!error && data) {
    const approved = data.filter(d => d.status === 'approved').length
    const total = data.length
    console.log(`   ${phase}: ${approved} approved / ${total} total`)
  }
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
