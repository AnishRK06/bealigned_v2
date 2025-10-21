import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n📊 COMPLETE phase_prompts TABLE ANALYSIS\n')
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

data.forEach(phase => {
  console.log(`\n${'='.repeat(60)}`)
  console.log(`PHASE ${phase.phase_number}: ${phase.semantic_id}`)
  console.log(`${'='.repeat(60)}`)
  console.log(`Phase Name: ${phase.phase_name}`)
  console.log(`Phase Header: ${phase.phase_header}`)
  console.log(`Active: ${phase.is_active}`)
  console.log(`\nWelcome Prompt:`)
  console.log(`  "${phase.welcome_prompt}"`)
  console.log(`\nPrimary Prompt:`)
  console.log(`  "${phase.primary_prompt}"`)
  console.log(`\nFollow-up Prompts:`)
  phase.followup_prompts?.forEach((prompt, i) => {
    console.log(`  ${i + 1}. "${prompt}"`)
  })
  console.log(`\nResponse Guidance:`)
  console.log(`  "${phase.response_guidance}"`)
  console.log(`\nExpected Intent:`)
  console.log(`  "${phase.expected_intent}"`)
  console.log(`\nReflection Goal:`)
  console.log(`  "${phase.reflection_goal}"`)
  console.log(`\nValidation Keywords:`)
  console.log(`  [${phase.validation_keywords?.join(', ')}]`)
  console.log(`\nTransition Rules:`)
  console.log(`  ${JSON.stringify(phase.transition_rules, null, 2)}`)
})

console.log(`\n${'='.repeat(60)}\n`)
