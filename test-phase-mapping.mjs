import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

const SEMANTIC_ID_TO_PHASE = {
  'phase_1_name_it': 'issue',
  'phase_2_feelings': 'feelings',
  'phase_3_why': 'why',
  'phase_4_coparent': 'coparent',
  'phase_4_perspective': 'coparent',
  'phase_5_child': 'child',
  'phase_5_options': 'child',
  'phase_6_options': 'choose',
  'phase_6_choose': 'choose',
  'phase_7_communicate': 'message',
  'phase_7_message': 'message'
}

console.log('\n🔍 TESTING PHASE MAPPING\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

const { data, error } = await supabase
  .from('phase_prompts')
  .select('semantic_id, phase_number, is_active')
  .order('phase_number')

if (error) {
  console.error('❌ Error:', error)
  process.exit(1)
}

console.log(`Found ${data.length} rows in phase_prompts\n`)

let matchedCount = 0
let unmatchedCount = 0

data.forEach(row => {
  const canonicalPhase = SEMANTIC_ID_TO_PHASE[row.semantic_id]
  const status = canonicalPhase ? '✅ MATCH' : '❌ NO MATCH'

  if (canonicalPhase) {
    matchedCount++
    console.log(`${status} Phase ${row.phase_number}: "${row.semantic_id}" → "${canonicalPhase}" (active: ${row.is_active})`)
  } else {
    unmatchedCount++
    console.log(`${status} Phase ${row.phase_number}: "${row.semantic_id}" → (no mapping) (active: ${row.is_active})`)
  }
})

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
console.log(`📊 SUMMARY:`)
console.log(`   Matched: ${matchedCount}`)
console.log(`   Unmatched: ${unmatchedCount}`)
console.log(`   Total: ${data.length}`)

if (unmatchedCount > 0) {
  console.log('\n⚠️  FIX NEEDED: Add missing semantic_ids to SEMANTIC_ID_TO_PHASE mapping')
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
