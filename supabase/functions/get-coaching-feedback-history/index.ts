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
      .select('user_type')
      .eq('id', user.id)
      .single()

    if (!profile || !['admin', 'super_admin'].includes(profile.user_type)) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Parse request body
    const { messageId } = await req.json()

    if (!messageId) {
      return new Response(
        JSON.stringify({ error: 'messageId is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log('📖 Fetching coaching feedback history for message:', messageId)

    // Fetch all feedback for this message
    const { data: feedbackHistory, error: fetchError } = await supabaseClient
      .from('v3_vector.exemplars')
      .select('id, why, steward, status, risk_level, created_at, tags, input_snippet, response_snippet')
      .eq('source_ref', `message_${messageId}`)
      .order('created_at', { ascending: false })

    if (fetchError) {
      console.error('❌ Error fetching feedback history:', fetchError)
      throw fetchError
    }

    // Parse the 'why' field to extract feedback details
    // Format: "TYPE issue (severity): feedback text"
    const parsedHistory = (feedbackHistory || []).map((item) => {
      const whyMatch = item.why?.match(/^(\w+) issue \((\w+)\): (.+)$/)

      return {
        id: item.id,
        feedbackType: whyMatch?.[1]?.toLowerCase() || 'unknown',
        severity: whyMatch?.[2]?.toLowerCase() || 'unknown',
        feedbackText: whyMatch?.[3] || item.why || '',
        steward: item.steward,
        status: item.status,
        riskLevel: item.risk_level,
        createdAt: item.created_at,
        tags: item.tags,
        inputSnippet: item.input_snippet,
        responseSnippet: item.response_snippet
      }
    })

    console.log(`✅ Found ${parsedHistory.length} feedback entries for message ${messageId}`)

    return new Response(
      JSON.stringify({
        success: true,
        count: parsedHistory.length,
        history: parsedHistory
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    )

  } catch (error) {
    console.error('❌ Error in get-coaching-feedback-history:', error)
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
