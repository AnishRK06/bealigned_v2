-- Create contact_messages table for storing messages sent via contact form
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name TEXT NOT NULL,
  sender_email TEXT NOT NULL,
  message TEXT NOT NULL,
  recipient_user_id UUID REFERENCES auth.users(id), -- Trina's user ID
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Add RLS policies
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;

-- Policy: Users can only read messages sent to them
CREATE POLICY "Users can read their own messages"
  ON contact_messages
  FOR SELECT
  USING (auth.uid() = recipient_user_id);

-- Policy: Allow inserts from anyone (for contact form)
CREATE POLICY "Anyone can insert contact messages"
  ON contact_messages
  FOR INSERT
  WITH CHECK (true);

-- Policy: Users can update their own messages (mark as read)
CREATE POLICY "Users can update their own messages"
  ON contact_messages
  FOR UPDATE
  USING (auth.uid() = recipient_user_id);

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_contact_messages_recipient ON contact_messages(recipient_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_unread ON contact_messages(recipient_user_id, is_read) WHERE is_read = false;

-- Create updated_at trigger
CREATE TRIGGER update_contact_messages_updated_at
  BEFORE UPDATE ON contact_messages
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
