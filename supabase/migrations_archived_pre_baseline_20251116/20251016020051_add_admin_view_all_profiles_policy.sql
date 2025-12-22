-- Add RLS policy to allow admins to view all user profiles
-- This enables the admin impersonation feature where admins can select any user

CREATE POLICY "Admins can view all profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() IN (
    SELECT id FROM profiles WHERE user_type IN ('admin', 'super_admin')
  )
);
