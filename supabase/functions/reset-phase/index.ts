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
    const { sessionId, targetPhase } = await req.json()

    if (!sessionId || !targetPhase) {
      throw new Error('sessionId and targetPhase are required')
    }

    if (targetPhase < 1 || targetPhase > 7) {
      throw new Error('targetPhase must be between 1 and 7')
    }

    console.log('🔄 Phase reset requested:', { sessionId, targetPhase, userId: user.id })

    // Verify user owns this session or is admin
    const { data: session, error: sessionError } = await supabaseClient
      .from('reflection_sessions')
      .select('owner_id, current_step')
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      throw new Error('Session not found')
    }

    // Check if user is admin
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('user_type')
      .eq('id', user.id)
      .single()

    const isAdmin = profile?.user_type === 'admin' || profile?.user_type === 'super_admin'

    if (session.owner_id !== user.id && !isAdmin) {
      throw new Error('Unauthorized: You do not own this session')
    }

    if (targetPhase > session.current_step) {
      throw new Error('Cannot reset to a future phase')
    }

    // Use admin client for deletions
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Delete all messages from phases after targetPhase
    // Messages have a metadata field with phase information
    // Note: Only phase header messages have metadata.phase set
    // Other messages inherit the phase from the most recent phase header
    const { data: messagesToDelete } = await supabaseAdmin
      .from('reflection_messages')
      .select('id, metadata, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    let messagesDeleted = 0
    let lastKeptTimestamp: string | null = null

    if (messagesToDelete && messagesToDelete.length > 0) {
      console.log(`📊 Found ${messagesToDelete.length} total messages`)

      // Track current phase as we iterate through messages
      // Phase headers have metadata.phase or metadata.newPhase set
      // Other messages inherit from last header
      let currentPhase = 1

      // Find the last message timestamp to keep
      // We keep the target phase header but delete all messages after it
      for (let i = 0; i < messagesToDelete.length; i++) {
        const message = messagesToDelete[i]

        // Check if this message is a phase header
        const phaseNumber = message.metadata?.phase || message.metadata?.newPhase

        // If we've reached the target phase header, keep it and delete everything after
        if (phaseNumber && phaseNumber === targetPhase) {
          // Keep the phase header itself (this message)
          lastKeptTimestamp = message.created_at
          console.log(`✓ Last kept message: Phase ${targetPhase} header at ${lastKeptTimestamp}`)
          break
        }

        // Update current phase for non-header messages
        if (phaseNumber) {
          currentPhase = phaseNumber
        }

        // If this is the last message and we haven't reached targetPhase, keep it
        if (i === messagesToDelete.length - 1) {
          lastKeptTimestamp = message.created_at
          console.log(`✓ Last kept message at ${lastKeptTimestamp} (phase ${currentPhase})`)
        }
      }

      // Delete all messages created after lastKeptTimestamp
      if (lastKeptTimestamp) {
        const { error: deleteError, count } = await supabaseAdmin
          .from('reflection_messages')
          .delete({ count: 'exact' })
          .eq('session_id', sessionId)
          .gt('created_at', lastKeptTimestamp)

        if (deleteError) {
          console.error('Delete error:', deleteError)
          throw deleteError
        }

        messagesDeleted = count || 0
        console.log(`🗑️ Deleted ${messagesDeleted} messages after ${lastKeptTimestamp}`)
      } else {
        // No messages to keep - delete all messages
        console.warn('⚠️ No messages found for target phase or earlier, deleting all messages')
        const { error: deleteError, count } = await supabaseAdmin
          .from('reflection_messages')
          .delete({ count: 'exact' })
          .eq('session_id', sessionId)

        if (deleteError) {
          console.error('Delete error:', deleteError)
          throw deleteError
        }

        messagesDeleted = count || 0
        console.log(`🗑️ Deleted all ${messagesDeleted} messages`)
      }
    }

    // Rebuild conversationHistory from remaining messages
    // This preserves context after reset so AI knows what happened in previous phases
    const { data: remainingMessages } = await supabaseAdmin
      .from('reflection_messages')
      .select('role, content, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true })

    const conversationHistory = remainingMessages && remainingMessages.length > 0
      ? remainingMessages.map(msg => ({
          role: msg.role,
          content: msg.content
        }))
      : []

    console.log(`🔄 Rebuilt conversationHistory with ${conversationHistory.length} messages`)

    // Update session to target phase and remove completed status
    // Preserve conversationHistory from remaining messages so AI has context
    // Add phase_reset flag to signal this is a reset (not natural progression)
    const { error: updateError } = await supabaseAdmin
      .from('reflection_sessions')
      .update({
        current_step: targetPhase,
        status: 'in_progress',
        completed_at: null,
        flow_state: {
          readiness: 0.0,
          context: {
            phase_reset: true,
            reset_target_phase: targetPhase,
            reset_timestamp: new Date().toISOString()
          },
          lastPrompt: "",
          lastResponse: "",
          conversationHistory: conversationHistory
        },
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId)

    if (updateError) {
      throw updateError
    }

    console.log('✅ Phase reset complete:', {
      sessionId,
      targetPhase,
      messagesDeleted
    })

    return new Response(
      JSON.stringify({
        success: true,
        sessionId,
        targetPhase,
        messagesDeleted,
        message: `Reset to Phase ${targetPhase} successful. Deleted ${messagesDeleted} messages.`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('❌ Phase reset error:', error)
    console.error('❌ Error stack:', error.stack)
    console.error('❌ Error details:', JSON.stringify(error, null, 2))

    return new Response(
      JSON.stringify({
        error: error.message || 'An error occurred during phase reset',
        details: error.toString(),
        stack: error.stack
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
