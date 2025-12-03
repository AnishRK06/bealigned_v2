-- Allow admins to view all reflection messages for impersonation feature

-- Create policy to allow admins to view all reflection messages
CREATE POLICY "Admins can view all reflection messages"
ON reflection_messages
FOR SELECT
TO authenticated
USING (
  -- Either viewing your own messages OR you are an admin
  EXISTS (
    SELECT 1 FROM reflection_sessions
    WHERE reflection_sessions.id = reflection_messages.session_id
    AND (reflection_sessions.owner_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);
