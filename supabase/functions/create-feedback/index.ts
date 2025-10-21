/**
 * Create Feedback Edge Function
 *
 * POST /create-feedback
 * Creates a proposed admin feedback item for "what you should have said" coaching
 *
 * Body:
 * {
 *   session_id: string,
 *   turn_id: number,
 *   phase?: string,
 *   why?: string,
 *   model_reply: string,
 *   admin_reply: string,
 *   tags?: string[],
 *   steward?: string,
 *   note?: string
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

/**
 * Compute SHA256 hash for governance tracking
 */
async function sha256(text: string): Promise<string> {
  const msgBuffer = new TextEncoder().encode(text)
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
  return hashHex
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

    // Validate required fields
    if (!body.session_id || !body.turn_id || !body.model_reply || !body.admin_reply) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: session_id, turn_id, model_reply, admin_reply' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      )
    }

    // Compute governance hash
    const governance_hash = await sha256(body.admin_reply)

    console.log('📝 Creating feedback:', {
      session_id: body.session_id,
      turn_id: body.turn_id,
      phase: body.phase,
      steward: body.steward || 'admin'
    })

    // Insert feedback
    const { data, error } = await supabaseClient
      .from('admin_feedback')
      .insert({
        session_id: body.session_id,
        turn_id: body.turn_id,
        phase: body.phase ?? null,
        why: body.why ?? null,
        model_reply: body.model_reply,
        admin_reply: body.admin_reply,
        tags: body.tags ?? [],
        steward: body.steward ?? 'admin',
        note: body.note ?? null,
        status: 'proposed',
        governance_hash
      })
      .select('*')
      .single()

    if (error) {
      console.error('❌ Failed to create feedback:', error)
      return new Response(
        JSON.stringify({ error: error.message }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 500,
        }
      )
    }

    console.log('✅ Feedback created:', data.id)

    return new Response(
      JSON.stringify({
        success: true,
        feedback: data
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('❌ Error in create-feedback:', error)

    return new Response(
      JSON.stringify({
        error: 'Failed to create feedback',
        details: error.message
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})
