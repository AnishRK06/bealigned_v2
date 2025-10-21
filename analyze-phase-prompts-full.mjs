import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n📊 ANALYZING phase_prompts FOR CHAT-V3 MIGRATION\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

const { data, error } = await supabase
  .from('phase_prompts')
  .select('*')
  .order('phase_number')

if (error) {
  console.error('❌ Error:', error)
  process.exit(1)
}

console.log(`✅ Found ${data.length} phases\n`)

// What chat-v3 needs from phases table:
const chatV3Needs = {
  phase: 'TEXT (canonical phase name)',
  phase_number: 'INTEGER',
  next_phase: 'TEXT (computed from phase_number + 1)',
  min_readiness_to_advance: 'NUMERIC',
  max_reprompts: 'INTEGER',
  allow_deepthink: 'BOOLEAN',
  substate_order: 'TEXT[]',
  enabled: 'BOOLEAN',
  phase_label: 'TEXT (optional)',
  phase_emoji: 'TEXT (optional)'
}

console.log('🎯 WHAT CHAT-V3 NEEDS:\n')
Object.entries(chatV3Needs).forEach(([key, type]) => {
  console.log(`  ${key}: ${type}`)
})

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

console.log('📋 WHAT phase_prompts HAS:\n')
if (data.length > 0) {
  const sample = data[0]
  Object.keys(sample).forEach(key => {
    const value = sample[key]
    const type = Array.isArray(value) ? 'ARRAY' : typeof value
    console.log(`  ${key}: ${type}`)
  })
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

console.log('🔍 DETAILED DATA FOR EACH PHASE:\n')

data.forEach(phase => {
  console.log(`Phase ${phase.phase_number}: ${phase.semantic_id}`)
  console.log(`  phase_name: ${phase.phase_name}`)
  console.log(`  phase_header: ${phase.phase_header}`)
  console.log(`  transition_rules:`, phase.transition_rules)
  console.log(`  is_active: ${phase.is_active}`)
  console.log('')
})

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

console.log('🎯 MAPPING STRATEGY:\n')
console.log(`
chat-v3 needs          →  phase_prompts has
─────────────────────────────────────────────────
phase                  →  semantic_id (extract suffix: phase_1_name_it → issue)
phase_number           →  phase_number ✅
next_phase             →  transition_rules.next_if_* (parse JSON)
min_readiness_to_advance → MISSING (use default 0.7)
max_reprompts          →  MISSING (use default 2)
allow_deepthink        →  MISSING (use default false, except phase 7)
substate_order         →  MISSING (hardcode for phase 7)
enabled                →  is_active ✅
phase_label            →  phase_header ✅
phase_emoji            →  Extract from phase_header (emoji at start)
`)

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
