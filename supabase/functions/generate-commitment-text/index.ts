/**
 * Generate Commitment Text
 *
 * Creates AI-generated commitment statements from user's Why, values, and cues.
 * Used in the "Ground Your Why" feature to create natural, personalized commitments.
 *
 * Request Body:
 * {
 *   whyText: string          // User's core purpose/motivation
 *   values: string[]         // Array of values (e.g., ["patience", "love"])
 *   cueDescription?: string  // Optional trigger/reminder
 * }
 *
 * Response:
 * {
 *   commitmentText: string   // AI-generated commitment statement
 *   metadata: object         // Generation metadata
 * }
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CommitmentRequest {
  whyText: string
  values: string[]
  cueDescription?: string
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Verify user authentication
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      throw new Error('Missing authorization header')
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token)

    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    // Parse request body
    const { whyText, values, cueDescription } = await req.json() as CommitmentRequest

    // Validate required fields
    if (!whyText || !values || values.length === 0) {
      throw new Error('Missing required fields: whyText and values are required')
    }

    console.log('🎯 Generating commitment for user:', user.id)
    console.log('📝 Input:', { whyText, values, cueDescription })

    // Build commitment generation prompt
    const valuesText = values.join(', ')
    const cueContext = cueDescription
      ? `\n- A trigger/cue they identified: "${cueDescription}"`
      : ''

    const commitmentPrompt = `You are helping a co-parent create a personal commitment statement based on their reflection.

Given:
- Their "Why" (core purpose): "${whyText}"
- Their values: ${valuesText}${cueContext}

Create a concise, powerful commitment statement that:
1. Captures their "why" in natural, conversational language
2. Weaves in their values organically (not as a list)
3. Is written in first-person ("I will...", "When I...", "I commit to...")
4. Flows naturally as 1-2 sentences
5. Maintains the BeAligned tone: warm, empowering, child-centered, grounding
6. Avoids corporate/clinical language - use authentic human voice

${cueDescription ? `Optionally incorporate the cue/trigger if it flows naturally: "${cueDescription}"` : ''}

Examples of good commitment statements:
- "When I notice tension rising, I will pause and remember that I want to model patience and love - so my child sees what healthy communication looks like."
- "I commit to leading with compassion, even when it's hard, because I want my child to feel safe and valued in both homes."

Return ONLY the commitment statement text, nothing else. No explanations, no meta-commentary.`

    // Call OpenAI API
    const openaiResponse = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini', // Fast and cost-effective for this task
        messages: [
          {
            role: 'system',
            content: 'You are BeAligned AI, helping co-parents create meaningful commitment statements that ground their actions in their deeper purpose. Write in a warm, authentic voice - not corporate or clinical.'
          },
          {
            role: 'user',
            content: commitmentPrompt
          }
        ],
        temperature: 0.7, // Balanced creativity
        max_tokens: 150 // Allow for 1-2 sentence commitment
      })
    })

    if (!openaiResponse.ok) {
      const errorData = await openaiResponse.text()
      console.error('❌ OpenAI API error:', openaiResponse.status, errorData)
      throw new Error(`OpenAI API error: ${openaiResponse.status}`)
    }

    const data = await openaiResponse.json()
    const commitmentText = data.choices[0]?.message?.content?.trim() || ''

    if (!commitmentText) {
      throw new Error('No commitment text generated')
    }

    console.log('✅ Generated commitment:', commitmentText)

    // Return successful response
    return new Response(
      JSON.stringify({
        commitmentText,
        metadata: {
          generatedFrom: { whyText, values, cueDescription },
          generatedAt: new Date().toISOString(),
          model: 'gpt-4o-mini'
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    )

  } catch (error) {
    console.error('❌ Commitment generation error:', error)

    // Return error response with fallback
    return new Response(
      JSON.stringify({
        error: error.message,
        commitmentText: null // Client will use fallback logic
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: error.message === 'Unauthorized' ? 401 : 500
      }
    )
  }
})
