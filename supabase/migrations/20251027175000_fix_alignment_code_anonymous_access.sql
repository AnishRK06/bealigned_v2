-- Fix alignment code validation for anonymous users during signup
-- This allows unauthenticated users to validate alignment codes before creating an account

-- Add policy to allow anonymous users to read alignment codes for validation
CREATE POLICY "Anonymous users can validate alignment codes"
ON public.alignment_codes
FOR SELECT
TO anon
USING (
  is_active = true
  AND (expires_at IS NULL OR expires_at > now())
  AND (max_uses IS NULL OR current_uses < max_uses)
);

-- Grant execute permissions to anonymous users for RPC functions
GRANT EXECUTE ON FUNCTION public.validate_alignment_code(p_code character varying) TO anon;
GRANT EXECUTE ON FUNCTION public.use_alignment_code(p_code character varying, p_user_id uuid) TO anon;

-- Add comment
COMMENT ON POLICY "Anonymous users can validate alignment codes" ON public.alignment_codes IS
'Allows unauthenticated users to validate alignment codes during the signup process';
