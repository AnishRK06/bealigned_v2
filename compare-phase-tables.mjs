import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

// Load environment variables
dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n📊 COMPARING PHASE TABLES\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Query ARCHIVE_phase_prompts (renamed table)
console.log('🔍 Querying ARCHIVE_phase_prompts table...\n')
const { data: phasePromptsData, error: error1 } = await supabase
  .from('ARCHIVE_phase_prompts')
  .select('*')
  .order('phase_number')

if (error1) {
  console.error('❌ Error querying phase_prompts:', error1)
} else {
  console.log(`✅ Found ${phasePromptsData?.length || 0} rows in phase_prompts\n`)
  if (phasePromptsData && phasePromptsData.length > 0) {
    console.log('📋 PHASE_PROMPTS TABLE SCHEMA:')
    console.log('   Columns:', Object.keys(phasePromptsData[0]).join(', '))
    console.log('\n   Sample row (Phase 1):')
    const sample = phasePromptsData[0]
    for (const [key, value] of Object.entries(sample)) {
      if (typeof value === 'string' && value.length > 100) {
        console.log(`   - ${key}: [${value.length} chars] ${value.substring(0, 100)}...`)
      } else if (Array.isArray(value)) {
        console.log(`   - ${key}: [array] ${JSON.stringify(value)}`)
      } else {
        console.log(`   - ${key}: ${JSON.stringify(value)}`)
      }
    }
  }
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Query phase_prompts_enhanced
console.log('🔍 Querying phase_prompts_enhanced table...\n')
const { data: enhancedData, error: error2 } = await supabase
  .from('phase_prompts_enhanced')
  .select('*')

if (error2) {
  console.error('❌ Error querying phase_prompts_enhanced:', error2)
} else {
  console.log(`✅ Found ${enhancedData?.length || 0} rows in phase_prompts_enhanced\n`)
  if (enhancedData && enhancedData.length > 0) {
    console.log('📋 PHASE_PROMPTS_ENHANCED TABLE SCHEMA:')
    console.log('   Columns:', Object.keys(enhancedData[0]).join(', '))
    console.log('\n   Sample row (Phase 1):')
    const sample = enhancedData[0]
    for (const [key, value] of Object.entries(sample)) {
      if (typeof value === 'string' && value.length > 100) {
        console.log(`   - ${key}: [${value.length} chars] ${value.substring(0, 100)}...`)
      } else if (Array.isArray(value)) {
        console.log(`   - ${key}: [array] ${JSON.stringify(value)}`)
      } else if (typeof value === 'object' && value !== null) {
        console.log(`   - ${key}: ${JSON.stringify(value, null, 2)}`)
      } else {
        console.log(`   - ${key}: ${JSON.stringify(value)}`)
      }
    }
  }
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Query phases table
console.log('🔍 Querying phases table...\n')
const { data: phasesData, error: error3 } = await supabase
  .from('phases')
  .select('*')
  .order('phase_number')

if (error3) {
  console.error('❌ Error querying phases:', error3)
} else {
  console.log(`✅ Found ${phasesData?.length || 0} rows in phases\n`)
  if (phasesData && phasesData.length > 0) {
    console.log('📋 PHASES TABLE SCHEMA:')
    console.log('   Columns:', Object.keys(phasesData[0]).join(', '))
    console.log('\n   All rows:')
    phasesData.forEach(row => {
      console.log(`   Phase ${row.phase_number}: ${row.phase} - ${row.phase_label}`)
    })
  }
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Comparison summary
console.log('📊 COMPARISON SUMMARY:\n')
console.log(`ARCHIVE_phase_prompts:  ${phasePromptsData?.length || 0} rows`)
console.log(`phase_prompts_enhanced: ${enhancedData?.length || 0} rows`)
console.log(`phases:                 ${phasesData?.length || 0} rows`)

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
