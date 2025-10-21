import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_SERVICE_ROLE_KEY || process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n🔍 EXAMINING v3_vector.flows SCHEMA AND DATA\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Query schema structure via information_schema
console.log('📋 TABLE SCHEMA:\n')
const { data: schemaData, error: schemaError } = await supabase
  .rpc('exec_sql', {
    query: `
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'v3_vector' AND table_name = 'flows'
      ORDER BY ordinal_position
    `
  })

if (schemaError) {
  console.log('⚠️  Could not query schema via RPC, trying direct query...\n')

  // Try querying the table directly to see what columns exist
  const { data: sampleData, error: sampleError } = await supabase
    .from('flows')
    .select('*')
    .limit(1)

  if (!sampleError && sampleData && sampleData.length > 0) {
    console.log('✅ Table accessible via direct query')
    console.log('   Columns found:', Object.keys(sampleData[0]).join(', '))
    console.log('\n📊 Sample row:')
    console.log(JSON.stringify(sampleData[0], null, 2))
  } else {
    console.log('❌ Error accessing table:', sampleError?.message || 'No data')
  }
} else {
  console.log(schemaData)
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Count rows by phase
console.log('📊 DATA BY PHASE:\n')
const phases = ['issue', 'feelings', 'why', 'coparent', 'child', 'choose', 'message']

for (const phase of phases) {
  const { data, error } = await supabase
    .from('flows')
    .select('*', { count: 'exact' })
    .eq('phase', phase)

  if (!error) {
    console.log(`   ${phase}: ${data?.length || 0} rows`)
  } else {
    console.log(`   ${phase}: Error - ${error.message}`)
  }
}

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

// Check for 'kind' vs 'flow_node' field
console.log('🔍 FIELD NAME CHECK:\n')
const { data: testData, error: testError } = await supabase
  .from('flows')
  .select('*')
  .limit(3)

if (!testError && testData && testData.length > 0) {
  const firstRow = testData[0]
  console.log('   Has "kind" field:', 'kind' in firstRow ? '✅ YES' : '❌ NO')
  console.log('   Has "flow_node" field:', 'flow_node' in firstRow ? '✅ YES' : '❌ NO')
  console.log('\n   Available fields:', Object.keys(firstRow).join(', '))

  console.log('\n📄 Sample rows:\n')
  testData.forEach((row, idx) => {
    console.log(`   [${idx + 1}] phase: ${row.phase}`)
    console.log(`       kind: ${row.kind || 'N/A'}`)
    console.log(`       flow_node: ${row.flow_node || 'N/A'}`)
    console.log(`       content: ${row.content?.substring(0, 60)}...`)
    console.log(`       status: ${row.status}`)
    console.log('')
  })
} else {
  console.log('   ❌ Error:', testError?.message || 'No data')
}

console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
