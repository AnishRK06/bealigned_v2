-- Clean up ALL duplicate messages across all reflection sessions
-- Created: 2025-11-07
-- This removes duplicate messages caused by double event firing bug in chat.tsx
-- Bug: onSubmitEditing + send button both calling handleSendMessage()
-- Fix: Added isSending guard flag and removed onSubmitEditing handler
-- Run this in the Supabase SQL Editor: https://supabase.com/dashboard/project/oohrdabehxzzwdmpmcfv/sql

-- ============================================
-- STEP 1: COUNT DUPLICATES (safe, read-only)
-- ============================================
-- This shows how many duplicates exist across all sessions

WITH duplicates AS (
  SELECT
    session_id,
    id,
    role,
    content,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY session_id, role, content, DATE_TRUNC('second', created_at)
      ORDER BY created_at
    ) as rn
  FROM reflection_messages
)
SELECT
  COUNT(*) as total_duplicates_to_delete,
  COUNT(DISTINCT session_id) as affected_sessions,
  'Duplicates grouped by session, role, content, and second (keeping first occurrence)' as note
FROM duplicates
WHERE rn > 1;


-- ============================================
-- STEP 2: PREVIEW DUPLICATES (safe, read-only)
-- ============================================
-- See which sessions have duplicates

WITH duplicates AS (
  SELECT
    session_id,
    id,
    role,
    content,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY session_id, role, content, DATE_TRUNC('second', created_at)
      ORDER BY created_at
    ) as rn
  FROM reflection_messages
)
SELECT
  session_id,
  COUNT(*) as duplicate_messages_to_delete
FROM duplicates
WHERE rn > 1
GROUP BY session_id
ORDER BY duplicate_messages_to_delete DESC
LIMIT 20;


-- ============================================
-- STEP 3: DELETE DUPLICATES (DESTRUCTIVE)
-- ============================================
-- ⚠️ WARNING: This PERMANENTLY deletes duplicate messages
-- Uncomment the query below ONLY after reviewing the counts above
-- (Remove the /* and */ lines)

/*
WITH duplicates AS (
  SELECT
    id,
    session_id,
    content,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY session_id, role, content, DATE_TRUNC('second', created_at)
      ORDER BY created_at
    ) as rn
  FROM reflection_messages
)
DELETE FROM reflection_messages
WHERE id IN (
  SELECT id FROM duplicates WHERE rn > 1
)
RETURNING session_id, id, LEFT(content, 50) as content_preview, created_at;
*/


-- ============================================
-- STEP 4: VERIFY CLEANUP (safe, read-only)
-- ============================================
-- Run this AFTER Step 3 to confirm duplicates are gone

/*
WITH duplicates AS (
  SELECT
    session_id,
    id,
    role,
    content,
    created_at,
    ROW_NUMBER() OVER (
      PARTITION BY session_id, role, content, DATE_TRUNC('second', created_at)
      ORDER BY created_at
    ) as rn
  FROM reflection_messages
)
SELECT
  COUNT(*) as remaining_duplicates,
  CASE
    WHEN COUNT(*) = 0 THEN 'SUCCESS: All duplicates removed'
    ELSE 'WARNING: Still has duplicates'
  END as status
FROM duplicates
WHERE rn > 1;
*/


-- ============================================
-- NOTES
-- ============================================
--
-- Duplicate Detection Logic:
-- Messages are considered duplicates if they have:
-- 1. Same session_id
-- 2. Same role (user/assistant)
-- 3. Same content (exact match)
-- 4. Created within the same second (DATE_TRUNC)
--
-- The first occurrence (ordered by created_at) is KEPT
-- All subsequent occurrences are DELETED
--
-- Example affected session: 68ba9992-e113-48d3-950c-0b6eaf21b609
-- - Had 18 messages (9 pairs of duplicates)
-- - Each message appeared exactly twice
-- - Time gaps: ~1.5s for user messages, ~0.3s for assistant messages
--
