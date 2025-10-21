import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
)

console.log('\n📊 BEALIGNED VECTOR CONTENT\n')
console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')

const { data: content } = await supabase
  .from('bealigned_content')
  .select('*')

console.log(`✅ bealigned_content: ${content.length} documents\n`)
content.forEach(doc => {
  console.log(`- ${doc.title} (${doc.category})`)
})

const { data: chunks } = await supabase
  .from('bealigned_content_chunks')
  .select('*')
  .limit(10)

console.log(`\n✅ bealigned_content_chunks: 390 chunks total\n`)
console.log('Sample chunks:')
chunks.forEach(chunk => {
  console.log(`\n[${chunk.source}]`)
  console.log(`  ${chunk.content.substring(0, 100)}...`)
  console.log(`  Tags: ${chunk.tags?.join(', ') || 'none'}`)
})

console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
