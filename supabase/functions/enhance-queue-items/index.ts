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

    // Check if user is admin
    const { data: profile } = await supabaseClient
      .from('profiles')
      .select('user_type')
      .eq('id', user.id)
      .single()

    const isAdmin = profile?.user_type === 'admin' || profile?.user_type === 'super_admin'

    if (!isAdmin) {
      throw new Error('Unauthorized: Admin access required')
    }

    // Parse request body
    const { queueItemIds } = await req.json()

    if (!queueItemIds || !Array.isArray(queueItemIds) || queueItemIds.length === 0) {
      throw new Error('queueItemIds array is required')
    }

    console.log('🔧 Enhancing queue items:', { queueItemIds, adminId: user.id })

    const results = []

    // Process each queue item
    for (const queueItemId of queueItemIds) {
      try {
        // Fetch queue item
        const { data: queueItem, error: queueError } = await supabaseAdmin
          .from('aligned_insights_queue')
          .select('*')
          .eq('id', queueItemId)
          .single()

        if (queueError || !queueItem) {
          results.push({
            queueItemId,
            success: false,
            error: 'Queue item not found'
          })
          continue
        }

        // Fetch reflection messages
        const { data: messages, error: messagesError } = await supabaseAdmin
          .from('reflection_messages')
          .select('role, content')
          .eq('session_id', queueItem.session_id)
          .order('created_at', { ascending: true })

        if (messagesError || !messages || messages.length === 0) {
          results.push({
            queueItemId,
            success: false,
            error: 'No reflection messages found'
          })
          continue
        }

        // Build conversation text
        const conversationText = messages
          .map(m => `${m.role.toUpperCase()}: ${m.content}`)
          .join('\n\n')

        console.log(`📝 Processing queue item ${queueItemId} with ${messages.length} messages`)

        // Call OpenAI to extract Triad
        const triadPrompt = `Analyze this reflection conversation and extract the Three-Way Recap (The Triad):

CONVERSATION:
${conversationText}

Extract and return ONLY a JSON object with this EXACT structure:
{
  "userWhy": "User's perspective, motivations, or why this matters to them",
  "coParentWhy": "Co-parent's possible perspective or motivations (what the user identified)",
  "childNeed": "What the child needs or their perspective (from child's eyes)"
}

Rules:
- Use the user's own words when possible
- If any element wasn't discussed, use "Not captured"
- Be concise but meaningful (1-2 sentences each)
- Return ONLY valid JSON, no other text`

        const triadResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'user', content: triadPrompt }
            ],
            temperature: 0.3,
          })
        })

        if (!triadResponse.ok) {
          throw new Error(`OpenAI API error: ${triadResponse.statusText}`)
        }

        const triadData = await triadResponse.json()
        const triadText = triadData.choices[0].message.content.trim()

        // Parse JSON (remove markdown code blocks if present)
        const cleanTriadText = triadText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
        const threeWhyRecap = JSON.parse(cleanTriadText)

        console.log('✅ Extracted Triad:', threeWhyRecap)

        // Call OpenAI to generate Situation Overview
        const situationPrompt = `Analyze this reflection conversation and generate a concise situation overview.

CONVERSATION:
${conversationText}

Generate a 2-3 sentence summary that captures:
- The core situation or conflict
- The key challenge or tension
- What's at stake

Write in third person, neutral tone. Return ONLY the summary text, no JSON.`

        const situationResponse = await fetch('https://api.openai.com/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`
          },
          body: JSON.stringify({
            model: 'gpt-4o-mini',
            messages: [
              { role: 'user', content: situationPrompt }
            ],
            temperature: 0.3,
          })
        })

        if (!situationResponse.ok) {
          throw new Error(`OpenAI API error: ${situationResponse.statusText}`)
        }

        const situationData = await situationResponse.json()
        const situationOverview = situationData.choices[0].message.content.trim()

        console.log('✅ Generated Situation Overview:', situationOverview)

        // Update queue item payload
        const { error: updateError } = await supabaseAdmin
          .from('aligned_insights_queue')
          .update({
            payload: {
              ...queueItem.payload,
              threeWhyRecap,
              situationOverview
            },
            updated_at: new Date().toISOString()
          })
          .eq('id', queueItemId)

        if (updateError) {
          results.push({
            queueItemId,
            success: false,
            error: updateError.message
          })
          continue
        }

        results.push({
          queueItemId,
          success: true,
          updates: {
            threeWhyRecap,
            situationOverview
          }
        })

      } catch (error) {
        console.error(`❌ Error processing queue item ${queueItemId}:`, error)
        results.push({
          queueItemId,
          success: false,
          error: error.message || error.toString()
        })
      }
    }

    const successCount = results.filter(r => r.success).length
    console.log(`✅ Enhanced ${successCount} of ${results.length} queue items`)

    return new Response(
      JSON.stringify({
        success: true,
        enhanced: results
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )
  } catch (error) {
    console.error('❌ Enhance queue items error:', error)
    console.error('❌ Error stack:', error.stack)

    return new Response(
      JSON.stringify({
        error: error.message || 'An error occurred while enhancing queue items',
        details: error.toString()
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      }
    )
  }
})
