-- =====================================================
-- Add Coach Assignment to Coaching Session Requests
-- =====================================================
--
-- Purpose: Enable admin assignment of BeH2O certified coaches to Free First Win requests
--
-- Changes:
-- 1. Add coach assignment tracking columns
-- 2. Add admin notes column
-- 3. Create index for coach queries
-- 4. Add RLS policy for coaches to view their assigned requests

-- Add coach assignment columns
ALTER TABLE coaching_session_requests
ADD COLUMN IF NOT EXISTS assigned_coach_id uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS assigned_at timestamptz,
ADD COLUMN IF NOT EXISTS assigned_by uuid REFERENCES auth.users(id),
ADD COLUMN IF NOT EXISTS admin_notes text;

-- Add index for efficient coach queries
CREATE INDEX IF NOT EXISTS idx_coaching_requests_assigned_coach
ON coaching_session_requests(assigned_coach_id);

-- Add RLS policy for coaches to view their assigned requests
-- Drop if exists, then create (PostgreSQL doesn't support IF NOT EXISTS for policies)
DROP POLICY IF EXISTS "Coaches can view their assigned requests" ON coaching_session_requests;

CREATE POLICY "Coaches can view their assigned requests"
ON coaching_session_requests FOR SELECT
TO authenticated
USING (
  assigned_coach_id = auth.uid()
  OR user_id = auth.uid()
);

-- Add comments for documentation
COMMENT ON COLUMN coaching_session_requests.assigned_coach_id IS 'BeH2O certified coach assigned to this request (user with user_type = expert)';
COMMENT ON COLUMN coaching_session_requests.assigned_at IS 'Timestamp when coach was assigned to this request';
COMMENT ON COLUMN coaching_session_requests.assigned_by IS 'Admin user who made the coach assignment';
COMMENT ON COLUMN coaching_session_requests.admin_notes IS 'Internal notes for admin team about this request';
