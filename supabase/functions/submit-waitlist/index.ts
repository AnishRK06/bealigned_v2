import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface WaitlistSubmission {
  name: string
  email: string
  cityState?: string
  hearAbout?: string
  earlyAccess: boolean
  waitlistType: 'families' | 'partners'
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const resendApiKey = Deno.env.get('RESEND_API_KEY')!

    if (!resendApiKey) {
      throw new Error('RESEND_API_KEY is not configured')
    }

    // Use service role key to bypass RLS - no auth required for public waitlist
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Parse request
    const submission: WaitlistSubmission = await req.json()

    // Debug logging to track comma truncation issue
    console.log('Received submission data:', JSON.stringify(submission, null, 2))
    console.log('City/State field specifically:', submission.cityState)

    // Validate required fields
    if (!submission.name || !submission.email || !submission.waitlistType) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Validate email format
    if (!submission.email.includes('@')) {
      return new Response(
        JSON.stringify({ error: 'Invalid email address' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      )
    }

    // Store in database (using service role, bypasses RLS) - get the ID
    const insertData = {
      name: submission.name,
      email: submission.email,
      city_state: submission.cityState || null,
      hear_about: submission.hearAbout || null,
      early_access: submission.earlyAccess,
      waitlist_type: submission.waitlistType,
    }

    console.log('About to insert into database:', JSON.stringify(insertData, null, 2))
    console.log('city_state value specifically:', insertData.city_state)

    const { data: insertedData, error: dbError } = await supabase
      .from('waitlist_signups')
      .insert(insertData)
      .select('id')
      .single()

    if (dbError) {
      console.error('Database error:', dbError)
      throw new Error(`Failed to store waitlist signup: ${dbError.message}`)
    }

    const waitlistId = insertedData.id

    // Prepare email content
    const waitlistTypeLabel = submission.waitlistType === 'families' ? 'BeAligned™ Families' : 'BeAligned™ Partners'
    const emailHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #5EC3EA;">New Waitlist Signup - ${waitlistTypeLabel}</h2>
        <hr style="border: 1px solid #E5E7EB; margin: 20px 0;">

        <div style="background-color: #F9FAFB; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
          <h3 style="color: #1F2937; margin-top: 0;">Contact Information</h3>
          <p style="margin: 10px 0;"><strong>Name:</strong> ${submission.name}</p>
          <p style="margin: 10px 0;"><strong>Email:</strong> ${submission.email}</p>
          <p style="margin: 10px 0;"><strong>Location:</strong> ${submission.cityState || 'Not provided'}</p>
          <p style="margin: 10px 0;"><strong>How they heard about us:</strong> ${submission.hearAbout || 'Not selected'}</p>
        </div>

        <div style="background-color: ${submission.earlyAccess ? '#E0F2FE' : '#FEF3C7'}; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
          <h3 style="color: #1F2937; margin-top: 0;">Early Access Testing</h3>
          <p style="margin: 10px 0;">
            ${submission.earlyAccess
              ? '<strong style="color: #059669;">✓ Interested in early-access testing</strong><br/>This person would like to be considered for early-access testing and provide feedback.'
              : '<strong style="color: #D97706;">Updates only</strong><br/>This person prefers to just receive progress updates.'
            }
          </p>
        </div>

        <div style="background-color: #F3F4F6; padding: 20px; border-radius: 8px;">
          <p style="margin: 0; color: #6B7280; font-size: 14px;">
            <strong>Waitlist Type:</strong> ${waitlistTypeLabel}<br/>
            <strong>Submitted:</strong> ${new Date().toLocaleString()}
          </p>
        </div>

        <hr style="border: 1px solid #E5E7EB; margin: 20px 0;">
        <p style="color: #9CA3AF; font-size: 14px;">
          This waitlist signup was submitted from BeAligned™
        </p>
      </div>
    `

    // Send email via Resend to Trina
    const trinaEmail = 'trina@bealigned.app'
    const resendResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'BeAligned <noreply@bealigned.app>',
        to: trinaEmail,
        subject: `New ${waitlistTypeLabel} Waitlist Signup - ${submission.name}`,
        html: emailHtml,
        reply_to: submission.email,
      }),
    })

    if (!resendResponse.ok) {
      const error = await resendResponse.text()
      console.error('Resend API error:', error)

      // Update database to mark email as failed
      await supabase
        .from('waitlist_signups')
        .update({
          email_sent: false,
          email_sent_at: new Date().toISOString(),
        })
        .eq('id', waitlistId)

      throw new Error(`Failed to send email: ${error}`)
    }

    const result = await resendResponse.json()

    // Update database with email tracking information
    const { error: updateError } = await supabase
      .from('waitlist_signups')
      .update({
        email_sent: true,
        email_sent_to: trinaEmail,
        email_sent_at: new Date().toISOString(),
        email_id: result.id,
      })
      .eq('id', waitlistId)

    if (updateError) {
      console.error('Failed to update email tracking:', updateError)
      // Don't throw - email was sent successfully, tracking is secondary
    }

    return new Response(
      JSON.stringify({
        success: true,
        emailId: result.id,
        message: 'Successfully joined waitlist'
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )

  } catch (error) {
    console.error('Waitlist submission error:', error)
    return new Response(
      JSON.stringify({ error: error.message || 'Failed to submit waitlist signup' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    )
  }
})
