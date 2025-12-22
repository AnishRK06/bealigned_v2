import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

interface RequestBody {
  coachId: string
  requestId: string
  requesterName: string
  primaryFocus: string
}

serve(async (req) => {
  try {
    const { coachId, requestId, requesterName, primaryFocus }: RequestBody = await req.json()

    if (!coachId || !requestId || !requesterName || !primaryFocus) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: coachId, requestId, requesterName, primaryFocus' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    }

    if (!RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY environment variable not set')
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Get coach email and name from profiles
    const { data: coach, error: coachError } = await supabase
      .from('profiles')
      .select('email, first_name')
      .eq('id', coachId)
      .single()

    if (coachError || !coach) {
      throw new Error(`Coach not found: ${coachError?.message || 'Unknown error'}`)
    }

    if (!coach.email) {
      throw new Error('Coach email not found in profile')
    }

    // Send email via Resend
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'BeAligned Coaching <coaching@bealigned.app>',
        to: coach.email,
        subject: 'New Free First Win Coaching Request Assigned',
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <h2 style="color: #1F2937;">Hi ${coach.first_name || 'Coach'},</h2>

            <p style="color: #4B5563; font-size: 16px; line-height: 1.6;">
              You've been assigned a new Free First Win coaching session!
            </p>

            <div style="background-color: #F3F4F6; border-radius: 8px; padding: 20px; margin: 24px 0;">
              <h3 style="color: #1F2937; margin-top: 0; font-size: 18px;">Request Details:</h3>
              <ul style="color: #4B5563; line-height: 1.8; padding-left: 20px;">
                <li><strong>Requester:</strong> ${requesterName}</li>
                <li><strong>Primary Focus:</strong> ${primaryFocus}</li>
              </ul>
            </div>

            <p style="color: #4B5563; font-size: 16px; line-height: 1.6;">
              Please log in to BeAligned to view the full request details and reach out to schedule the session.
            </p>

            <div style="text-align: center; margin: 32px 0;">
              <a href="https://bealigned.com/messages"
                 style="background-color: #5EC3EA; color: white; padding: 14px 28px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600; font-size: 16px;">
                View Request & Message Client
              </a>
            </div>

            <p style="color: #4B5563; font-size: 16px; line-height: 1.6;">
              Thank you for being part of the BeH2O® coaching team!
            </p>

            <hr style="border: none; border-top: 1px solid #E5E7EB; margin: 32px 0;" />

            <p style="color: #9CA3AF; font-size: 12px; line-height: 1.5;">
              This is an automated message from BeAligned. Please do not reply to this email.
              <br />
              If you have questions, please contact support through the BeAligned app.
            </p>
          </div>
        `,
      }),
    })

    if (!emailResponse.ok) {
      const errorText = await emailResponse.text()
      throw new Error(`Email sending failed: ${errorText}`)
    }

    const emailResult = await emailResponse.json()

    return new Response(
      JSON.stringify({
        success: true,
        emailId: emailResult.id,
        message: 'Coach assignment email sent successfully'
      }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    console.error('Error in send-coach-assignment-email:', error)
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : 'Unknown error occurred',
        success: false
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
