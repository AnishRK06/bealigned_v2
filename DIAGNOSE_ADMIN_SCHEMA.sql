-- =====================================================
-- COMPREHENSIVE ADMIN SCHEMA DIAGNOSTIC
-- Run in Supabase SQL Editor to find correct admin detection
-- =====================================================

-- 1. Check what tables exist in public schema
SELECT '=== PUBLIC TABLES ===' as section;
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
ORDER BY table_name;

-- 2. Check profiles table structure (if exists)
SELECT '=== PROFILES TABLE COLUMNS ===' as section;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'profiles'
ORDER BY ordinal_position;

-- 3. Check users table structure (if exists)
SELECT '=== USERS TABLE COLUMNS ===' as section;
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users'
ORDER BY ordinal_position;

-- 4. Sample data from profiles (if exists)
SELECT '=== SAMPLE PROFILES DATA ===' as section;
SELECT * FROM profiles LIMIT 3;

-- 5. Sample data from users (if exists)
SELECT '=== SAMPLE USERS DATA ===' as section;
SELECT * FROM users LIMIT 3;

-- 6. Check for admin-related columns across all tables
SELECT '=== ADMIN-RELATED COLUMNS IN ALL TABLES ===' as section;
SELECT table_name, column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (column_name ILIKE '%admin%' OR column_name ILIKE '%user_type%')
ORDER BY table_name, column_name;

-- 7. Check current auth user (if running as authenticated user)
SELECT '=== CURRENT AUTH USER ===' as section;
SELECT auth.uid() as current_user_id;

-- 8. Check existing RLS policies that reference admin
SELECT '=== EXISTING ADMIN RLS POLICIES ===' as section;
SELECT schemaname, tablename, policyname,
       SUBSTRING(definition, 1, 200) as definition_preview
FROM pg_policies
WHERE definition ILIKE '%admin%'
ORDER BY tablename, policyname;
