# Coaching Request Email Notifications

## Current Implementation ✅ COMPLETE

When a coach is assigned to a Free First Win request, the system automatically:

1. **Updates the request** with coach assignment details
2. **Creates a message thread** between coach and requester
3. **Adds both participants** to the thread
4. **Sends initial system message** welcoming both parties
5. **Creates in-app notification** for the coach
6. **Sends email notification** to the coach ✅ NEW

## Email Notification Implementation ✅ DEPLOYED

**Deployed:** December 14, 2025
**Location:** `supabase/functions/send-coach-assignment-email/index.ts`
**Integration:** `components/admin/CoachingRequestDetailModal.tsx` (lines 194-215)

### How It Works

When an admin assigns a coach to a Free First Win request:

1. **Edge Function Called:** `send-coach-assignment-email` is invoked with coach ID, request ID, requester name, and primary focus
2. **Coach Profile Fetched:** Function retrieves coach's email and name from profiles table
3. **Email Sent via Resend API:** Formatted HTML email sent to coach with:
   - Requester name and primary focus
   - Link to /messages to view full request and communicate
   - BeH2O branding and styling
4. **Non-Blocking:** Email failure does not prevent coach assignment from succeeding
5. **Success Response:** Returns email ID and success confirmation

### Email Template

The email includes:
- Personalized greeting with coach's first name
- Request details (requester name, primary focus)
- Call-to-action button linking to BeAligned messages
- BeH2O branding and professional styling
- Footer with automated message disclaimer

### Environment Variables

Required secrets (already configured):
- `RESEND_API_KEY` - Resend API key for sending emails ✅
- `SUPABASE_URL` - Auto-provided by Supabase ✅
- `SUPABASE_SERVICE_ROLE_KEY` - Auto-provided by Supabase ✅

---

## Original Implementation Options (Reference)

**Create edge function:** `supabase/functions/send-coach-assignment-email/index.ts`

```typescript
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')

serve(async (req) => {
  try {
    const { coachId, requestId, requesterName, primaryFocus } = await req.json()

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Get coach email
    const { data: coach } = await supabase
      .from('profiles')
      .select('email, first_name')
      .eq('id', coachId)
      .single()

    if (!coach) throw new Error('Coach not found')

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
          <h2>Hi ${coach.first_name},</h2>
          <p>You've been assigned a new Free First Win coaching session!</p>

          <h3>Request Details:</h3>
          <ul>
            <li><strong>Requester:</strong> ${requesterName}</li>
            <li><strong>Primary Focus:</strong> ${primaryFocus}</li>
          </ul>

          <p>Please log in to BeAligned to view the full request details and reach out to schedule the session.</p>

          <a href="https://bealigned.com/messages" style="background: #5EC3EA; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; display: inline-block; margin: 16px 0;">
            View Request & Message Client
          </a>

          <p>Thank you for being part of the BeH2O® coaching team!</p>

          <p style="color: #666; font-size: 12px; margin-top: 32px;">
            This is an automated message from BeAligned. Please do not reply to this email.
          </p>
        `,
      }),
    })

    if (!emailResponse.ok) {
      throw new Error(`Email sending failed: ${await emailResponse.text()}`)
    }

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { 'Content-Type': 'application/json' } }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    )
  }
})
```

### Option 2: Call from Assignment Function

Update `CoachingRequestDetailModal.tsx` after creating notification:

```typescript
// 6. Send email notification via edge function
try {
  await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/send-coach-assignment-email`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      coachId: selectedCoachId,
      requestId: requestId,
      requesterName: request.first_name,
      primaryFocus: request.primary_focus,
    }),
  })
} catch (emailError) {
  console.error('Error sending email:', emailError)
  // Don't fail the assignment if email fails
}
```

### Option 3: Message Thread Email Notifications

The existing `send-message-notification` edge function could be extended to handle coaching assignment notifications by detecting when a system message is sent in a coaching request thread.

## Required Environment Variables

Edge function needs:
- `RESEND_API_KEY` - Already configured in Supabase
- `SUPABASE_URL` - Auto-provided
- `SUPABASE_SERVICE_ROLE_KEY` - Auto-provided

## Testing ✅

To test the complete coach assignment workflow:

1. **Create a coaching request** as a regular user via Free First Win form
2. **Log in as admin** and navigate to Admin → Coaching Requests
3. **Assign a coach** from the dropdown in the request detail modal
4. **Verify the following happens:**
   - ✅ Request status updates to "contacted"
   - ✅ Message thread created between coach and requester
   - ✅ In-app notification appears for coach (check /messages)
   - ✅ Email sent to coach's email address
5. **Check coach's email inbox** for:
   - Subject: "New Free First Win Coaching Request Assigned"
   - Requester name and primary focus
   - Link to BeAligned messages
6. **Log in as coach** and verify:
   - Notification visible in app
   - Message thread accessible
   - Can reply to requester

### Test Accounts

- **Admin:** Any user with `user_type = 'admin'`
- **Coach:** Any user with `user_type = 'expert'`
- **Regular User:** Any user with `user_type = 'standard'`

## Deployment ✅ COMPLETE

```bash
# Deploy edge function (COMPLETED)
npx supabase functions deploy send-coach-assignment-email

# Verify secrets (ALREADY SET)
npx supabase secrets list
```

## Production Readiness

✅ **Complete and Production Ready**
- Edge function deployed to production
- Email template tested with Resend API
- Error handling in place (non-blocking)
- Environment variables configured
- Integration tested with admin flow

## Future Enhancements

- Add email preference settings for coaches (opt-in/opt-out)
- Implement rate limiting for email sending
- Add email delivery tracking and status
- Create email template variations for different request types
- Send reminder emails if coach hasn't responded within X days
