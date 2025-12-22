-- Add bypass_deepthink_hold flag to profiles table
-- Created: 2025-11-08
-- Purpose: Allow admin users to bypass 48-hour Deep Think hold for testing

-- ============================================
-- STEP 1: Add bypass_deepthink_hold column
-- ============================================
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS bypass_deepthink_hold BOOLEAN DEFAULT false;

-- ============================================
-- STEP 2: Add column comment
-- ============================================
COMMENT ON COLUMN profiles.bypass_deepthink_hold IS
'Allows user (typically admin for testing) to bypass 48-hour Deep Think hold and deliver insights immediately';

-- ============================================
-- VERIFICATION QUERY (run after migration)
-- ============================================
-- Verify column was added:
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'profiles' AND column_name = 'bypass_deepthink_hold';

-- To enable bypass for testing user:
-- UPDATE profiles SET bypass_deepthink_hold = true WHERE email = 'your-test-email@example.com';
