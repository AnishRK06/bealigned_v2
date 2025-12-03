-- Allow admins to view all reflection sessions for impersonation feature

-- Create policy to allow admins to view all reflection sessions
CREATE POLICY "Admins can view all reflection sessions"
ON reflection_sessions
FOR SELECT
TO authenticated
USING (
  -- Either viewing your own sessions OR you are an admin
  auth.uid() = owner_id OR public.is_admin(auth.uid())
);
