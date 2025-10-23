import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Create Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    // Get user from JWT
    const {
      data: { user },
      error: userError,
    } = await supabaseClient.auth.getUser()

    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    // Parse request body
    const { sessionId, trigger, context, threeWhyRecap, recentMessages } = await req.json()

    if (!sessionId) {
      throw new Error('sessionId is required')
    }

    console.log('🧠 Deep Think request:', { sessionId, trigger, userId: user.id })

    // Verify user owns this session
    const { data: session, error: sessionError } = await supabaseClient
      .from('reflection_sessions')
      .select('owner_id, current_step')
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      throw new Error('Session not found')
    }

    if (session.owner_id !== user.id) {
      throw new Error('Unauthorized: You do not own this session')
    }

    // Calculate due date (48 hours from now)
    const dueDate = new Date()
    dueDate.setHours(dueDate.getHours() + 48)

    // Create queue entry
    const { data: queueItem, error: queueError } = await supabaseClient
      .from('aligned_insights_queue')
      .insert({
        session_id: sessionId,
        due_at: dueDate.toISOString(),
        status: 'pending',
        payload: {
          trigger: trigger || 'user-requested',
          context: context || '',
          threeWhyRecap: threeWhyRecap || null,
          recentMessages: recentMessages || [],
        }
      })
      .select()
      .single()

    if (queueError) {
      console.error('Queue error:', queueError)
      throw queueError
    }

    console.log('✅ Deep Think queue entry created:', queueItem.id)

    // Update session to pause at current phase
    const { error: updateError } = await supabaseClient
      .from('reflection_sessions')
      .update({
        status: 'deep_think_pending',
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId)

    if (updateError) {
      console.error('Session update error:', updateError)
      // Don't throw - queue item is created, this is just metadata
    }

    return new Response(
      JSON.stringify({
        success: true,
        queueItemId: queueItem.id,
        dueAt: dueDate.toISOString(),
        message: 'Deep Think request created successfully'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('❌ Deep Think request error:', error)
    console.error('❌ Error stack:', error.stack)

    return new Response(
      JSON.stringify({
        error: error.message || 'An error occurred while requesting Deep Think',
        details: error.toString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
