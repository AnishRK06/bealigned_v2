import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n📊 CHECKING FOR VECTOR/FLOW TABLES\n')

const possibleTables = [
  'flows',
  'flow_snippets',
  'bealigned_content',
  'bealigned_content_chunks',
  'vector_flows',
  'reflection_content'
]

for (const table of possibleTables) {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .limit(1)
  
  if (!error) {
    console.log(`✅ Found table: ${table}`)
    const { count } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true })
    console.log(`   Rows: ${count}`)
  }
}

console.log('\n')
