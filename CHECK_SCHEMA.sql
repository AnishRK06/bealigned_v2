-- Check which tables exist and their admin-related columns
-- Run this in Supabase SQL Editor to determine correct schema

-- Check if profiles table exists
SELECT 'profiles table columns:' as info;
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'profiles'
ORDER BY ordinal_position;

-- Check if users table exists
SELECT 'users table columns:' as info;
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users'
ORDER BY ordinal_position;

-- Check what admin detection is currently used
SELECT 'Sample profiles data (admin columns only):' as info;
SELECT id, email,
       CASE
         WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'is_admin')
         THEN (SELECT is_admin FROM profiles p WHERE p.id = profiles.id)::text
         ELSE 'column not found'
       END as is_admin_status
FROM profiles
LIMIT 3;

-- Check if users table has user_type
SELECT 'Users table user_type values:' as info;
SELECT DISTINCT user_type, COUNT(*) as count
FROM users
WHERE user_type IS NOT NULL
GROUP BY user_type
ORDER BY user_type;
