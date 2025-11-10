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
    // Create Supabase client with service role for admin operations
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Also create client with user auth for permission checks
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

    // Check if user is admin and get bypass flag
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('user_type, bypass_deepthink_hold')
      .eq('id', user.id)
      .single()

    const isAdmin = profile?.user_type === 'admin' || profile?.user_type === 'super_admin'

    if (!isAdmin) {
      throw new Error('Unauthorized: Admin access required')
    }

    const canBypassHold = profile?.bypass_deepthink_hold === true

    // Parse request body
    const { queueItemId, sessionId, alignedInsight, overrideHold = false } = await req.json()

    if (!queueItemId || !sessionId || !alignedInsight) {
      throw new Error('queueItemId, sessionId, and alignedInsight are required')
    }

    console.log('💡 Delivering Aligned Insight:', {
      queueItemId,
      sessionId,
      adminId: user.id,
      overrideHold,
      canBypassHold
    })

    // Verify queue item exists and is pending/in_review
    const { data: queueItem, error: queueError } = await supabaseAdmin
      .from('aligned_insights_queue')
      .select('*')
      .eq('id', queueItemId)
      .single()

    if (queueError || !queueItem) {
      throw new Error('Queue item not found')
    }

    if (queueItem.status === 'delivered') {
      throw new Error('This Aligned Insight has already been delivered')
    }

    if (queueItem.status === 'cancelled') {
      throw new Error('This request was cancelled')
    }

    // Determine if we should deliver now or schedule for later
    const now = new Date()
    const requestedAt = new Date(queueItem.requested_at)
    const hoursSinceRequest = (now.getTime() - requestedAt.getTime()) / (1000 * 60 * 60)
    const scheduledDeliveryAt = new Date(requestedAt.getTime() + (48 * 60 * 60 * 1000))

    const shouldDeliverNow = hoursSinceRequest >= 48 || overrideHold || canBypassHold

    console.log('📅 Delivery timing:', {
      hoursSinceRequest: hoursSinceRequest.toFixed(2),
      scheduledDeliveryAt: scheduledDeliveryAt.toISOString(),
      shouldDeliverNow
    })

    // Get session owner (needed for both delivery paths)
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('reflection_sessions')
      .select('owner_id')
      .eq('id', sessionId)
      .single()

    if (sessionError || !session) {
      throw new Error('Session not found')
    }

    if (shouldDeliverNow) {
      // PATH 1: DELIVER IMMEDIATELY
      console.log('✅ Delivering immediately')

      // Add the Aligned Insight as an assistant message in the session
      const { error: messageError } = await supabaseAdmin
        .from('reflection_messages')
        .insert({
          session_id: sessionId,
          owner_id: session.owner_id,
          role: 'assistant',
          content: alignedInsight,
          metadata: {
            isAlignedInsight: true,
            queueItemId: queueItemId,
            deliveredBy: user.id,
            deliveredAt: new Date().toISOString(),
          }
        })

      if (messageError) {
        console.error('Message insert error:', messageError)
        throw messageError
      }

      // Create notification for user
      const { error: notificationError } = await supabaseAdmin
        .from('notifications')
        .insert({
          user_id: session.owner_id,
          notification_type: 'deep_think_delivered',
          title: '🌿 Your Deep Think Insight is Ready',
          message: 'Your reflection has been carefully reviewed by our team. An Aligned Insight is now available in your conversation.',
          action_url: `/chat?sessionId=${sessionId}`,
          reference_type: 'reflection_session',
          reference_id: sessionId,
          metadata: {
            queueItemId: queueItemId,
            deliveredBy: user.id,
          },
          is_read: false,
        })

      if (notificationError) {
        console.error('Notification insert error:', notificationError)
        // Don't throw - message is delivered, notification is nice-to-have
      }

      // Update queue item status to delivered
      const { error: updateQueueError } = await supabaseAdmin
        .from('aligned_insights_queue')
        .update({
          status: 'delivered',
          updated_at: new Date().toISOString(),
          payload: {
            ...queueItem.payload,
            deliveredInsight: alignedInsight,
            deliveredBy: user.id,
            deliveredAt: new Date().toISOString(),
          }
        })
        .eq('id', queueItemId)

      if (updateQueueError) {
        console.error('Queue update error:', updateQueueError)
        // Don't throw - message is delivered, this is just metadata
      }

      // Update session status back to in_progress
      const { error: sessionUpdateError } = await supabaseAdmin
        .from('reflection_sessions')
        .update({
          status: 'in_progress',
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId)

      if (sessionUpdateError) {
        console.error('Session update error:', sessionUpdateError)
        // Don't throw - message is delivered, this is just metadata
      }

      console.log('✅ Aligned Insight delivered successfully')

      return new Response(
        JSON.stringify({
          success: true,
          delivered: true,
          message: 'Aligned Insight delivered successfully',
          queueItemId: queueItemId,
          sessionId: sessionId
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    } else {
      // PATH 2: SCHEDULE FOR LATER
      console.log('📅 Scheduling for delivery at', scheduledDeliveryAt.toISOString())

      // Store the insight in queue payload for later delivery
      const { error: updateQueueError } = await supabaseAdmin
        .from('aligned_insights_queue')
        .update({
          status: 'ready_for_delivery',
          updated_at: new Date().toISOString(),
          payload: {
            ...queueItem.payload,
            pendingInsight: alignedInsight,
            scheduledDeliveryAt: scheduledDeliveryAt.toISOString(),
            submittedBy: user.id,
            submittedAt: new Date().toISOString(),
          }
        })
        .eq('id', queueItemId)

      if (updateQueueError) {
        console.error('Queue update error:', updateQueueError)
        throw updateQueueError
      }

      console.log('✅ Aligned Insight scheduled successfully')

      return new Response(
        JSON.stringify({
          success: true,
          delivered: false,
          scheduled: true,
          message: 'Aligned Insight saved and scheduled for delivery',
          scheduledFor: scheduledDeliveryAt.toISOString(),
          queueItemId: queueItemId,
          sessionId: sessionId
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 200,
        }
      )
    }
  } catch (error) {
    console.error('❌ Deliver Aligned Insight error:', error)
    console.error('❌ Error stack:', error.stack)

    return new Response(
      JSON.stringify({
        error: error.message || 'An error occurred while delivering the Aligned Insight',
        details: error.toString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
