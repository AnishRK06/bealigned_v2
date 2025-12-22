-- Drop the problematic policy that causes infinite recursion
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;

-- Create a security definer function to check if a user is an admin
-- This function runs with elevated privileges and bypasses RLS
CREATE OR REPLACE FUNCTION public.is_admin(user_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = user_id
    AND user_type IN ('admin', 'super_admin')
  );
$$;

-- Create a new policy that uses the security definer function
-- This avoids infinite recursion because the function bypasses RLS
CREATE POLICY "Admins can view all profiles"
ON profiles
FOR SELECT
TO authenticated
USING (
  -- Either viewing your own profile OR you are an admin
  auth.uid() = id OR public.is_admin(auth.uid())
);
