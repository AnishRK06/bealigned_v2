-- Remove old chat versions (v1-v6), keep only v7
-- Created: 2025-11-08
-- This migration:
-- 1. Deletes unused versions (v1, v3, v4 - zero sessions)
-- 2. Marks legacy versions inactive (v2, v5, v6 - preserve 106 historical sessions)
-- 3. Ensures v7 is the only active and default version
-- 4. Sets default for new reflection sessions

-- ============================================
-- STEP 1: Delete versions with zero usage
-- ============================================
-- Versions 1, 3, and 4 have zero reflection sessions
DELETE FROM chat_versions WHERE version IN (1, 3, 4);

-- ============================================
-- STEP 2: Mark legacy versions as inactive
-- ============================================
-- Keep v2, v5, v6 records for historical sessions but disable selection
UPDATE chat_versions
SET is_enabled = false,
    is_default = false,
    updated_at = NOW()
WHERE version IN (2, 5, 6);

-- ============================================
-- STEP 3: Ensure v7 is the only active version
-- ============================================
UPDATE chat_versions
SET is_enabled = true,
    is_default = true,
    updated_at = NOW()
WHERE version = 7;

-- ============================================
-- STEP 4: Set default for new sessions
-- ============================================
-- New reflection sessions will default to v7
ALTER TABLE reflection_sessions
ALTER COLUMN chat_version SET DEFAULT 7;

-- ============================================
-- VERIFICATION QUERIES (run after migration)
-- ============================================
-- Verify chat_versions state:
-- SELECT version, display_name, is_enabled, is_default FROM chat_versions ORDER BY version;

-- Verify historical sessions preserved:
-- SELECT chat_version, COUNT(*) FROM reflection_sessions GROUP BY chat_version ORDER BY chat_version;

-- Expected results:
-- - chat_versions: Only v2 (inactive), v5 (inactive), v6 (inactive), v7 (active, default)
-- - reflection_sessions: v2 (42), v5 (18), v6 (46), v7 (16+)
