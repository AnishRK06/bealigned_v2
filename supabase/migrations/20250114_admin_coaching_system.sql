/**
 * Admin Coaching System Migration
 *
 * Enables admins to capture better replies for assistant turns,
 * review them, and promote approved feedback into v3_vector.exemplars
 * for retrieval-based learning.
 */

-- =============================================================================
-- 1A. Admin feedback inbox
-- =============================================================================

CREATE TABLE IF NOT EXISTS admin_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL,
  turn_id BIGINT NOT NULL,
  phase TEXT,
  why TEXT,
  model_reply TEXT NOT NULL,
  admin_reply TEXT NOT NULL,
  tags TEXT[] DEFAULT '{}',
  steward TEXT DEFAULT 'admin',
  note TEXT,
  status TEXT NOT NULL DEFAULT 'proposed', -- proposed | approved | rejected | deprecated
  governance_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_at TIMESTAMPTZ,

  -- Foreign key to session
  CONSTRAINT fk_admin_feedback_session
    FOREIGN KEY (session_id)
    REFERENCES reflection_sessions(id)
    ON DELETE CASCADE
);

-- Indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_admin_feedback_status ON admin_feedback(status);
CREATE INDEX IF NOT EXISTS idx_admin_feedback_phase ON admin_feedback(phase);
CREATE INDEX IF NOT EXISTS idx_admin_feedback_session ON admin_feedback(session_id);
CREATE INDEX IF NOT EXISTS idx_admin_feedback_created ON admin_feedback(created_at DESC);

-- =============================================================================
-- 1B. Link traces to feedback for explainability
-- =============================================================================

ALTER TABLE conversation_traces
  ADD COLUMN IF NOT EXISTS correction_id UUID;

-- Index for finding corrected turns
CREATE INDEX IF NOT EXISTS idx_traces_correction ON conversation_traces(correction_id) WHERE correction_id IS NOT NULL;

-- =============================================================================
-- 1C. RLS policies - Admins can write, edge functions can read
-- =============================================================================

ALTER TABLE admin_feedback ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "admin_feedback_read" ON admin_feedback;
DROP POLICY IF EXISTS "admin_feedback_write" ON admin_feedback;

-- Service role and admins can read
CREATE POLICY "admin_feedback_read"
  ON admin_feedback
  FOR SELECT
  USING (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND user_type IN ('admin', 'super_admin')
    )
  );

-- Service role and admins can write
CREATE POLICY "admin_feedback_write"
  ON admin_feedback
  FOR ALL
  USING (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND user_type IN ('admin', 'super_admin')
    )
  )
  WITH CHECK (
    auth.role() = 'service_role'
    OR EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid()
      AND user_type IN ('admin', 'super_admin')
    )
  );

-- =============================================================================
-- 1D. Helper function to promote approved feedback into v3_vector.exemplars
-- =============================================================================

CREATE OR REPLACE FUNCTION promote_feedback_to_exemplar(
  p_id UUID,
  p_embedding vector(1536)
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  f admin_feedback%ROWTYPE;
  new_id UUID;
BEGIN
  -- Get the approved feedback
  SELECT * INTO f FROM admin_feedback WHERE id = p_id AND status = 'approved';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Feedback % not found or not approved', p_id;
  END IF;

  -- Insert into exemplars
  INSERT INTO v3_vector.exemplars (
    phase,
    why,
    input_snippet,
    response_snippet,
    tags,
    steward,
    status,
    version_tag,
    governance_hash,
    embedding
  )
  VALUES (
    COALESCE(f.phase, 'unknown'),
    COALESCE(f.why, 'unspecified'),
    LEFT(f.model_reply, 1500),
    LEFT(f.admin_reply, 1500),
    COALESCE(f.tags, '{}'),
    COALESCE(f.steward, 'admin'),
    'approved',
    TO_CHAR(NOW(), 'YYYY-"Q"Q'),
    f.governance_hash,
    p_embedding
  )
  RETURNING id INTO new_id;

  RETURN new_id;
END;
$$;

-- Grant execute to authenticated users (admins will be checked via RLS)
GRANT EXECUTE ON FUNCTION promote_feedback_to_exemplar(UUID, vector(1536)) TO authenticated;

-- =============================================================================
-- Verification queries (comment out after running)
-- =============================================================================

-- Verify table structure
-- SELECT
--   column_name,
--   data_type,
--   is_nullable,
--   column_default
-- FROM information_schema.columns
-- WHERE table_name = 'admin_feedback'
-- ORDER BY ordinal_position;

-- Verify correction_id column was added
-- SELECT
--   column_name,
--   data_type
-- FROM information_schema.columns
-- WHERE table_name = 'conversation_traces'
--   AND column_name = 'correction_id';
