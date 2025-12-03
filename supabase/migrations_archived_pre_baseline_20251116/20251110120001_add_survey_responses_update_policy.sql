-- Add UPDATE RLS policies for survey_responses table
-- Created: 2025-01-11
-- Purpose: Allow users to update their own survey responses when submitting completed surveys
-- Issue: Survey submissions were silently failing due to missing UPDATE policy

-- ============================================
-- BACKGROUND
-- ============================================
-- The survey_responses table had RLS enabled with INSERT and SELECT policies,
-- but no UPDATE policy. This caused survey completions to fail silently:
-- - startSurvey() created records successfully (INSERT policy exists)
-- - submitResponse() failed silently (no UPDATE policy)
-- - Users saw "thank you" message but data was never saved

-- ============================================
-- POLICY 1: Users can update their own responses
-- ============================================
-- Allows authenticated users to update survey responses they created
CREATE POLICY "Users can update own responses"
ON survey_responses
FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- ============================================
-- POLICY 2: Users can update anonymous responses
-- ============================================
-- Allows updates to survey responses created without authentication
-- This enables users to complete surveys they started before logging in
CREATE POLICY "Users can update anonymous responses"
ON survey_responses
FOR UPDATE
USING (user_id IS NULL)
WITH CHECK (user_id IS NULL);

-- ============================================
-- VERIFICATION QUERY (run after migration)
-- ============================================
-- Verify policies were created:
-- SELECT schemaname, tablename, policyname, cmd, qual, with_check
-- FROM pg_policies
-- WHERE tablename = 'survey_responses' AND cmd = 'UPDATE';
--
-- Expected output: Two policies for UPDATE command
-- 1. "Users can update own responses" - (user_id = auth.uid())
-- 2. "Users can update anonymous responses" - (user_id IS NULL)
