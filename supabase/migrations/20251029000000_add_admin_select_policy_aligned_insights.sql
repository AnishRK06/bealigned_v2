-- Add SELECT policy for admins on aligned_insights_queue table
-- This allows admins to view all Deep Think requests in the admin dashboard

CREATE POLICY "Admins can view all insights queue"
ON aligned_insights_queue
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.user_type IN ('admin', 'super_admin')
  )
);

-- Add comment
COMMENT ON POLICY "Admins can view all insights queue" ON aligned_insights_queue IS
'Allows admin and super_admin users to view all Deep Think queue entries in the admin dashboard';
