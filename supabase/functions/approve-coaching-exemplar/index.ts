import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/**
 * Generate embedding for text using OpenAI text-embedding-ada-002
 */
async function generateEmbedding(text: string): Promise<number[]> {
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      input: text,
      model: 'text-embedding-ada-002',
    }),
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`OpenAI embedding API failed: ${error}`)
  }

  const data = await response.json()
  return data.data[0].embedding
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: { headers: { Authorization: req.headers.get('Authorization')! } },
      }
    )

    // Get authenticated user
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Verify user is admin
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('user_type, first_name, last_name')
      .eq('id', user.id)
      .single()

    if (!profile || !['admin', 'super_admin'].includes(profile.user_type)) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const reviewer = `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Admin'

    // Parse request body
    const { id } = await req.json()
    if (!id) {
      return new Response(
        JSON.stringify({ error: 'Missing exemplar id' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`📋 Approving exemplar ${id} by ${reviewer}`)

    // Fetch the exemplar
    const { data: exemplar, error: fetchError } = await supabaseClient
      .from('v3_vector.exemplars')
      .select('id, status, why, response_snippet, input_snippet')
      .eq('id', id)
      .single()

    if (fetchError || !exemplar) {
      console.error('❌ Exemplar not found:', fetchError)
      return new Response(
        JSON.stringify({ error: 'Exemplar not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    if (exemplar.status !== 'draft') {
      return new Response(
        JSON.stringify({ error: 'Only draft exemplars can be approved' }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Build text for embedding - prioritize why field, include snippets
    const embedText = [
      exemplar.why || '',
      exemplar.response_snippet || '',
      exemplar.input_snippet || ''
    ].filter(Boolean).join('\n\n')

    console.log(`🔄 Generating embedding for exemplar ${id}...`)
    const embedding = await generateEmbedding(embedText)
    console.log(`✅ Embedding generated (${embedding.length} dimensions)`)

    // Update exemplar with embedding and approval metadata
    const { error: updateError } = await supabaseClient
      .from('v3_vector.exemplars')
      .update({
        embedding,
        status: 'approved',
        reviewed_by: reviewer,
        reviewed_at: new Date().toISOString()
      })
      .eq('id', id)

    if (updateError) {
      console.error('❌ Failed to approve exemplar:', updateError)
      return new Response(
        JSON.stringify({ error: 'Failed to update exemplar' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`✅ Exemplar ${id} approved by ${reviewer}`)

    return new Response(
      JSON.stringify({
        success: true,
        id,
        reviewer,
        message: 'Coaching feedback approved and embedded successfully'
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('❌ Error in approve-coaching-exemplar:', error)
    return new Response(
      JSON.stringify({
        error: error.message || 'Internal server error',
        details: error.toString()
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )
  }
})
