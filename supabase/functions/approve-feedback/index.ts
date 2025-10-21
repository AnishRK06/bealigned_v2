/**
 * Approve Feedback Edge Function
 *
 * POST /approve-feedback
 * Approves admin feedback and promotes it to v3_vector.exemplars
 *
 * Body:
 * {
 *   feedback_id: string
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/**
 * Generate embedding using OpenAI
 */
async function embedText(text: string): Promise<number[]> {
  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'text-embedding-3-small',
      input: text,
      dimensions: 1536
    })
  })

  if (!response.ok) {
    throw new Error(`OpenAI embedding failed: ${response.status}`)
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
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Parse request body
    const body = await req.json()

    if (!body.feedback_id) {
      return new Response(
        JSON.stringify({ error: 'Missing required field: feedback_id' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      )
    }

    const feedbackId = body.feedback_id

    console.log('✅ Approving feedback:', feedbackId)

    // Step 1: Mark as approved
    const { data: feedback, error: updateError } = await supabaseClient
      .from('admin_feedback')
      .update({
        status: 'approved',
        approved_at: new Date().toISOString()
      })
      .eq('id', feedbackId)
      .select('*')
      .single()

    if (updateError || !feedback) {
      console.error('❌ Failed to approve feedback:', updateError)
      return new Response(
        JSON.stringify({ error: updateError?.message || 'Feedback not found' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      )
    }

    console.log('📝 Feedback approved, generating embedding...')

    // Step 2: Generate embedding for admin_reply
    let embedding: number[]
    try {
      embedding = await embedText(feedback.admin_reply)
      console.log('✅ Embedding generated:', embedding.length, 'dimensions')
    } catch (embedError) {
      console.error('❌ Failed to generate embedding:', embedError)
      return new Response(
        JSON.stringify({ error: 'Failed to generate embedding', details: embedError.message }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      )
    }

    // Step 3: Promote to exemplar via SQL function
    console.log('🚀 Promoting to exemplar...')
    const { data: exemplarId, error: promoteError } = await supabaseClient
      .rpc('promote_feedback_to_exemplar', {
        p_id: feedbackId,
        p_embedding: embedding
      })

    if (promoteError) {
      console.error('❌ Failed to promote to exemplar:', promoteError)
      return new Response(
        JSON.stringify({ error: 'Failed to promote to exemplar', details: promoteError.message }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      )
    }

    console.log('✅ Promoted to exemplar:', exemplarId)

    // Step 4: Link the original turn trace for explainability
    if (feedback.turn_id) {
      console.log('🔗 Linking trace to correction...')
      const { error: traceError } = await supabaseClient
        .from('conversation_traces')
        .update({ correction_id: feedbackId })
        .eq('id', feedback.turn_id)

      if (traceError) {
        console.warn('⚠️ Failed to link trace (non-fatal):', traceError)
        // Non-fatal, continue
      } else {
        console.log('✅ Trace linked')
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        feedback_id: feedbackId,
        exemplar_id: exemplarId,
        message: 'Feedback approved and promoted to v3 exemplars'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('❌ Error in approve-feedback:', error)

    return new Response(
      JSON.stringify({
        error: 'Failed to approve feedback',
        details: error.message
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})
