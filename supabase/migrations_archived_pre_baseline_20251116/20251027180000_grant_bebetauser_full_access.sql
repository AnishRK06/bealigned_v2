-- Grant full access to BeBetaUser alignment code and all existing users
-- This removes the intercept landing page and allows users to access the full app

-- Update the alignment code default to full_access
UPDATE alignment_codes
SET app_access_status = 'full_access'
WHERE code = 'BeBetaUser';

-- Update all existing BeBetaUser profiles to full_access
UPDATE profiles
SET app_access_status = 'full_access'
WHERE alignment_code_used = 'BeBetaUser';

-- Add comment
COMMENT ON COLUMN alignment_codes.app_access_status IS
'Controls app access: full_access (normal app), restrict_with_landing (show custom landing page), or other custom values';
