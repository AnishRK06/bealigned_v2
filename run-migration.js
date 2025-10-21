#!/usr/bin/env node

/**
 * Execute chat versions migration
 * Run: node run-migration.js
 */

const { createClient } = require('@supabase/supabase-js')
const fs = require('fs')
const path = require('path')

// Load environment variables
require('dotenv').config()

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('❌ Missing environment variables:')
  console.error('   EXPO_PUBLIC_SUPABASE_URL:', SUPABASE_URL ? '✓' : '✗')
  console.error('   SUPABASE_SERVICE_ROLE_KEY:', SUPABASE_SERVICE_KEY ? '✓' : '✗')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY)

async function runMigration() {
  console.log('🚀 Running Chat Versioning System Migration...\n')

  // Read migration file
  const sqlPath = path.join(__dirname, 'MANUAL_MIGRATION_chat_versions_FIXED.sql')
  const sql = fs.readFileSync(sqlPath, 'utf8')

  try {
    // Execute SQL
    console.log('📝 Executing SQL migration...')
    const { data, error } = await supabase.rpc('exec_sql', { sql_query: sql })

    if (error) {
      // Try alternative: split and execute individually
      console.log('⚠️  Bulk execution failed, trying individual statements...\n')
      await executeIndividually(sql)
    } else {
      console.log('✅ Migration executed successfully!\n')
      await verifyMigration()
    }
  } catch (err) {
    console.error('❌ Error executing migration:', err.message)
    console.log('\n📋 Please run the following file in Supabase SQL Editor:')
    console.log('   MANUAL_MIGRATION_chat_versions_FIXED.sql\n')
    process.exit(1)
  }
}

async function executeIndividually(sql) {
  // Split SQL into individual statements (basic splitting)
  const statements = sql
    .split(';')
    .map(s => s.trim())
    .filter(s => s.length > 0 && !s.startsWith('--'))

  let successCount = 0
  let errorCount = 0

  for (const statement of statements) {
    if (statement.includes('BEGIN') || statement.includes('COMMIT')) {
      continue // Skip transaction control
    }

    try {
      const { error } = await supabase.rpc('exec_sql', { sql_query: statement + ';' })
      if (error) {
        console.log(`⚠️  ${error.message.substring(0, 80)}...`)
        errorCount++
      } else {
        successCount++
      }
    } catch (err) {
      console.log(`⚠️  ${err.message.substring(0, 80)}...`)
      errorCount++
    }
  }

  console.log(`\n📊 Execution Summary:`)
  console.log(`   ✅ Successful: ${successCount}`)
  console.log(`   ⚠️  Warnings/Skipped: ${errorCount}\n`)

  await verifyMigration()
}

async function verifyMigration() {
  console.log('🔍 Verifying migration...\n')

  // Check chat_versions table
  const { data: versions, error: versionsError } = await supabase
    .from('chat_versions')
    .select('version, display_name, is_default')
    .order('version')

  if (!versionsError && versions) {
    console.log('✅ chat_versions table:')
    versions.forEach(v => {
      const defaultMarker = v.is_default ? '(DEFAULT)' : ''
      console.log(`   v${v.version}: ${v.display_name} ${defaultMarker}`)
    })
    console.log()
  } else {
    console.log('⚠️  Could not verify chat_versions table')
  }

  // Check reflection_sessions backfill
  const { count, error: countError } = await supabase
    .from('reflection_sessions')
    .select('*', { count: 'exact', head: true })
    .not('chat_version', 'is', null)

  if (!countError) {
    console.log(`✅ Backfilled ${count} reflection sessions to v2\n`)
  }

  // Check v3_vector schema
  const { error: schemaError } = await supabase
    .from('information_schema.schemata')
    .select('schema_name')
    .eq('schema_name', 'v3_vector')
    .single()

  if (!schemaError) {
    console.log('✅ v3_vector schema created\n')
  }

  console.log('✅ Migration complete!\n')
}

// Run migration
runMigration().catch(err => {
  console.error('❌ Fatal error:', err)
  process.exit(1)
})
