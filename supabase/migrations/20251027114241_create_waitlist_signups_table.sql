-- Create waitlist_signups table
CREATE TABLE IF NOT EXISTS public.waitlist_signups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  city_state TEXT,
  hear_about TEXT,
  early_access BOOLEAN DEFAULT FALSE,
  waitlist_type TEXT CHECK (waitlist_type IN ('families', 'partners')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS waitlist_signups_email_idx ON public.waitlist_signups(email);

-- Create index on waitlist_type for filtering
CREATE INDEX IF NOT EXISTS waitlist_signups_type_idx ON public.waitlist_signups(waitlist_type);

-- Create index on created_at for sorting
CREATE INDEX IF NOT EXISTS waitlist_signups_created_at_idx ON public.waitlist_signups(created_at DESC);

-- Enable Row Level Security
ALTER TABLE public.waitlist_signups ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert (since this is a public waitlist form)
CREATE POLICY "Anyone can insert waitlist signups"
  ON public.waitlist_signups
  FOR INSERT
  WITH CHECK (true);

-- Only admins can view waitlist signups
CREATE POLICY "Admins can view all waitlist signups"
  ON public.waitlist_signups
  FOR SELECT
  USING (
    auth.uid() IN (
      SELECT id FROM public.profiles WHERE user_type IN ('admin', 'super_admin')
    )
  );

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
  BEFORE UPDATE ON public.waitlist_signups
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- Add comment to table
COMMENT ON TABLE public.waitlist_signups IS 'Stores waitlist signups for BeAligned Families and Partners';
