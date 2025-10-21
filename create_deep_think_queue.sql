-- Create Deep Think Queue Table
-- For human-crafted Aligned Insights when emotion/complexity is high

CREATE TABLE IF NOT EXISTS aligned_insights_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | in_review | delivered | cancelled
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_aiq_status ON aligned_insights_queue(status);
CREATE INDEX IF NOT EXISTS idx_aiq_session ON aligned_insights_queue(session_id);
CREATE INDEX IF NOT EXISTS idx_aiq_due_at ON aligned_insights_queue(due_at) WHERE status = 'pending';

-- Add foreign key to reflection_sessions
ALTER TABLE aligned_insights_queue
  DROP CONSTRAINT IF EXISTS fk_aiq_session;

ALTER TABLE aligned_insights_queue
  ADD CONSTRAINT fk_aiq_session
  FOREIGN KEY (session_id)
  REFERENCES reflection_sessions(id)
  ON DELETE CASCADE;

-- Enable RLS
ALTER TABLE aligned_insights_queue ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own insights queue" ON aligned_insights_queue;
DROP POLICY IF EXISTS "Users can create insights requests" ON aligned_insights_queue;
DROP POLICY IF EXISTS "Admins can update insights queue" ON aligned_insights_queue;

-- Users can read their own queue items
CREATE POLICY "Users can view own insights queue"
  ON aligned_insights_queue
  FOR SELECT
  USING (
    session_id IN (
      SELECT id FROM reflection_sessions WHERE owner_id = auth.uid()
    )
  );

-- Users can insert their own queue items
CREATE POLICY "Users can create insights requests"
  ON aligned_insights_queue
  FOR INSERT
  WITH CHECK (
    session_id IN (
      SELECT id FROM reflection_sessions WHERE owner_id = auth.uid()
    )
  );

-- Admins can update queue items
CREATE POLICY "Admins can update insights queue"
  ON aligned_insights_queue
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND user_type IN ('admin', 'super_admin')
    )
  );

-- Verify table was created
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns
WHERE table_name = 'aligned_insights_queue'
ORDER BY ordinal_position;
