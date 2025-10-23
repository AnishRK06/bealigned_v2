-- ============================================================================
-- SAMPLE REFLECTION VALIDATION SCRIPT
-- ============================================================================
-- This script performs comprehensive validation on a parsed reflection.
-- Replace 'REFLECTION_ID' with the actual UUID you want to validate.
--
-- Usage:
--   1. Replace REFLECTION_ID below with your actual UUID
--   2. Run: psql -h HOST -p 5432 -d postgres -U postgres -f this_script.sql
--   3. Review output for any issues
-- ============================================================================

\set reflection_id 'REFLECTION_ID'

\echo '================================================================================================'
\echo 'VALIDATION REPORT FOR REFLECTION'
\echo '================================================================================================'
\echo ''

-- ============================================================================
-- 1. SESSION OVERVIEW
-- ============================================================================

\echo '1. SESSION OVERVIEW'
\echo '-------------------'

SELECT
  r.id,
  r.title,
  r.engine_version,
  TO_CHAR(r.created_at, 'YYYY-MM-DD HH24:MI:SS') as session_start,
  TO_CHAR(r.completed_at, 'YYYY-MM-DD HH24:MI:SS') as session_end,
  EXTRACT(EPOCH FROM (r.completed_at - r.created_at)) / 60 as duration_minutes,
  r.current_phase,
  r.active,
  r.phase_path,
  r.tags
FROM sample_reflections r
WHERE r.id = :'reflection_id';

\echo ''

-- ============================================================================
-- 2. TURN COUNT SUMMARY
-- ============================================================================

\echo '2. TURN COUNT SUMMARY'
\echo '---------------------'

SELECT
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = :'reflection_id') as total_turns,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = :'reflection_id' AND role = 'user') as user_turns,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = :'reflection_id' AND role = 'assistant') as assistant_turns,
  (SELECT COUNT(*) FROM sample_reflection_turns WHERE reflection_id = :'reflection_id' AND advance_decision = true) as phase_transitions;

\echo ''
\echo 'Expected: phase_transitions should be 6 for a complete 7-phase session'
\echo ''

-- ============================================================================
-- 3. PHASE DISTRIBUTION
-- ============================================================================

\echo '3. PHASE DISTRIBUTION'
\echo '---------------------'

SELECT
  phase_number,
  COUNT(*) as actual_turns,
  MIN(turn_index) as first_turn,
  MAX(turn_index) as last_turn
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
GROUP BY phase_number
ORDER BY phase_number;

\echo ''

-- ============================================================================
-- 4. PHASE METADATA VERIFICATION
-- ============================================================================

\echo '4. PHASE METADATA VERIFICATION'
\echo '-------------------------------'
\echo 'Comparing phase metadata turn_count vs actual turns in each phase'
\echo ''

SELECT
  p.phase_number,
  p.phase_name,
  p.turn_count as metadata_count,
  COUNT(t.id) as actual_turn_count,
  CASE
    WHEN p.turn_count = COUNT(t.id) THEN '✓ MATCH'
    ELSE '✗ MISMATCH'
  END as status
FROM sample_reflection_phases p
LEFT JOIN sample_reflection_turns t
  ON t.reflection_id = p.reflection_id AND t.phase_number = p.phase_number
WHERE p.reflection_id = :'reflection_id'
GROUP BY p.reflection_id, p.phase_number, p.phase_name, p.turn_count
ORDER BY p.phase_number;

\echo ''
\echo 'Expected: All rows should show "✓ MATCH"'
\echo ''

-- ============================================================================
-- 5. PHASE TRANSITION VALIDATION
-- ============================================================================

\echo '5. PHASE TRANSITION VALIDATION'
\echo '-------------------------------'
\echo 'Checking that phase transitions have advance_reason documented'
\echo ''

SELECT
  t.turn_index,
  t.phase_number,
  t.role,
  CASE
    WHEN t.advance_reason IS NOT NULL AND t.advance_reason != '' THEN '✓ HAS REASON'
    ELSE '✗ MISSING REASON'
  END as status,
  LEFT(t.advance_reason, 60) as reason_preview
FROM sample_reflection_turns t
WHERE t.reflection_id = :'reflection_id'
  AND t.advance_decision = true
ORDER BY t.turn_index;

\echo ''
\echo 'Expected: All rows should show "✓ HAS REASON"'
\echo ''

-- ============================================================================
-- 6. TURN SEQUENCE INTEGRITY
-- ============================================================================

\echo '6. TURN SEQUENCE INTEGRITY'
\echo '--------------------------'
\echo 'Checking for gaps or duplicates in turn_index sequence'
\echo ''

WITH turn_sequence AS (
  SELECT
    turn_index,
    LAG(turn_index) OVER (ORDER BY turn_index) as prev_turn_index,
    turn_index - LAG(turn_index) OVER (ORDER BY turn_index) as gap
  FROM sample_reflection_turns
  WHERE reflection_id = :'reflection_id'
)
SELECT
  turn_index,
  prev_turn_index,
  gap,
  CASE
    WHEN gap = 1 OR gap IS NULL THEN '✓ OK'
    WHEN gap > 1 THEN '✗ GAP DETECTED'
    WHEN gap < 1 THEN '✗ DUPLICATE'
  END as status
FROM turn_sequence
WHERE gap != 1 OR gap IS NULL
ORDER BY turn_index;

\echo ''
\echo 'Expected: No rows returned (or only first row with NULL gap)'
\echo ''

-- ============================================================================
-- 7. TIMESTAMP SEQUENCE VALIDATION
-- ============================================================================

\echo '7. TIMESTAMP SEQUENCE VALIDATION'
\echo '--------------------------------'
\echo 'Checking that timestamps progress forward (no time travel)'
\echo ''

WITH timestamp_check AS (
  SELECT
    turn_index,
    created_at,
    LAG(created_at) OVER (ORDER BY turn_index) as prev_timestamp,
    created_at < LAG(created_at) OVER (ORDER BY turn_index) as goes_backward
  FROM sample_reflection_turns
  WHERE reflection_id = :'reflection_id'
)
SELECT
  turn_index,
  TO_CHAR(prev_timestamp, 'HH24:MI:SS') as prev_time,
  TO_CHAR(created_at, 'HH24:MI:SS') as this_time,
  '✗ TIME GOES BACKWARD' as issue
FROM timestamp_check
WHERE goes_backward = true;

\echo ''
\echo 'Expected: No rows returned'
\echo ''

-- ============================================================================
-- 8. PHASE 7 MESSAGE CHECK
-- ============================================================================

\echo '8. PHASE 7 MESSAGE CHECK'
\echo '------------------------'

SELECT
  CASE
    WHEN EXISTS (SELECT 1 FROM sample_reflection_message_builds WHERE reflection_id = :'reflection_id')
    THEN '✓ Phase 7 message exists'
    ELSE '✗ No Phase 7 message found'
  END as message_status,
  (SELECT COUNT(*) FROM sample_reflection_message_builds WHERE reflection_id = :'reflection_id') as message_count,
  (SELECT draft_stage FROM sample_reflection_message_builds WHERE reflection_id = :'reflection_id' ORDER BY draft_stage DESC LIMIT 1) as final_draft_stage,
  (SELECT is_final FROM sample_reflection_message_builds WHERE reflection_id = :'reflection_id' ORDER BY draft_stage DESC LIMIT 1) as is_final;

\echo ''
\echo 'Expected: If session reached Phase 7, message should exist with is_final = true'
\echo ''

-- ============================================================================
-- 9. CONTENT INTEGRITY CHECKS
-- ============================================================================

\echo '9. CONTENT INTEGRITY CHECKS'
\echo '---------------------------'
\echo 'Checking for common content issues'
\echo ''

SELECT
  'Empty content' as issue_type,
  COUNT(*) as count
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
  AND (content IS NULL OR content = '')
UNION ALL
SELECT
  'Suspiciously short content (<5 chars)' as issue_type,
  COUNT(*) as count
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
  AND LENGTH(content) < 5
UNION ALL
SELECT
  'Missing role' as issue_type,
  COUNT(*) as count
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
  AND role IS NULL;

\echo ''
\echo 'Expected: All counts should be 0'
\echo ''

-- ============================================================================
-- 10. CONVERSATION RECONSTRUCTION PREVIEW
-- ============================================================================

\echo '10. CONVERSATION RECONSTRUCTION PREVIEW'
\echo '---------------------------------------'
\echo 'First 5 turns of the conversation'
\echo ''

SELECT
  t.turn_index,
  '🌊 Phase ' || t.phase_number || ': ' || p.phase_name as phase,
  CASE
    WHEN t.role = 'user' THEN 'USER:'
    WHEN t.role = 'assistant' THEN 'ASSISTANT:'
  END as speaker,
  LEFT(t.content, 80) || '...' as preview,
  CASE
    WHEN t.advance_decision = true THEN '▶️ TRANSITION'
    ELSE ''
  END as transition
FROM sample_reflection_turns t
JOIN sample_reflection_phases p
  ON p.reflection_id = t.reflection_id AND p.phase_number = t.phase_number
WHERE t.reflection_id = :'reflection_id'
ORDER BY t.turn_index
LIMIT 5;

\echo ''

-- ============================================================================
-- 11. SUMMARY STATISTICS
-- ============================================================================

\echo '11. SUMMARY STATISTICS'
\echo '----------------------'

SELECT
  'Average turn length' as metric,
  ROUND(AVG(LENGTH(content))) || ' characters' as value
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
UNION ALL
SELECT
  'Longest turn' as metric,
  MAX(LENGTH(content)) || ' characters' as value
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
UNION ALL
SELECT
  'Shortest turn' as metric,
  MIN(LENGTH(content)) || ' characters' as value
FROM sample_reflection_turns
WHERE reflection_id = :'reflection_id'
UNION ALL
SELECT
  'Average turns per phase' as metric,
  ROUND(AVG(turn_count), 1)::text || ' turns' as value
FROM sample_reflection_phases
WHERE reflection_id = :'reflection_id';

\echo ''
\echo '================================================================================================'
\echo 'END OF VALIDATION REPORT'
\echo '================================================================================================'
\echo ''
\echo 'If all checks show ✓ status and expected values match, the reflection is properly parsed!'
\echo ''
