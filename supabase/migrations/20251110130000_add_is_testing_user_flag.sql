-- Add is_testing_user flag to profiles table
-- Created: 2025-11-10
-- Purpose: Identify testing/internal users for survey targeting exclusion and analytics filtering

-- ============================================
-- STEP 1: Add is_testing_user column
-- ============================================
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS is_testing_user BOOLEAN DEFAULT false;

-- ============================================
-- STEP 2: Add column comment
-- ============================================
COMMENT ON COLUMN profiles.is_testing_user IS
'Identifies testing/internal users. When true, user is excluded from surveys and other production analytics. Set manually by admins.';

-- ============================================
-- STEP 3: Create index (optional, for performance)
-- ============================================
CREATE INDEX IF NOT EXISTS idx_profiles_is_testing_user ON profiles(is_testing_user)
WHERE is_testing_user = true; -- Partial index, only testing users

-- ============================================
-- VERIFICATION QUERY (run after migration)
-- ============================================
-- Verify column was added:
-- SELECT column_name, data_type, column_default
-- FROM information_schema.columns
-- WHERE table_name = 'profiles' AND column_name = 'is_testing_user';

-- To mark users as testing users:
-- UPDATE profiles SET is_testing_user = true WHERE email IN (
--   'fiduxa@forexzig.com',
--   'nisimof425@wivstore.com'
-- );
