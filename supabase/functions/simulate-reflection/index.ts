/**
 * BeAligned Reflection Simulator
 *
 * Admin-only edge function that runs automated reflection scenarios through the full 7-phase flow.
 * Creates real sessions under a specified user account with TEST: prefix for easy identification.
 *
 * Features:
 * - Runs Phase 1 → Phase 7 automatically with scripted user inputs
 * - Creates real reflection_sessions and messages in database
 * - Stores conversation_traces for analysis
 * - Routes to correct chat version (v2 or v3)
 * - Supports multiple predefined scenarios
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-admin-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// Scenario step definition
interface Step {
  user: string  // User input text
  expectedPhase?: string  // Optional: expected phase for validation
}

// Scenario definition
interface Scenario {
  key: string
  title: string  // Short name for TEST prefix
  version?: number  // Chat version (2 or 3), defaults to 3
  steps: Step[]  // Phase 1 → Phase 7 user inputs
}

// Predefined scenarios for testing
const SCENARIOS: Scenario[] = [
  {
    key: "custody_driving",
    title: "Custody & Driving",
    version: 3,
    steps: [
      { user: "My ex refuses to drive the kids and says she's too tired.", expectedPhase: "issue" },
      { user: "I feel disrespected and like I'm carrying everything.", expectedPhase: "feelings" },
      { user: "Why this matters: I want my kids safe and to feel supported by both of us.", expectedPhase: "why" },
      { user: "In her shoes: she might be overwhelmed and protecting her time.", expectedPhase: "shoes" },
      { user: "Child's view: he feels unseen and less safe on her nights.", expectedPhase: "options" },
      { user: "Option 2", expectedPhase: "choose" },  // Choose outward path
      { user: "Context: rides after 9pm feel unsafe; Small request: coordinate pickups weekly.", expectedPhase: "message" }
    ],
  },
  {
    key: "adhd_support",
    title: "ADHD Support",
    version: 3,
    steps: [
      { user: "My co-parent refuses ADHD testing while our son struggles." },
      { user: "Feeling: I'm angry but beneath it I'm worried about his future." },
      { user: "Why: I want him to feel capable and supported; I need steadiness as a parent." },
      { user: "Their why: maybe avoiding labels, wanting certainty first." },
      { user: "Child's view: he thinks he's 'bad' at school; needs safety and encouragement." },
      { user: "Option 2" },
      { user: "Context: homework meltdowns; Small request: agree to school eval date." }
    ],
  },
  {
    key: "schedule_conflict",
    title: "Schedule Conflict",
    version: 3,
    steps: [
      { user: "My co-parent changed the pickup time without asking me first." },
      { user: "I feel frustrated and like my time doesn't matter." },
      { user: "It matters because I need to coordinate work and feel respected as a parent." },
      { user: "Maybe they're dealing with something urgent at work too." },
      { user: "Our daughter just wants to know when she'll be picked up." },
      { user: "Option 1" },  // Inward path
      { user: "Grounding phrase: I can stay flexible while holding my boundaries." }
    ],
  },
]

/**
 * Generate TEST-prefixed session title
 */
function generateTestTitle(scenarioTitle: string): string {
  return `TEST: ${scenarioTitle}`
}

/**
 * Get chat function name by version
 */
function getChatFunctionName(version: number): string {
  const fnMap: Record<number, string> = {
    1: "chat",
    2: "chat-v2",
    3: "chat-v3"
  }
  return fnMap[version] || "chat-v3"
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Admin-only protection
    const adminKey = req.headers.get("x-admin-key")
    if (adminKey !== Deno.env.get("ADMIN_EDGE_KEY")) {
      return new Response(JSON.stringify({ error: "Unauthorized - admin key required" }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      })
    }

    const body = await req.json()
    const {
      scenarioKey,
      email = "ksmotomann@gmail.com",
      version
    } = body

    console.log(`🧪 Simulator started: scenario=${scenarioKey}, email=${email}`)

    // Create Supabase client with service role
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    )

    // 1) Resolve scenario
    const scenario = SCENARIOS.find(s => s.key === scenarioKey)
    if (!scenario) {
      throw new Error(`Unknown scenario: ${scenarioKey}. Available: ${SCENARIOS.map(s => s.key).join(', ')}`)
    }

    const targetVersion = version ?? scenario.version ?? 3
    console.log(`📋 Running scenario: ${scenario.title} (v${targetVersion})`)

    // 2) Look up user by email
    const { data: userRow, error: userErr } = await supabase
      .from("profiles")
      .select("id, email, first_name, last_name")
      .eq("email", email)
      .single()

    if (userErr || !userRow) {
      throw new Error(`User not found for email: ${email}`)
    }

    const userId = userRow.id
    console.log(`👤 User found: ${userRow.first_name} ${userRow.last_name} (${userId})`)

    // 3) Create reflection session
    const sessionTitle = generateTestTitle(scenario.title)
    const { data: session, error: sessErr } = await supabase
      .from("reflection_sessions")
      .insert({
        user_id: userId,
        title: sessionTitle,
        chat_version: targetVersion,
        current_phase: "issue",  // Start at Phase 1
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .select("*")
      .single()

    if (sessErr) {
      throw new Error(`Failed to create session: ${sessErr.message}`)
    }

    console.log(`📝 Session created: ${session.id} - "${sessionTitle}"`)

    // 4) Route to correct chat function
    const fnName = getChatFunctionName(targetVersion)
    const chatUrl = `${Deno.env.get("SUPABASE_URL")!}/functions/v1/${fnName}`

    // 5) Run through scenario steps
    const results: any[] = []
    let conversationHistory: any[] = []

    for (const [i, step] of scenario.steps.entries()) {
      console.log(`\n🔄 Step ${i + 1}/${scenario.steps.length}: "${step.user.substring(0, 50)}..."`)

      // Build flow state with conversation history
      const flowState = {
        conversationHistory,
        phase: session.current_phase,
        repromptCount: 0
      }

      // Call chat function
      const chatReq = {
        userInput: step.user,
        currentPhase: session.current_phase,
        flowState,
        sessionId: session.id,
        chatVersion: targetVersion
      }

      const chatResp = await fetch(chatUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}`,
        },
        body: JSON.stringify(chatReq),
      })

      if (!chatResp.ok) {
        const errorText = await chatResp.text()
        throw new Error(`Chat function error (step ${i + 1}): ${chatResp.status} - ${errorText}`)
      }

      const payload = await chatResp.json()

      // Update conversation history
      conversationHistory.push(
        { role: "user", content: step.user, phase: payload.current_phase },
        { role: "assistant", content: payload.content, phase: payload.current_phase }
      )

      // Update session current_phase
      session.current_phase = payload.current_phase || session.current_phase

      const stepResult = {
        step: i + 1,
        user: step.user,
        assistant: payload.content || "",
        phase: payload.current_phase,
        phase_changed: payload.phase_changed || false,
        readiness: payload.readiness,
        metadata: {
          phase_advanced: payload.phase_advanced,
          phase_label: payload.phase_label,
          phase_emoji: payload.phase_emoji
        }
      }

      results.push(stepResult)

      console.log(`  ✅ Response received (${payload.content?.length || 0} chars)`)
      console.log(`  📊 Phase: ${payload.current_phase} | Readiness: ${payload.readiness?.toFixed(2) || 'N/A'}`)

      if (step.expectedPhase && payload.current_phase !== step.expectedPhase) {
        console.warn(`  ⚠️  Phase mismatch! Expected: ${step.expectedPhase}, Got: ${payload.current_phase}`)
      }

      // Small delay between steps to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 500))
    }

    // 6) Mark session as complete
    await supabase
      .from("reflection_sessions")
      .update({
        current_phase: session.current_phase,
        is_complete: true,
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      })
      .eq("id", session.id)

    console.log(`\n✅ Simulation complete! Session ${session.id} marked as complete.`)

    // 7) Return summary
    return new Response(JSON.stringify({
      ok: true,
      session_id: session.id,
      title: sessionTitle,
      version: targetVersion,
      user_email: email,
      steps_completed: results.length,
      final_phase: session.current_phase,
      results,
      conversation_history: conversationHistory,
      summary: {
        scenario: scenario.key,
        user: `${userRow.first_name} ${userRow.last_name}`,
        phases_traversed: [...new Set(results.map(r => r.phase))],
        total_exchanges: results.length
      }
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error) {
    console.error('❌ Simulation error:', error)
    return new Response(JSON.stringify({
      ok: false,
      error: error.message || String(error),
      stack: error.stack
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
