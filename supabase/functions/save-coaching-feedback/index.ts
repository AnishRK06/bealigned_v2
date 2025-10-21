import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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

    const stewardName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Admin'

    // Parse request body
    const body = await req.json()
    const {
      feedbackText,
      feedbackType,
      severity,
      messageContext,
      messageId  // Add message ID to track feedback history
    } = body

    console.log('📥 Coaching feedback received:', {
      feedbackType,
      severity,
      phase: messageContext.phase,
      steward: stewardName
    })

    // Generate a unique identifier for this feedback
    const feedbackId = crypto.randomUUID()
    const governanceHash = crypto.randomUUID() // Use UUID for uniqueness

    // Map phase number to phase name
    const phaseMap: Record<number, string> = {
      1: 'issue',
      2: 'feelings',
      3: 'why',
      4: 'perspective',
      5: 'options',
      6: 'choose',
      7: 'message'
    }
    const phaseName = typeof messageContext.phase === 'number'
      ? phaseMap[messageContext.phase] || `phase_${messageContext.phase}`
      : messageContext.phase

    // Format the feedback as an exemplar
    // The "why" field explains the coaching insight
    // The input/response snippets show the context
    const whyText = `${feedbackType.toUpperCase()} issue (${severity}): ${feedbackText}`

    const tags = [
      'coaching',
      feedbackType,
      severity,
      `phase${messageContext.phase}`,
      phaseName
    ]

    // Insert into v3_vector.exemplars
    const { data: exemplarData, error: exemplarError } = await supabaseClient
      .from('v3_vector.exemplars')
      .insert({
        phase: phaseName,
        why: whyText,
        input_snippet: messageContext.userInput.substring(0, 500), // Limit length
        response_snippet: messageContext.aiResponse.substring(0, 500),
        embedding: Array(1536).fill(0), // Placeholder zero vector
        tags,
        steward: stewardName,
        status: 'draft', // Start as draft for review
        risk_level: severity === 'critical' ? 'high' : severity === 'moderate' ? 'medium' : 'low',
        version_tag: new Date().toISOString().split('T')[0], // Date stamp
        governance_hash: governanceHash,
        source_ref: messageId ? `message_${messageId}` : null // Track which message this feedback is about
      })
      .select()
      .single()

    if (exemplarError) {
      console.error('❌ Error inserting exemplar:', exemplarError)
      throw exemplarError
    }

    console.log('✅ Coaching feedback saved as exemplar:', exemplarData.id)

    // Also log to admin_feedback table if it exists (optional)
    try {
      await supabaseClient.from('admin_feedback').insert({
        session_id: messageContext.sessionId,
        feedback_type: 'coaching',
        feedback_content: feedbackText,
        session_context: {
          phase: messageContext.phase,
          feedbackType,
          severity
        },
        priority_level: severity === 'critical' ? 'high' : severity === 'moderate' ? 'medium' : 'low',
        submitted_by: user.id
      })
    } catch (err) {
      // Ignore if admin_feedback table doesn't exist
      console.log('ℹ️ admin_feedback table not available, skipping')
    }

    return new Response(
      JSON.stringify({
        success: true,
        exemplarId: exemplarData.id,
        message: `Coaching feedback saved! It will be reviewed and used to improve future responses.`,
        details: {
          feedbackType,
          severity,
          phase: phaseName,
          steward: stewardName,
          status: 'draft'
        }
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('❌ Error in save-coaching-feedback:', error)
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
