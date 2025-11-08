/**
 * OpenAI Assistant Integration (chat-openai-assistant)
 * Routes specific users to OpenAI Assistants API for testing
 *
 * Assistant ID: asst_ShiQriFUnTFE1J2M1Ki0KErZ
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const ASSISTANT_ID = 'asst_ShiQriFUnTFE1J2M1Ki0KErZ'

interface ChatRequest {
  sessionId: string
  userInput: string
  currentPhase: string
  flowState?: any
  chatVersion?: number
  userId?: string
}

interface ChatResponse {
  response: string
  currentPhase: string
  readiness?: number
  metadata?: any
}

interface AssistantJSONResponse {
  content: string
  currentPhase: string
  readiness: number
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

    // Verify user authentication
    const authHeader = req.headers.get('Authorization')!
    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token)

    if (userError || !user) {
      throw new Error('Unauthorized')
    }

    const { sessionId, userInput, currentPhase } = await req.json() as ChatRequest

    console.log(`📩 OpenAI Assistant request for session: ${sessionId}, phase: ${currentPhase}`)

    // Get or create thread for this session
    const { data: session, error: sessionError } = await supabaseClient
      .from('reflection_sessions')
      .select('step_data')
      .eq('id', sessionId)
      .single()

    if (sessionError) {
      throw new Error(`Session not found: ${sessionError.message}`)
    }

    let threadId = session.step_data?.openai_thread_id

    // Create thread if doesn't exist
    if (!threadId) {
      const createThreadResponse = await fetch('https://api.openai.com/v1/threads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
          'OpenAI-Beta': 'assistants=v2'
        }
      })

      if (!createThreadResponse.ok) {
        throw new Error(`Failed to create thread: ${await createThreadResponse.text()}`)
      }

      const thread = await createThreadResponse.json()
      threadId = thread.id

      // Store thread ID in session
      await supabaseClient
        .from('reflection_sessions')
        .update({
          step_data: { ...session.step_data, openai_thread_id: threadId }
        })
        .eq('id', sessionId)

      console.log(`✅ Created new OpenAI thread: ${threadId}`)
    }

    // Store user message
    await supabaseClient
      .from('reflection_messages')
      .insert({
        session_id: sessionId,
        role: 'user',
        content: userInput,
        metadata: { openai_thread_id: threadId, phase: currentPhase }
      })

    // Add message to thread
    const addMessageResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'OpenAI-Beta': 'assistants=v2'
      },
      body: JSON.stringify({
        role: 'user',
        content: userInput
      })
    })

    if (!addMessageResponse.ok) {
      throw new Error(`Failed to add message: ${await addMessageResponse.text()}`)
    }

    // Run assistant
    const runResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'OpenAI-Beta': 'assistants=v2'
      },
      body: JSON.stringify({
        assistant_id: ASSISTANT_ID
      })
    })

    if (!runResponse.ok) {
      throw new Error(`Failed to run assistant: ${await runResponse.text()}`)
    }

    const run = await runResponse.json()
    const runId = run.id

    // Poll for completion
    let runStatus = run.status
    let attempts = 0
    const maxAttempts = 30 // 30 seconds max

    while (runStatus === 'queued' || runStatus === 'in_progress') {
      if (attempts >= maxAttempts) {
        throw new Error('Assistant run timed out')
      }

      await new Promise(resolve => setTimeout(resolve, 1000)) // Wait 1 second

      const statusResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/runs/${runId}`, {
        headers: {
          'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
          'OpenAI-Beta': 'assistants=v2'
        }
      })

      if (!statusResponse.ok) {
        throw new Error(`Failed to check run status: ${await statusResponse.text()}`)
      }

      const statusData = await statusResponse.json()
      runStatus = statusData.status
      attempts++

      console.log(`⏳ Run status: ${runStatus} (attempt ${attempts})`)
    }

    if (runStatus !== 'completed') {
      throw new Error(`Assistant run failed with status: ${runStatus}`)
    }

    // Get assistant's response
    const messagesResponse = await fetch(`https://api.openai.com/v1/threads/${threadId}/messages`, {
      headers: {
        'Authorization': `Bearer ${Deno.env.get('OPENAI_API_KEY')}`,
        'OpenAI-Beta': 'assistants=v2'
      }
    })

    if (!messagesResponse.ok) {
      throw new Error(`Failed to get messages: ${await messagesResponse.text()}`)
    }

    const messagesData = await messagesResponse.json()
    const assistantMessages = messagesData.data.filter((msg: any) => msg.role === 'assistant')

    if (assistantMessages.length === 0) {
      throw new Error('No assistant response found')
    }

    // Get the latest assistant message
    const latestMessage = assistantMessages[0]
    const rawResponse = latestMessage.content[0].text.value

    console.log(`✅ Got assistant response (${rawResponse.length} chars)`)

    // Try to parse as JSON first, fall back to plain text
    let parsedResponse: AssistantJSONResponse | null = null
    let isJSONMode = false
    let finalContent = rawResponse
    let finalPhase = currentPhase
    let finalReadiness = 0.5

    try {
      parsedResponse = JSON.parse(rawResponse) as AssistantJSONResponse
      if (parsedResponse.content && parsedResponse.currentPhase !== undefined) {
        isJSONMode = true
        finalContent = parsedResponse.content
        finalPhase = parsedResponse.currentPhase
        finalReadiness = parsedResponse.readiness || 0.5
        console.log(`✅ Parsed JSON response: phase=${finalPhase}, readiness=${finalReadiness}`)
      }
    } catch (e) {
      // Not JSON or invalid format - use plain text mode
      console.log(`ℹ️ Plain text response mode (not JSON)`)
    }

    // Store assistant message
    await supabaseClient
      .from('reflection_messages')
      .insert({
        session_id: sessionId,
        role: 'assistant',
        content: finalContent,
        metadata: {
          source: 'openai_assistant',
          openai_thread_id: threadId,
          openai_message_id: latestMessage.id,
          assistant_id: ASSISTANT_ID,
          phase: finalPhase,
          json_mode: isJSONMode,
          raw_response: isJSONMode ? rawResponse : undefined
        }
      })

    // Return response in expected format (matching chat-v2 format)
    const response: ChatResponse = {
      response: finalContent,
      currentPhase: finalPhase,
      readiness: finalReadiness,
      metadata: {
        source: 'openai_assistant',
        assistant_id: ASSISTANT_ID,
        thread_id: threadId,
        phase: finalPhase,
        json_mode: isJSONMode
      }
    }

    return new Response(
      JSON.stringify(response),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      }
    )

  } catch (error) {
    console.error('❌ OpenAI Assistant error:', error)
    return new Response(
      JSON.stringify({
        error: error.message,
        details: error.stack
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})
