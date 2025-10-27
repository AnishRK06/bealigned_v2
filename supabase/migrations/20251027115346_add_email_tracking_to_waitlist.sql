-- Add email tracking fields to waitlist_signups table
ALTER TABLE public.waitlist_signups
  ADD COLUMN IF NOT EXISTS email_sent BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS email_sent_to TEXT,
  ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS email_id TEXT;

-- Add comment to columns
COMMENT ON COLUMN public.waitlist_signups.email_sent IS 'Whether the notification email was successfully sent';
COMMENT ON COLUMN public.waitlist_signups.email_sent_to IS 'Email address(es) the notification was sent to';
COMMENT ON COLUMN public.waitlist_signups.email_sent_at IS 'Timestamp when the email was sent';
COMMENT ON COLUMN public.waitlist_signups.email_id IS 'Resend email ID for tracking';
