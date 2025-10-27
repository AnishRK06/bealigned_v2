import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const BASE_URL = Deno.env.get('EXPO_PUBLIC_BASE_URL') || 'https://bealigned.app'

interface ContactMessage {
  id: string
  sender_name: string
  sender_email: string
  message: string
  recipient_user_id: string
  created_at: string
}

serve(async (req) => {
  try {
    const { record }: { record: ContactMessage } = await req.json()

    // Initialize Supabase client
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    // Get recipient user details
    const { data: userData, error: userError } = await supabase.auth.admin.getUserById(
      record.recipient_user_id
    )

    if (userError || !userData?.user?.email) {
      throw new Error('Failed to fetch recipient email')
    }

    const recipientEmail = userData.user.email
    const recipientName = userData.user.user_metadata?.first_name || 'there'

    // Send email to recipient (Trina) about the new message
    const recipientResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'BeAligned <notifications@bealigned.app>',
        to: [recipientEmail],
        subject: `New message from ${record.sender_name}`,
        html: `
          <h2>New Contact Message</h2>
          <p>Hi ${recipientName},</p>
          <p>You have received a new message from <strong>${record.sender_name}</strong> (${record.sender_email}):</p>
          <div style="background-color: #f5f5f5; padding: 15px; border-left: 4px solid #5EC3EA; margin: 20px 0;">
            ${record.message.replace(/\n/g, '<br>')}
          </div>
          <p>
            <a href="${BASE_URL}/messages/${record.id}"
               style="background-color: #5EC3EA; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">
              View Message in App
            </a>
          </p>
          <p style="color: #666; font-size: 12px; margin-top: 20px;">
            Reply to this person directly at ${record.sender_email}
          </p>
        `,
      }),
    })

    if (!recipientResponse.ok) {
      const error = await recipientResponse.text()
      throw new Error(`Resend API error for recipient: ${error}`)
    }

    // Send confirmation email to sender
    const senderResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'BeAligned <notifications@bealigned.app>',
        to: [record.sender_email],
        subject: 'Your message to Trina has been received',
        html: `
          <h2>Message Received</h2>
          <p>Hi ${record.sender_name},</p>
          <p>Thank you for reaching out through BeAligned. Trina has received your message and will get back to you within 24 hours.</p>
          <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p><strong>Your message:</strong></p>
            ${record.message.replace(/\n/g, '<br>')}
          </div>
          <p style="color: #666; font-size: 14px;">
            You can expect a response from Trina at trina@thelayneproject.com
          </p>
        `,
      }),
    })

    if (!senderResponse.ok) {
      console.error('Failed to send confirmation email to sender')
      // Don't throw - recipient notification is more important
    }

    return new Response(
      JSON.stringify({ success: true, message: 'Notifications sent' }),
      { headers: { 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error) {
    console.error('Error sending notification:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})
